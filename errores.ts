import { GraphQLError } from "graphql";

const crearError = (code: string) => (mensaje: string) =>
  new GraphQLError(mensaje, { extensions: { code } });

export const errorEntrada = crearError("BAD_USER_INPUT");
export const errorNoEncontrado = crearError("NOT_FOUND");
export const errorConflicto = crearError("CONFLICT");

export function esDuplicado(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: number }).code === 11000
  );
}
