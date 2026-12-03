export const typeDefs = `#graphql
  type Pelicula {
    id: ID!
    titulo: String!
    duracionMin: Int!
    edadMinima: Int!
    genero: String!
    sesiones: [Sesion!]!
  }

  type Sala {
    id: ID!
    nombre: String!
    filas: Int!
    butacasPorFila: Int!
    aforo: Int!
  }

  type Butaca {
    fila: Int!
    numero: Int!
  }

  input ButacaInput {
    fila: Int!
    numero: Int!
  }

  type Sesion {
    id: ID!
    pelicula: Pelicula!
    sala: Sala!
    inicio: String!
    fin: String!
    precio: Int!
    estado: String!
    butacasLibres: Int!
    ocupadas: [Butaca!]!
  }

  type Reserva {
    id: ID!
    sesion: Sesion!
    cliente: String!
    butacas: [Butaca!]!
    importe: Int!
    estado: String!
    creadaEn: String!
  }

  type PaginaSesiones {
    datos: [Sesion!]!
    pagina: Int!
    limite: Int!
    totalElementos: Int!
    totalPaginas: Int!
  }

  type Query {
    peliculas(genero: String): [Pelicula!]!
    pelicula(id: ID!): Pelicula
    sesiones(
      peliculaId: ID
      desde: String
      hasta: String
      pagina: Int
      limite: Int
    ): PaginaSesiones!
    sesion(id: ID!): Sesion
    reservasCliente(cliente: String!): [Reserva!]!
  }

  type Mutation {
    crearPelicula(
      titulo: String!
      duracionMin: Int!
      edadMinima: Int!
      genero: String!
    ): Pelicula!
    crearSala(nombre: String!, filas: Int!, butacasPorFila: Int!): Sala!
    crearSesion(
      peliculaId: ID!
      salaId: ID!
      inicio: String!
      precio: Int!
    ): Sesion!
    cancelarSesion(id: ID!): Sesion!
    reservar(
      sesionId: ID!
      cliente: String!
      butacas: [ButacaInput!]!
    ): Reserva!
    cancelarReserva(id: ID!): Reserva!
  }
`;
