// REQ-12392: Tangol manda «00:00» en los servicios sin horario fijo (traslados 24 h); para el cliente no es una salida.
export const horaSalida = (t: string | null | undefined): string | null => {
  const s = t?.trim();
  return s && !/^0?0:00/.test(s) ? s : null;
};
