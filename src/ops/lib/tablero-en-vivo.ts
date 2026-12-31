// REQ-11144: tablero en vivo para el PO. Funciones puras: leen banderas, cuentan estados de requisitos
// y arman el Markdown del issue «Tablero en vivo». La parte con red está en src/scripts/tablero-en-vivo.ts.

export type Bandera = { nombre: string; valor: string };
export type PR = { number: number; title: string; updated_at: string; merged_at?: string | null; draft?: boolean; html_url: string };
export type Push = { rama: string; fecha: string };
export type Corrida = { nombre: string; conclusion: string | null; fecha: string; url: string };

const ESTADOS = ["NO CUMPLIDO", "CUMPLIDO", "EN CURSO", "PENDIENTE", "BLOQUEADO", "REEMPLAZADO"] as const;
export const BANDERAS_PAGO = [
  "STRIPE_ENABLED",
  "STRIPE_HOLD_ENABLED",
  "CART_PAYMENTS_ENABLED",
  "BOOKING_FLOW_UNICO_ENABLED",
  "CART_ADD_ENABLED",
  "TANGOL_RESERVA_AUTO_ENABLED",
] as const;
const PALABRAS_PAGO = /tangol|pago|cobro|stripe|reserva|checkout|carrito|reembolso|captura|makebooking/i;

// REQ-11144
export function leerBanderas(wrangler: string): Bandera[] {
  const vistas = new Map<string, string>();
  for (const m of wrangler.matchAll(/^\s*"([A-Z0-9_]+_(?:ENABLED|ON|MODO))"\s*:\s*"([^"]*)"/gm)) {
    if (!vistas.has(m[1])) vistas.set(m[1], m[2]);
  }
  return [...vistas].map(([nombre, valor]) => ({ nombre, valor }));
}

// REQ-11144
export function contarEstados(requisitos: string): Record<string, number> {
  const c: Record<string, number> = { TOTAL: 0 };
  for (const linea of requisitos.split("\n")) {
    if (!/^\|\s*REQ-\d+/.test(linea)) continue;
    c.TOTAL++;
    const celdas = linea.split("|").map((s) => s.trim()).filter(Boolean);
    const ultima = (celdas[celdas.length - 1] ?? "").toUpperCase();
    const estado = ESTADOS.find((e) => ultima.startsWith(e)) ?? "OTRO";
    c[estado] = (c[estado] ?? 0) + 1;
  }
  return c;
}

export function esDePago(titulo: string): boolean {
  return PALABRAS_PAGO.test(titulo);
}

export function horaMx(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    timeZone: "America/Mexico_City", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  });
}

