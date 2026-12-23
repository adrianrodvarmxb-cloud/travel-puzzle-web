/** REQ-11009: error de una respuesta HTTP no exitosa, con su código (antes `(error as any).status`). */
export class HttpError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'HttpError';
  }
}
