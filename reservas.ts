import { ObjectId } from "mongodb";
import { conBloqueo } from "../bloqueo.js";
import { BaseDatos, ButacaDoc, ReservaDoc } from "../db.js";
import { errorConflicto, errorEntrada, errorNoEncontrado } from "../errores.js";
import { parsearEmail, parsearId } from "../validaciones.js";

const MIN_BUTACAS_RESERVA = 1;
const MAX_BUTACAS_RESERVA = 6;
const MAX_BUTACAS_CLIENTE = 10;
const BUTACAS_PARA_DESCUENTO = 4;
const UNA_HORA_MS = 3_600_000;

const etiqueta = (b: ButacaDoc) => `F${b.fila}-${b.numero}`;
const clave = (b: ButacaDoc) => `${b.fila}-${b.numero}`;

function enumerar(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}

function frase(butacas: ButacaDoc[], singular: string, plural: string): string {
  const lista = enumerar(butacas.map(etiqueta));
  return butacas.length === 1
    ? `La butaca ${lista} ${singular}`
    : `Las butacas ${lista} ${plural}`;
}

export function calcularImporte(precio: number, cantidad: number): number {
  const total = precio * cantidad;
  if (cantidad >= BUTACAS_PARA_DESCUENTO) {
    return Math.floor((total * 9) / 10);
  }
  return total;
}

export interface DatosReserva {
  sesionId: string;
  cliente: string;
  butacas: ButacaDoc[];
}

export async function reservar(
  bd: BaseDatos,
  datos: DatosReserva
): Promise<ReservaDoc> {
  const sesionId = parsearId(datos.sesionId, "sesionId");
  const cliente = parsearEmail(datos.cliente);
  const butacas = datos.butacas ?? [];

  if (
    butacas.length < MIN_BUTACAS_RESERVA ||
    butacas.length > MAX_BUTACAS_RESERVA
  ) {
    throw errorEntrada(
      `Una reserva debe incluir entre ${MIN_BUTACAS_RESERVA} y ${MAX_BUTACAS_RESERVA} butacas`
    );
  }

  const vistas = new Set<string>();
  const repetidas: ButacaDoc[] = [];
  for (const butaca of butacas) {
    if (vistas.has(clave(butaca))) {
      repetidas.push(butaca);
    }
    vistas.add(clave(butaca));
  }
  if (repetidas.length > 0) {
    throw errorEntrada(
      frase(repetidas, "está repetida en la petición", "están repetidas en la petición")
    );
  }

  return conBloqueo(`sesion:${sesionId.toHexString()}`, async () => {
    const sesion = await bd.sesiones.findOne({ _id: sesionId });
    if (!sesion) {
      throw errorNoEncontrado(`No existe la sesión con id ${datos.sesionId}`);
    }
    const sala = await bd.salas.findOne({ _id: sesion.salaId });
    if (!sala) {
      throw errorNoEncontrado("No existe la sala de la sesión");
    }

    const fueraDeRango = butacas.filter(
      (b) =>
        b.fila < 1 ||
        b.fila > sala.filas ||
        b.numero < 1 ||
        b.numero > sala.butacasPorFila
    );
    if (fueraDeRango.length > 0) {
      throw errorEntrada(
        `${frase(fueraDeRango, "no existe", "no existen")} en la sala "${sala.nombre}" ` +
          `(${sala.filas} filas de ${sala.butacasPorFila} butacas)`
      );
    }

    if (sesion.estado === "cancelada") {
      throw errorConflicto("No se puede reservar en una sesión cancelada");
    }
    if (sesion.inicio.getTime() <= Date.now()) {
      throw errorConflicto("No se puede reservar en una sesión que ya ha empezado");
    }

    const activas = await bd.reservas
      .find({ sesionId, estado: "confirmada" })
      .toArray();

    const ocupadas = new Set(activas.flatMap((r) => r.butacas.map(clave)));
    const chocan = butacas.filter((b) => ocupadas.has(clave(b)));
    if (chocan.length > 0) {
      throw errorConflicto(frase(chocan, "ya está ocupada", "ya están ocupadas"));
    }

    const previas = activas
      .filter((r) => r.cliente === cliente)
      .reduce((total, r) => total + r.butacas.length, 0);
    if (previas + butacas.length > MAX_BUTACAS_CLIENTE) {
      throw errorConflicto(
        `El cliente ${cliente} ya tiene ${previas} butacas en esta sesión y el máximo es ${MAX_BUTACAS_CLIENTE}`
      );
    }

    const reserva: ReservaDoc = {
      _id: new ObjectId(),
      sesionId,
      cliente,
      butacas: butacas.map((b) => ({ fila: b.fila, numero: b.numero })),
      importe: calcularImporte(sesion.precio, butacas.length),
      estado: "confirmada",
      creadaEn: new Date(),
    };
    await bd.reservas.insertOne(reserva);
    return reserva;
  });
}

export async function cancelarReserva(
  bd: BaseDatos,
  id: string
): Promise<ReservaDoc> {
  const _id = parsearId(id);
  const inicial = await bd.reservas.findOne({ _id });
  if (!inicial) {
    throw errorNoEncontrado(`No existe la reserva con id ${id}`);
  }

  return conBloqueo(`sesion:${inicial.sesionId.toHexString()}`, async () => {
    const reserva = await bd.reservas.findOne({ _id });
    if (!reserva) {
      throw errorNoEncontrado(`No existe la reserva con id ${id}`);
    }
    if (reserva.estado === "cancelada") {
      throw errorConflicto("La reserva ya está cancelada");
    }
    const sesion = await bd.sesiones.findOne({ _id: reserva.sesionId });
    if (!sesion) {
      throw errorNoEncontrado("No existe la sesión de la reserva");
    }
    if (sesion.inicio.getTime() - Date.now() < UNA_HORA_MS) {
      throw errorConflicto(
        "Solo se puede cancelar una reserva hasta 1 hora antes del inicio de la sesión"
      );
    }
    await bd.reservas.updateOne({ _id }, { $set: { estado: "cancelada" } });
    return { ...reserva, estado: "cancelada" };
  });
}

export function reservasDeCliente(
  bd: BaseDatos,
  cliente: string
): Promise<ReservaDoc[]> {
  return bd.reservas
    .find({ cliente: parsearEmail(cliente) })
    .sort({ creadaEn: 1 })
    .toArray();
}
