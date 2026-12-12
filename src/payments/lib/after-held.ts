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
