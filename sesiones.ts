import { Filter, ObjectId } from "mongodb";
import { conBloqueo } from "../bloqueo.js";
import { BaseDatos, ButacaDoc, SesionDoc } from "../db.js";
import { errorConflicto, errorEntrada, errorNoEncontrado } from "../errores.js";
import {
  enteroPositivo,
  parsearFecha,
  parsearId,
} from "../validaciones.js";

const MINUTOS_LIMPIEZA = 15;
const LIMITE_POR_DEFECTO = 10;
const LIMITE_MAXIMO = 50;

export function calcularFin(inicio: Date, duracionMin: number): Date {
  return new Date(
    inicio.getTime() + (duracionMin + MINUTOS_LIMPIEZA) * 60_000
  );
}

export interface DatosSesion {
  peliculaId: string;
  salaId: string;
  inicio: string;
  precio: number;
}

export async function crearSesion(
  bd: BaseDatos,
  datos: DatosSesion
): Promise<SesionDoc> {
  const peliculaId = parsearId(datos.peliculaId, "peliculaId");
  const salaId = parsearId(datos.salaId, "salaId");
  const precio = enteroPositivo(datos.precio, "precio");
  const inicio = parsearFecha(datos.inicio, "inicio");

  if (inicio.getTime() <= Date.now()) {
    throw errorEntrada("No se puede crear una sesión en el pasado");
  }

  const pelicula = await bd.peliculas.findOne({ _id: peliculaId });
  if (!pelicula) {
    throw errorNoEncontrado(`No existe la película con id ${datos.peliculaId}`);
  }
  const sala = await bd.salas.findOne({ _id: salaId });
  if (!sala) {
    throw errorNoEncontrado(`No existe la sala con id ${datos.salaId}`);
  }

  const fin = calcularFin(inicio, pelicula.duracionMin);

  return conBloqueo(`sala:${salaId.toHexString()}`, async () => {
    const candidatas = await bd.sesiones
      .find({ salaId, estado: "programada", inicio: { $lt: fin } })
      .toArray();

    if (candidatas.length > 0) {
      const idsPeliculas = [
        ...new Set(candidatas.map((s) => s.peliculaId.toHexString())),
      ].map((id) => new ObjectId(id));
      const peliculas = await bd.peliculas
        .find({ _id: { $in: idsPeliculas } })
        .toArray();
      const porId = new Map(peliculas.map((p) => [p._id.toHexString(), p]));

      for (const existente of candidatas) {
        const otra = porId.get(existente.peliculaId.toHexString());
        if (!otra) continue;
        const finExistente = calcularFin(existente.inicio, otra.duracionMin);
        if (finExistente.getTime() > inicio.getTime()) {
          throw errorConflicto(
            `La sala "${sala.nombre}" ya tiene la sesión ${existente._id.toHexString()} ` +
              `("${otra.titulo}", de ${existente.inicio.toISOString()} a ${finExistente.toISOString()}) ` +
              `que se solapa con la nueva`
          );
        }
      }
    }

    const sesion: SesionDoc = {
      _id: new ObjectId(),
      peliculaId,
      salaId,
      inicio,
      precio,
      estado: "programada",
    };
    await bd.sesiones.insertOne(sesion);
    return sesion;
  });
}

export async function cancelarSesion(
  bd: BaseDatos,
  id: string
): Promise<SesionDoc> {
  const _id = parsearId(id);
  return conBloqueo(`sesion:${_id.toHexString()}`, async () => {
    const sesion = await bd.sesiones.findOne({ _id });
    if (!sesion) {
      throw errorNoEncontrado(`No existe la sesión con id ${id}`);
    }
    if (sesion.estado === "cancelada") {
      throw errorConflicto("La sesión ya está cancelada");
    }
    await bd.sesiones.updateOne({ _id }, { $set: { estado: "cancelada" } });
    await bd.reservas.updateMany(
      { sesionId: _id, estado: "confirmada" },
      { $set: { estado: "cancelada" } }
    );
    return { ...sesion, estado: "cancelada" };
  });
}

export interface FiltrosSesiones {
  peliculaId?: string | null;
  desde?: string | null;
  hasta?: string | null;
  pagina?: number | null;
  limite?: number | null;
}

export async function listarSesiones(bd: BaseDatos, filtros: FiltrosSesiones) {
  const pagina = filtros.pagina ?? 1;
  const limite = filtros.limite ?? LIMITE_POR_DEFECTO;
  if (!Number.isInteger(pagina) || pagina < 1) {
    throw errorEntrada("El campo pagina debe ser un entero mayor o igual que 1");
  }
  if (!Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAXIMO) {
    throw errorEntrada(`El campo limite debe estar entre 1 y ${LIMITE_MAXIMO}`);
  }

  const filtro: Filter<SesionDoc> = {};
  if (filtros.peliculaId != null) {
    filtro.peliculaId = parsearId(filtros.peliculaId, "peliculaId");
  }

  const rango: { $gte?: Date; $lte?: Date } = {};
  if (filtros.desde != null) {
    rango.$gte = parsearFecha(filtros.desde, "desde");
  }
  if (filtros.hasta != null) {
    let hasta = parsearFecha(filtros.hasta, "hasta");
    if (/^\d{4}-\d{2}-\d{2}$/.test(filtros.hasta.trim())) {
      hasta = new Date(hasta.getTime() + 86_400_000 - 1);
    }
    rango.$lte = hasta;
  }
  if (rango.$gte && rango.$lte && rango.$gte.getTime() > rango.$lte.getTime()) {
    throw errorEntrada("El campo desde no puede ser posterior a hasta");
  }
  if (rango.$gte || rango.$lte) {
    filtro.inicio = rango;
  }

  const totalElementos = await bd.sesiones.countDocuments(filtro);
  const datos = await bd.sesiones
    .find(filtro)
    .sort({ inicio: 1, _id: 1 })
    .skip((pagina - 1) * limite)
    .limit(limite)
    .toArray();

  return {
    datos,
    pagina,
    limite,
    totalElementos,
    totalPaginas: Math.ceil(totalElementos / limite),
  };
}

export async function butacasOcupadas(
  bd: BaseDatos,
  sesionId: ObjectId
): Promise<ButacaDoc[]> {
  const reservas = await bd.reservas
    .find({ sesionId, estado: "confirmada" })
    .toArray();
  return reservas
    .flatMap((r) => r.butacas)
    .sort((a, b) => a.fila - b.fila || a.numero - b.numero);
}
