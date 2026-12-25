// REQ-12001: número de página de /tours sin ningún otro filtro; con filtros o en la primera, null (canonical a /tours, como siempre).
export function paginaCanonica(q: URLSearchParams): number | null {
  const n = Number(q.get("page"));
  return [...q.keys()].length === 1 && Number.isInteger(n) && n > 1 && n < 10_000 ? n : null;
}
