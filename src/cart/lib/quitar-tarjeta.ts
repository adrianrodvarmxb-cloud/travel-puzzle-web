/** REQ-11701 (dictamen 21-12-2026, condición 7): «Quitar tarjeta» desvincula todas las tarjetas del cliente en Stripe. */
export function idsDeTarjetas(respuesta: unknown): string[] {
  const data = (respuesta as { data?: { id?: unknown }[] })?.data;
  return Array.isArray(data) ? data.map((m) => m?.id).filter((id): id is string => typeof id === "string" && /^pm_[A-Za-z0-9]+$/.test(id)) : [];
}

// REQ-11701
export async function quitarTarjetas(
  customer: string | null,
  d: { listar(customer: string): Promise<unknown>; desvincular(paymentMethod: string): Promise<void> },
): Promise<number> {
  if (!customer || !/^cus_[A-Za-z0-9]+$/.test(customer)) return 0;
  const ids = idsDeTarjetas(await d.listar(customer));
  for (const id of ids) await d.desvincular(id);
  return ids.length;
}
