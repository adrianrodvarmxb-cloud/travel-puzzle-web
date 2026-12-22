type MetodoStripe = { created?: number; allow_redisplay?: string; card?: { brand?: string; last4?: string } };

// REQ-11701: la tarjeta que mostramos en el botón «Pagar con tu tarjeta •••• NNNN»: la más nueva con permiso.
export function tarjetaMasNueva(respuesta: unknown): { marca: string; ultimos4: string } | null {
  const data = (respuesta as { data?: MetodoStripe[] })?.data;
  if (!Array.isArray(data)) return null;
  const t = data
    .filter((m) => m.allow_redisplay === "always" && m.card?.brand && /^\d{4}$/.test(m.card.last4 ?? ""))
    .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))[0];
  return t ? { marca: t.card!.brand!, ultimos4: t.card!.last4! } : null;
}
