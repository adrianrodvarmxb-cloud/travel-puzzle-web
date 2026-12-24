// Puro · REQ-12268 (PO 23-12-2026: «porfa el resumen siempre en español»): lo que escribe un proveedor en otro idioma se le
// cita al PO en español (resumen diario y semanal, aviso «respondió» y «estado»). La IA entra por parámetro (DIP).
export type Ai = (messages: { role: "system" | "user"; content: string }[]) => Promise<string>;
export type Traducir = (texto: string) => Promise<string>;

const SISTEMA = "Traduce al español el correo que sigue. Si ya está en español, devuélvelo igual. Conserva cifras, montos, nombres y enlaces. Responde solo con el texto, sin comentarios.";
const cifras = (t: string): string[] => (t.replace(/(\d)[.,\s](?=\d)/g, "$1").match(/\d+/g) ?? []);

// REQ-12268: sin IA, con un fallo, vacío o con cifras cambiadas, queda el original (mejor en su idioma que inventado).
export async function aEspanol(texto: string, ai?: Ai): Promise<string> {
  const corto = String(texto ?? "").slice(0, 1500);
  if (!ai || !corto.trim()) return texto;
  try {
    const out = (await ai([{ role: "system", content: SISTEMA }, { role: "user", content: corto }])).trim();
    const hay = cifras(out);
    return out && out.length <= corto.length * 3 + 100 && cifras(corto).every((n) => hay.includes(n)) ? out : texto;
  } catch (e) {
    console.error("[traducción proveedor]", (e as Error).message);
    return texto;
  }
}
