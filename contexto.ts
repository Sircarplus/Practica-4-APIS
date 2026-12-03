import { ObjectId } from "mongodb";
import { BaseDatos, PeliculaDoc, SalaDoc } from "./db.js";

export interface Contexto {
  bd: BaseDatos;
  pelicula(id: ObjectId): Promise<PeliculaDoc | null>;
  sala(id: ObjectId): Promise<SalaDoc | null>;
}

export function crearContexto(bd: BaseDatos): Contexto {
  const peliculas = new Map<string, Promise<PeliculaDoc | null>>();
  const salas = new Map<string, Promise<SalaDoc | null>>();

  return {
    bd,
    pelicula(id) {
      const clave = id.toHexString();
      let pendiente = peliculas.get(clave);
      if (!pendiente) {
        pendiente = bd.peliculas.findOne({ _id: id });
        peliculas.set(clave, pendiente);
      }
      return pendiente;
    },
    sala(id) {
      const clave = id.toHexString();
      let pendiente = salas.get(clave);
      if (!pendiente) {
        pendiente = bd.salas.findOne({ _id: id });
        salas.set(clave, pendiente);
      }
      return pendiente;
    },
  };
}
