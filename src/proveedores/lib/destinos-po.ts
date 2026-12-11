// Puro · REQ-11234 (PO, 11-12-2026): a quién le llegan los avisos al PO. Sin variable nueva (el Worker está en el tope de 128):
// RESUMEN_DESTINOS admite «números del PO | demás». Antes de «|» van los WhatsApp que reciben cada aviso al PO; todos juntos
// reciben el resumen semanal. Sin «|», el PO es el primer número (como hasta hoy).
export function leerDestinos(raw: string | undefined): { todos: string[]; po: string[] } {
  const limpia = (s: string) => s.split(",").map((x) => x.replace(/\D/g, "")).filter(Boolean);
  const [antes, ...resto] = (raw ?? "").split("|");
  const po = limpia(antes);
  const todos = [...new Set([...po, ...limpia(resto.join(","))])];
  return { todos, po: resto.length ? po : todos.slice(0, 1) };
}
