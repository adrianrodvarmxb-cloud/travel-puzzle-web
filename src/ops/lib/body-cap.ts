/**
 * REQ-11294 (revisión de seguridad 11-12-2026, OWASP A04 / ASVS V13): lee el cuerpo de una petición pública con tope de
 * bytes. `request.text()` lee todo antes de poder medirlo; con envío por trozos (sin Content-Length) alguien podía mandar
 * decenas de MB a /api/client-error o /api/csp-report y llenar la memoria del isolate. Recibe la petición por parámetro.
 */
// REQ-11294
export async function leerCuerpoConTope(request: Request, maxBytes: number): Promise<string | null> {
  const declarado = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declarado) && declarado > maxBytes) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    partes.push(value);
  }
  const todo = new Uint8Array(total);
  let i = 0;
  for (const p of partes) { todo.set(p, i); i += p.byteLength; }
  return new TextDecoder().decode(todo);
}
