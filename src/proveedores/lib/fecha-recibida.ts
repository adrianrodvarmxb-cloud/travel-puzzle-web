// REQ-12468: la fecha la escribe quien manda el correo; nunca se acepta una posterior a la llegada.
export function fechaRecibida(fecha: string | undefined, ahora: Date = new Date()): string {
  const t = Date.parse(fecha ?? "");
  return new Date(Number.isNaN(t) ? ahora.getTime() : Math.min(t, ahora.getTime())).toISOString();
}
