import { Contexto } from "./contexto.js";
import {
  ButacaDoc,
  PeliculaDoc,
  ReservaDoc,
  SalaDoc,
  SesionDoc,
} from "./db.js";
import { errorNoEncontrado } from "./errores.js";
import { parsearId } from "./validaciones.js";
import { crearPelicula, listarPeliculas } from "./servicios/peliculas.js";
import { crearSala } from "./servicios/salas.js";
import {
  butacasOcupadas,
  calcularFin,
  cancelarSesion,
  crearSesion,
  listarSesiones,
} from "./servicios/sesiones.js";
import {
  cancelarReserva,
  reservar,
  reservasDeCliente,
} from "./servicios/reservas.js";

export const resolvers = {
  Query: {
    peliculas: (_: unknown, args: { genero?: string | null }, ctx: Contexto) =>
      listarPeliculas(ctx.bd, args.genero),

    pelicula: (_: unknown, args: { id: string }, ctx: Contexto) =>
      ctx.bd.peliculas.findOne({ _id: parsearId(args.id) }),

    sesiones: (
      _: unknown,
      args: {
        peliculaId?: string | null;
        desde?: string | null;
        hasta?: string | null;
        pagina?: number | null;
        limite?: number | null;
      },
      ctx: Contexto
    ) => listarSesiones(ctx.bd, args),

    sesion: (_: unknown, args: { id: string }, ctx: Contexto) =>
      ctx.bd.sesiones.findOne({ _id: parsearId(args.id) }),

    reservasCliente: (_: unknown, args: { cliente: string }, ctx: Contexto) =>
      reservasDeCliente(ctx.bd, args.cliente),
  },

  Mutation: {
    crearPelicula: (
      _: unknown,
      args: {
        titulo: string;
        duracionMin: number;
        edadMinima: number;
        genero: string;
      },
      ctx: Contexto
    ) => crearPelicula(ctx.bd, args),

    crearSala: (
      _: unknown,
      args: { nombre: string; filas: number; butacasPorFila: number },
      ctx: Contexto
    ) => crearSala(ctx.bd, args),

    crearSesion: (
      _: unknown,
      args: {
        peliculaId: string;
        salaId: string;
        inicio: string;
        precio: number;
      },
      ctx: Contexto
    ) => crearSesion(ctx.bd, args),

    cancelarSesion: (_: unknown, args: { id: string }, ctx: Contexto) =>
      cancelarSesion(ctx.bd, args.id),

    reservar: (
      _: unknown,
      args: { sesionId: string; cliente: string; butacas: ButacaDoc[] },
      ctx: Contexto
    ) => reservar(ctx.bd, args),

    cancelarReserva: (_: unknown, args: { id: string }, ctx: Contexto) =>
      cancelarReserva(ctx.bd, args.id),
  },

  Pelicula: {
    id: (pelicula: PeliculaDoc) => pelicula._id.toHexString(),
    sesiones: (pelicula: PeliculaDoc, _: unknown, ctx: Contexto) =>
      ctx.bd.sesiones
        .find({ peliculaId: pelicula._id })
        .sort({ inicio: 1 })
        .toArray(),
  },

  Sala: {
    id: (sala: SalaDoc) => sala._id.toHexString(),
    aforo: (sala: SalaDoc) => sala.filas * sala.butacasPorFila,
  },

  Sesion: {
    id: (sesion: SesionDoc) => sesion._id.toHexString(),
    pelicula: async (sesion: SesionDoc, _: unknown, ctx: Contexto) => {
      const pelicula = await ctx.pelicula(sesion.peliculaId);
      if (!pelicula) {
        throw errorNoEncontrado("No existe la película de la sesión");
      }
      return pelicula;
    },
    sala: async (sesion: SesionDoc, _: unknown, ctx: Contexto) => {
      const sala = await ctx.sala(sesion.salaId);
      if (!sala) {
        throw errorNoEncontrado("No existe la sala de la sesión");
      }
      return sala;
    },
    inicio: (sesion: SesionDoc) => sesion.inicio.toISOString(),
    fin: async (sesion: SesionDoc, _: unknown, ctx: Contexto) => {
      const pelicula = await ctx.pelicula(sesion.peliculaId);
      if (!pelicula) {
        throw errorNoEncontrado("No existe la película de la sesión");
      }
      return calcularFin(sesion.inicio, pelicula.duracionMin).toISOString();
    },
    ocupadas: (sesion: SesionDoc, _: unknown, ctx: Contexto) =>
      butacasOcupadas(ctx.bd, sesion._id),
    butacasLibres: async (sesion: SesionDoc, _: unknown, ctx: Contexto) => {
      const sala = await ctx.sala(sesion.salaId);
      if (!sala) {
        throw errorNoEncontrado("No existe la sala de la sesión");
      }
      const ocupadas = await butacasOcupadas(ctx.bd, sesion._id);
      return sala.filas * sala.butacasPorFila - ocupadas.length;
    },
  },

  Reserva: {
    id: (reserva: ReservaDoc) => reserva._id.toHexString(),
    sesion: async (reserva: ReservaDoc, _: unknown, ctx: Contexto) => {
      const sesion = await ctx.bd.sesiones.findOne({ _id: reserva.sesionId });
      if (!sesion) {
        throw errorNoEncontrado("No existe la sesión de la reserva");
      }
      return sesion;
    },
    creadaEn: (reserva: ReservaDoc) => reserva.creadaEn.toISOString(),
  },
};
