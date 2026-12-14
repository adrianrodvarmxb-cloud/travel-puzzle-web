/**
 * REQ-11399 (INC-035): lectura por páginas del índice del catálogo.
 * Antes, la recarga desde D1 traía las ~9,800 filas en UNA respuesta (~57 MB de pico en el isolate, con la respuesta
 * cruda, las filas y el índice nuevo a la vez); encimada con la copia vieja del índice y el árbol de destinos pasaba
 * de los 128 MB del Worker («Worker exceeded memory limit», 503 en `/tours` y `/tours?search=…`).
 * Ahora se pide por páginas con llave (`id > último`, ordenadas por id) y cada página se convierte en entradas en ese
 * momento: las filas crudas de una página se sueltan antes de pedir la siguiente. Puro: la consulta se inyecta.
 */
export const CATALOG_PAGE_SIZE = 1000;

export async function readPaged<Row extends Record<string, unknown>, T>(
  fetchPage: (afterId: string, limit: number) => Promise<Row[]>,
  toEntries: (rows: Row[]) => T[],
  pageSize: number = CATALOG_PAGE_SIZE,
  maxPages: number = 1000,
): Promise<T[]> {
  const out: T[] = [];
  let after = '';
  for (let page = 0; page < maxPages; page++) {
    const rows = await fetchPage(after, pageSize);
    if (rows.length === 0) break;
    const last = String(rows[rows.length - 1].id);
    if (page > 0 && last <= after) break; // el orden no avanzó: corta (nunca un ciclo ni filas repetidas)
    for (const e of toEntries(rows)) out.push(e);
    if (rows.length < pageSize) break; // última página
    after = last;
  }
  return out;
}
