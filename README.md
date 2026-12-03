# API GraphQL del cine

API GraphQL para gestionar películas, salas, sesiones y reservas de butacas de un cine. Usa Apollo Server, el driver oficial de MongoDB y TypeScript.

## Requisitos

- Node.js 18 o superior
- npm
- MongoDB 6 o superior (local o con Docker)

## Configuración

Copia el fichero de ejemplo y ajusta los valores si hace falta:

```bash
cp .env.example .env
```

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `PORT` | Puerto del servidor | `4000` |
| `MONGODB_URI` | Cadena de conexión, incluyendo el nombre de la base de datos | `mongodb://localhost:27017/cine` |

El fichero `.env` no se sube al repositorio.

## Levantar MongoDB

Con Docker:

```bash
docker compose up -d
```

O con una instalación local de MongoDB escuchando en `localhost:27017`.

## Instalación y arranque

```bash
npm install
npm run dev
```

El servidor queda disponible en `http://localhost:4000/graphql` (solo `POST`).

Para producción:

```bash
npm run build
npm start
```

## Ejemplo rápido

```graphql
mutation {
  crearPelicula(titulo: "Dune: Parte Dos", duracionMin: 166, edadMinima: 12, genero: "ciencia-ficcion") { id }
}
```

```graphql
mutation {
  crearSala(nombre: "Sala 1", filas: 10, butacasPorFila: 12) { id aforo }
}
```

```graphql
mutation {
  crearSesion(peliculaId: "ID_PELICULA", salaId: "ID_SALA", inicio: "2026-12-20T18:00:00.000Z", precio: 850) {
    id inicio fin butacasLibres
  }
}
```

```graphql
mutation {
  reservar(sesionId: "ID_SESION", cliente: "Ana@Correo.com", butacas: [{ fila: 5, numero: 7 }, { fila: 5, numero: 8 }]) {
    id importe estado
    sesion { pelicula { titulo } butacasLibres }
  }
}
```

## Códigos de error

| Código | Cuándo |
|---|---|
| `BAD_USER_INPUT` | Datos inválidos o id mal formado |
| `NOT_FOUND` | El recurso no existe |
| `CONFLICT` | Duplicado, solapamiento, butaca ocupada, límite o estado no válido |
| `INTERNAL_SERVER_ERROR` | Error inesperado |

## Estructura

```
src/
  index.ts          arranque del servidor
  config.ts         variables de entorno
  db.ts             conexión, colecciones e índices
  contexto.ts       contexto por petición
  schema.ts         definición del esquema
  resolvers.ts      resolvers de queries, mutations y campos
  errores.ts        errores con código
  validaciones.ts   validación de entradas
  bloqueo.ts        exclusión mutua por recurso
  servicios/        reglas de negocio
```
