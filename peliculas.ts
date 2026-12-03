import { ObjectId } from "mongodb";
import { BaseDatos, COLACION, PeliculaDoc } from "../db.js";
import { errorConflicto, errorEntrada, esDuplicado } from "../errores.js";
import { enteroPositivo, textoObligatorio } from "../validaciones.js";

const EDADES_VALIDAS = [0, 7, 12, 16, 18];

export interface DatosPelicula {
  titulo: string;
  duracionMin: number;
  edadMinima: number;
  genero: string;
}

export async function crearPelicula(
  bd: BaseDatos,
  datos: DatosPelicula
): Promise<PeliculaDoc> {
  const titulo = textoObligatorio(datos.titulo, "titulo");
  const genero = textoObligatorio(datos.genero, "genero");
  const duracionMin = enteroPositivo(datos.duracionMin, "duracionMin");
  if (!EDADES_VALIDAS.includes(datos.edadMinima)) {
    throw errorEntrada("El campo edadMinima debe ser 0, 7, 12, 16 o 18");
  }

  const pelicula: PeliculaDoc = {
    _id: new ObjectId(),
    titulo,
    duracionMin,
    edadMinima: datos.edadMinima,
    genero,
  };

  try {
    await bd.peliculas.insertOne(pelicula);
  } catch (error) {
    if (esDuplicado(error)) {
      throw errorConflicto(`Ya existe una película con el título "${titulo}"`);
    }
    throw error;
  }
  return pelicula;
}

export function listarPeliculas(
  bd: BaseDatos,
  genero?: string | null
): Promise<PeliculaDoc[]> {
  const filtro = genero && genero.trim() ? { genero: genero.trim() } : {};
  return bd.peliculas
    .find(filtro, { collation: COLACION })
    .sort({ titulo: 1 })
    .toArray();
}
