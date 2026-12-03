const colas = new Map<string, Promise<void>>();

export async function conBloqueo<T>(
  clave: string,
  tarea: () => Promise<T>
): Promise<T> {
  const previa = colas.get(clave) ?? Promise.resolve();
  const actual = previa.then(tarea);
  const marcador = actual.then(
    () => undefined,
    () => undefined
  );
  colas.set(clave, marcador);
  try {
    return await actual;
  } finally {
    if (colas.get(clave) === marcador) {
      colas.delete(clave);
    }
  }
}
