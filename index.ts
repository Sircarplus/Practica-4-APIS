import cors from "cors";
import express from "express";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import { config } from "./config.js";
import { Contexto, crearContexto } from "./contexto.js";
import { conectar } from "./db.js";
import { resolvers } from "./resolvers.js";
import { typeDefs } from "./schema.js";

const CODIGOS_DE_ENTRADA = [
  "GRAPHQL_VALIDATION_FAILED",
  "GRAPHQL_PARSE_FAILED",
  "BAD_USER_INPUT",
];

async function main() {
  const bd = await conectar(config.mongoUri);

  const servidor = new ApolloServer<Contexto>({
    typeDefs,
    resolvers,
    includeStacktraceInErrorResponses: false,
    formatError: (formateado, error) => {
      const codigo = formateado.extensions?.code as string | undefined;
      if (codigo && CODIGOS_DE_ENTRADA.includes(codigo)) {
        return {
          ...formateado,
          extensions: { ...formateado.extensions, code: "BAD_USER_INPUT" },
        };
      }
      if (!codigo || codigo === "INTERNAL_SERVER_ERROR") {
        console.error(error);
        return {
          message: "Se ha producido un error inesperado",
          locations: formateado.locations,
          path: formateado.path,
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        };
      }
      return formateado;
    },
  });
  await servidor.start();

  const app = express();
  app.post(
    "/graphql",
    cors(),
    express.json(),
    expressMiddleware(servidor, { context: async () => crearContexto(bd) })
  );

  const http = app.listen(config.puerto, () => {
    console.log(`Servidor listo en http://localhost:${config.puerto}/graphql`);
  });

  const cerrar = async () => {
    http.close();
    await servidor.stop();
    await bd.cerrar();
    process.exit(0);
  };
  process.on("SIGINT", cerrar);
  process.on("SIGTERM", cerrar);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
