import { ObjectId } from "mongodb";
import { BaseDatos, SalaDoc } from "../db.js";
import { enteroPositivo, textoObligatorio } from "../validaciones.js";

export interface DatosSala {
  nombre: string;
  filas: number;
  butacasPorFila: number;
}

export async function crearSala(
  bd: BaseDatos,
  datos: DatosSala
): Promise<SalaDoc> {
  const sala: SalaDoc = {
    _id: new ObjectId(),
    nombre: textoObligatorio(datos.nombre, "nombre"),
    filas: enteroPositivo(datos.filas, "filas"),
    butacasPorFila: enteroPositivo(datos.butacasPorFila, "butacasPorFila"),
  };
  await bd.salas.insertOne(sala);
  return sala;
}