function fila(p: PR, campo: "updated_at" | "merged_at"): string {
  // REQ-12267: un título ajeno no puede meter enlaces ni menciones en el issue.
  const t = p.title.replace(/\|/g, "/").slice(0, 110).replace(/[\[\]`<>]/g, "\\$&").replace(/@/g, "@\u200b").replace(/:\/\//g, ":\u200b//");
  return `| [#${p.number}](${p.html_url}) | ${t}${p.draft && !/borrador/i.test(t) ? " (borrador)" : ""} | ${horaMx((p[campo] ?? p.updated_at) as string)} |`;
}

// REQ-11144
export function armarTablero(d: {
  ahora: string; banderas: Bandera[]; estados: Record<string, number>;
  abiertos: PR[]; fusionados24h: PR[]; pushes: Push[]; fallando: Corrida[];
}): string {
  const mapa = new Map(d.banderas.map((b) => [b.nombre, b.valor]));
  // REQ-11429: en CART_ADD_ENABLED, "mila" y "mila-preview" dejan el carrito en producción igual que "true".
  const ok = (v?: string) => (v === "true" ? "🟢 true" : v === "mila" ? "🟢 mila (carrito y Mila lo lee)" : v === "mila-preview" ? "🟢 mila-preview (carrito en producción; Mila solo en preview)"
    : v === "preview" ? "🟡 preview (en producción no sale)" : `🔴 ${v ?? "no existe"}`);
  const apagadas = d.banderas.filter((b) => b.valor !== "true" && b.valor !== "mila" && b.valor !== "mila-preview");
  const e = d.estados;
  const util = (e.TOTAL ?? 0) - (e.REEMPLAZADO ?? 0);
  const pct = util ? Math.round(((e.CUMPLIDO ?? 0) / util) * 1000) / 10 : 0;
  const pagoAbiertos = d.abiertos.filter((p) => esDePago(p.title));
  const pagoFusionados = d.fusionados24h.filter((p) => esDePago(p.title));
  const marcas = [
    ...d.pushes.map((p) => ({ que: `cambio subido a \`${p.rama}\``, fecha: p.fecha })),
    ...d.abiertos.map((p) => ({ que: `PR #${p.number} movido`, fecha: p.updated_at })),
    ...d.fusionados24h.map((p) => ({ que: `PR #${p.number} fusionado`, fecha: p.merged_at as string })),
  ].sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha));
  const ultimo = marcas[0];
  const out: string[] = [];
  out.push(`# 📊 Tablero en vivo — Travel Puzzle`);
  out.push(`Actualizado: **${horaMx(d.ahora)} (CDMX)**. Se actualiza solo cada 30 min y en cada cambio a main. Todo sale del repo, nada escrito a mano.`);
  out.push(``, `## 1. ¿Alguien está trabajando ahora?`);
  out.push(ultimo
    ? `Último movimiento: **${horaMx(ultimo.fecha)}** (${ultimo.que}). Si pasan más de 3 h sin movimiento, algo está detenido.`
    : `Sin movimiento en las últimas 24 h.`);
  if (d.pushes.length) {
    out.push(``, `| Rama | Hora |`, `|---|---|`);
    for (const p of d.pushes.slice(0, 10)) out.push(`| \`${p.rama}\` | ${horaMx(p.fecha)} |`);
  }
  out.push(``, `## 2. Pago`);
  out.push(`| Bandera | Estado |`, `|---|---|`);
  for (const b of BANDERAS_PAGO) out.push(`| \`${b}\` | ${ok(mapa.get(b))} |`);
  out.push(``, `Un cliente puede pagar solo si \`BOOKING_FLOW_UNICO_ENABLED\` y \`CART_ADD_ENABLED\` están en 🟢.`);
  out.push(``, `**PR de pago abiertos (${pagoAbiertos.length})**`);
  if (pagoAbiertos.length) { out.push(`| PR | Título | Último movimiento |`, `|---|---|---|`); pagoAbiertos.forEach((p) => out.push(fila(p, "updated_at"))); }
  else out.push(`Ninguno.`);
  out.push(``, `**PR de pago fusionados en 24 h (${pagoFusionados.length})**`);
  if (pagoFusionados.length) { out.push(`| PR | Título | Fusionado |`, `|---|---|---|`); pagoFusionados.forEach((p) => out.push(fila(p, "merged_at"))); }
  else out.push(`Ninguno.`);
  out.push(``, `## 3. Avance (docs/requisitos.md)`);
  out.push(`**${pct} %** cumplido (${e.CUMPLIDO ?? 0} de ${util}, sin contar reemplazados).`);
  out.push(`| Estado | Folios |`, `|---|---|`);
  for (const k of ["CUMPLIDO", "EN CURSO", "PENDIENTE", "BLOQUEADO", "NO CUMPLIDO", "REEMPLAZADO", "OTRO"]) if (e[k]) out.push(`| ${k} | ${e[k]} |`);
  out.push(``, `## 4. Fusionado en las últimas 24 h (${d.fusionados24h.length})`);
  if (d.fusionados24h.length) { out.push(`| PR | Título | Fusionado |`, `|---|---|---|`); d.fusionados24h.forEach((p) => out.push(fila(p, "merged_at"))); }
  else out.push(`Nada.`);
  const visuales = d.abiertos.filter((p) => /OK visual/i.test(p.title));
  out.push(``, `## 5. Esperan tu OK visual (${visuales.length})`);
  if (visuales.length) { out.push(`| PR | Título | Último movimiento |`, `|---|---|---|`); visuales.forEach((p) => out.push(fila(p, "updated_at"))); }
  else out.push(`Ninguno.`);
  out.push(``, `## 6. Procesos automáticos fallando (${d.fallando.length})`);
  if (d.fallando.length) { out.push(`| Proceso | Última corrida |`, `|---|---|`); d.fallando.forEach((c) => out.push(`| [${c.nombre}](${c.url}) | ${horaMx(c.fecha)} |`)); }
  else out.push(`Ninguno.`);
  out.push(``, `## 7. Banderas que no están en true (${apagadas.length})`);
  out.push(`| Bandera | Valor |`, `|---|---|`);
  apagadas.forEach((b) => out.push(`| \`${b.nombre}\` | ${b.valor} |`));
  out.push(``, `## 8. Todos los PR abiertos (${d.abiertos.length})`);
  out.push(`<details><summary>Ver lista</summary>`, ``, `| PR | Título | Último movimiento |`, `|---|---|---|`);
  d.abiertos.forEach((p) => out.push(fila(p, "updated_at")));
  out.push(``, `</details>`);
  return out.join("\n");
}
