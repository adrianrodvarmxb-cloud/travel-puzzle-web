// Puro · REQ-11263 (plan REQ-11153, PR 3): compone varios ganchos «tras la retención» (Tangol REQ-10566 y la reserva bajo
// solicitud). Corren todos, cada uno con su error aparte: si uno falla, los demás siguen. Sin ganchos, undefined (LSP).
export type HeldHook = (ref: string) => Promise<unknown>;

// REQ-11263
export function componerAfterHeld(hooks: (HeldHook | undefined)[], log: (m: string) => void = console.error): { afterHeld?: HeldHook } {
  const lista = hooks.filter((h): h is HeldHook => typeof h === "function");
  if (!lista.length) return {};
  return {
    async afterHeld(ref) {
      const r = await Promise.allSettled(lista.map((h) => h(ref)));
      r.forEach((x, i) => { if (x.status === "rejected") log(`[pagos] gancho ${i + 1} tras retención ${ref}: ${(x.reason as Error)?.message ?? x.reason}`); });
      return r.map((x) => (x.status === "fulfilled" ? x.value : null));
    },
  };
}

/**
 * REQ-11336 / REQ-11340: qué hizo la reserva en línea tras la retención, leído del resultado de `afterHeld` (uno o
 * varios ganchos compuestos). `confirmada`: Tangol confirmó y ya se cobró (el voucher es el único correo al cliente;
 * el «retuvimos tu tarjeta» sobra). `atendida`: la reserva en línea tomó la solicitud (confirmada, en revisión, con OK
 * del PO pendiente o rechazada): el aviso «pídela al proveedor» (REQ-11252) no aplica. Lo que no sea de Tangol
 * (`not_tangol`, `disabled`, undefined, null) deja todo como hoy.
 */
/** Códigos de «no la tomé»: no es suya, está apagada o va a mano (REQ-11174: Extime por TourCMS). */
const NO_ATENDIDA = new Set(["not_tangol", "not_extime", "manual", "disabled"]);

export interface ReservaEnLinea { confirmada: boolean; atendida: boolean }

// REQ-11336
export function reservaEnLinea(resultado: unknown): ReservaEnLinea {
  const lista = Array.isArray(resultado) ? resultado : [resultado];
  let confirmada = false;
  let atendida = false;
  for (const r of lista) {
    if (!r || typeof r !== "object") continue;
    const o = r as { ok?: unknown; result?: unknown; code?: unknown };
    if (o.ok === true && typeof o.result === "string") { atendida = true; if (o.result === "captured") confirmada = true; }
    else if (o.ok === false && typeof o.code === "string" && !NO_ATENDIDA.has(o.code)) atendida = true;
  }
  return { confirmada, atendida };
}
