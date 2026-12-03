import { Collection, MongoClient, ObjectId } from "mongodb";

export const COLACION = { locale: "es", strength: 2 } as const;

export interface PeliculaDoc {
  _id: ObjectId;
  titulo: string;
  duracionMin: number;
  edadMinima: number;
  genero: string;
}

export interface SalaDoc {
  _id: ObjectId;
  nombre: string;
  filas: number;
  butacasPorFila: number;
}

export interface SesionDoc {
  _id: ObjectId;
  peliculaId: ObjectId;
  salaId: ObjectId;
  inicio: Date;
  precio: number;
  estado: "programada" | "cancelada";
}

export interface ButacaDoc {
  fila: number;
  numero: number;
}

export interface ReservaDoc {
  _id: ObjectId;
  sesionId: ObjectId;
  cliente: string;
  butacas: ButacaDoc[];
  importe: number;
  estado: "confirmada" | "cancelada";
  creadaEn: Date;
}

export class BaseDatos {
  readonly peliculas: Collection<PeliculaDoc>;
  readonly salas: Collection<SalaDoc>;
  readonly sesiones: Collection<SesionDoc>;
  readonly reservas: Collection<ReservaDoc>;

  constructor(private readonly cliente: MongoClient) {
    const bd = cliente.db();
    this.peliculas = bd.collection<PeliculaDoc>("peliculas");
    this.salas = bd.collection<SalaDoc>("salas");
    this.sesiones = bd.collection<SesionDoc>("sesiones");
    this.reservas = bd.collection<ReservaDoc>("reservas");
  }

  async crearIndices(): Promise<void> {
    await this.peliculas.createIndex(
      { titulo: 1 },
      { unique: true, collation: COLACION }
    );
    await this.sesiones.createIndex({ salaId: 1, inicio: 1 });
    await this.sesiones.createIndex({ peliculaId: 1, inicio: 1 });
    await this.reservas.createIndex({ sesionId: 1, estado: 1 });
    await this.reservas.createIndex({ cliente: 1, creadaEn: 1 });
  }

  cerrar(): Promise<void> {
    return this.cliente.close();
  }
}

export async function conectar(uri: string): Promise<BaseDatos> {
  const cliente = new MongoClient(uri);
  await cliente.connect();
  const bd = new BaseDatos(cliente);
  await bd.crearIndices();
  return bd;
}
