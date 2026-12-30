// Puro · REQ-12268 (PO 23-12-2026: «porfa el resumen siempre en español»): lo que escribe un proveedor en otro idioma se le
// cita al PO en español (resumen diario y semanal, aviso «respondió» y «estado»). La IA entra por parámetro (DIP).
export type Ai = (messages: { role: "system" | "user"; content: string }[]) => Promise<string>;
export type Traducir = (texto: string) => Promise<string>;

const SISTEMA = "Traduce al español el correo que sigue. Si ya está en español, devuélvelo igual. Conserva cifras, montos, nombres y enlaces. Responde solo con el texto, sin comentarios.";
const cifras = (t: string): string[] => (t.replace(/(\d)[.,\s](?=\d)/g, "$1").match(/\d+/g) ?? []);

const TROZO = 1500;
const MAX_TROZOS = 8;

// REQ-12347: parte en cortes de línea o espacio para traducir todo, no solo el principio.
function trozos(t: string): string[] {
  const out: string[] = [];
  let resto = t;
  while (resto.length > TROZO) {
    const corte = Math.max(resto.lastIndexOf("\n", TROZO), resto.lastIndexOf(" ", TROZO));
    const fin = corte > 0 ? corte : TROZO;
    out.push(resto.slice(0, fin));
    resto = resto.slice(fin).trimStart();
  }
  return [...out, resto].filter((x) => x.trim());
}

// REQ-12268, REQ-12347: sin IA, con un fallo, vacío, con cifras cambiadas o demasiado largo, queda el original completo
// (mejor en su idioma que inventado o recortado).
export async function aEspanol(texto: string, ai?: Ai): Promise<string> {
  const partes = trozos(String(texto ?? ""));
  if (!ai || !partes.length || partes.length > MAX_TROZOS) return texto;
  try {
    const salida: string[] = [];
    for (const parte of partes) {
      const out = (await ai([{ role: "system", content: SISTEMA }, { role: "user", content: parte }])).trim();
      const hay = cifras(out);
      if (!out || out.length > parte.length * 3 + 100 || !cifras(parte).every((n) => hay.includes(n))) return texto;
      salida.push(out);
    }
    return salida.join("\n");
  } catch (e) {
    console.error("[traducción proveedor]", (e as Error).message);
    return texto;
  }
}
