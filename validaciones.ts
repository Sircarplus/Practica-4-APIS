import { ObjectId } from "mongodb";
import { errorEntrada } from "./errores.js";

const REGEX_ID = /^[0-9a-fA-F]{24}$/;
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_FECHA =
  /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

export function parsearId(valor: unknown, campo = "id"): ObjectId {
  if (typeof valor !== "string" || !REGEX_ID.test(valor)) {
    throw errorEntrada(
      `El campo ${campo} no es un identificador válido: "${String(valor)}"`
    );
  }
  return new ObjectId(valor);
}

export function textoObligatorio(valor: unknown, campo: string): string {
  const texto = typeof valor === "string" ? valor.trim() : "";
  if (!texto) {
    throw errorEntrada(`El campo ${campo} es obligatorio`);
  }
  return texto;
}

export function enteroPositivo(valor: unknown, campo: string): number {
  if (typeof valor !== "number" || !Number.isInteger(valor) || valor <= 0) {
    throw errorEntrada(`El campo ${campo} debe ser un entero mayor que 0`);
  }
  return valor;
}

export function parsearEmail(valor: unknown, campo = "cliente"): string {
  const texto = typeof valor === "string" ? valor.trim() : "";
  if (!REGEX_EMAIL.test(texto)) {
    throw errorEntrada(`El campo ${campo} debe tener formato de email`);
  }
  return texto.toLowerCase();
}

export function parsearFecha(valor: unknown, campo: string): Date {
  const texto = typeof valor === "string" ? valor.trim() : "";
  if (!REGEX_FECHA.test(texto)) {
    throw errorEntrada(`El campo ${campo} debe ser una fecha ISO 8601 válida`);
  }
  const fecha = new Date(texto);
  if (Number.isNaN(fecha.getTime())) {
    throw errorEntrada(`El campo ${campo} debe ser una fecha ISO 8601 válida`);
  }
  return fecha;
}
