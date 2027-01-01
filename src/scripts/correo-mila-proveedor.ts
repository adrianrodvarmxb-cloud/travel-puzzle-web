/**
 * REQ-11457 (frente #1206; INC-036): manda UN correo puntual de Mila a un proveedor, desde comercial@, en su hilo, y deja
 * el SQL que lo registra en la bandeja (tmp/correo-puntual/registrar.sql; el workflow lo aplica). Solo con ENVIAR=SI.
 * Uso: ARCHIVO=docs/proveedores/correos/<x>.md PROVEEDOR=tangol PARA=a@b.com HILO="<id> <id>" ENVIAR=SI RESEND_API_KEY=… \
 *      npx tsx src/scripts/correo-mila-proveedor.ts
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { sendEmail } from "@/notifications/resend";
import { leerCorreoPuntual, prepararCorreoPuntual, salidaResend } from "@/proveedores/lib/correo-puntual";
import { externos, prepararCorreoMila } from "@/notifications/lib/correo-mila"; // INC-039
import { revisarCandadoProveedor, separarCandado } from "@/proveedores/lib/candado-proveedor"; // REQ-11457 (H-34)

// REQ-11457
async function main() {
  const archivo = (process.env.ARCHIVO ?? "").trim();
  if (!/^docs\/proveedores\/correos\/[a-z0-9-]+\.md$/.test(archivo)) throw new Error("ARCHIVO debe estar en docs/proveedores/correos/");
  const correo = leerCorreoPuntual(readFileSync(archivo, "utf8"));
  if (!correo) throw new Error("El archivo no trae asunto, idioma y cuerpo, o `adjuntos:` tiene una llave inválida");
  // REQ-11457 (H-34, candado proveedor del PO 17-12): los 8 pasos con evidencia o no sale; la sección no se envía.
  const { cuerpo, candado } = separarCandado(correo.cuerpo);
  const crudo = readFileSync(archivo, "utf8");
  const faltan = revisarCandadoProveedor(candado, {
    llevaAcuerdo: /^acuerdo:\s*s[ií]\s*$/im.test(crudo),
    primerCorreo: /^primer:\s*s[ií]\s*$/im.test(crudo), // primer correo de Mila a este proveedor
  });
  if (faltan.length) throw new Error(`No sale (candado proveedor): ${faltan.join("; ")}`);
  correo.cuerpo = cuerpo;
  const id = `puntual-${basename(archivo, ".md")}`;
  const para = (process.env.PARA ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const r = prepararCorreoPuntual({ id, proveedorId: (process.env.PROVEEDOR ?? "").trim(), para, correo, hilo: process.env.HILO ?? null, ahora: new Date().toISOString(), revision: candado });
  if (!r.ok) throw new Error(`No sale: ${r.bloqueos.join("; ")}`);
  // INC-039 (REQ-11470…11472): firma de Mila, copia a Adri y Claudia y presentación salvo YA_PRESENTADA=SI (este script
  // corre fuera del Worker y no lee MilaContacto; por omisión se presenta).
  const m = prepararCorreoMila(r.correo, { presentar: process.env.YA_PRESENTADA !== "SI", idioma: correo.idioma });
  if (!m.ok) throw new Error(`No sale: ${m.motivo}`);
  r.correo = m.correo;
  console.log(`De: ${r.correo.from}\nPara: ${r.correo.to.join(", ")}\nCC: ${r.correo.cc.join(", ")}\nAsunto: ${r.correo.subject}\nIn-Reply-To: ${r.headers["In-Reply-To"] ?? "(nuevo hilo)"}\nMessage-ID: ${r.messageId}\n\n${r.correo.text}\n`);
  // REQ-11485: se bajan del bucket privado también en la vista previa (nombre, tamaño y huella de lo que saldrá).
  mkdirSync("tmp/correo-puntual/adjuntos", { recursive: true });
  const adjuntos = correo.adjuntos.map((llave) => {
    const filename = basename(llave);
    const destino = `tmp/correo-puntual/adjuntos/${filename}`;
    execFileSync("npx", ["wrangler", "r2", "object", "get", `travel-puzzle-raw/correo-adjuntos/${llave}`, "--file", destino, "--remote"], { stdio: ["ignore", "ignore", "inherit"] });
    const bytes = readFileSync(destino);
    console.log(`Adjunto: ${filename} (${bytes.length} bytes, sha256 ${createHash("sha256").update(bytes).digest("hex")})`);
    return { filename, content: bytes.toString("base64") };
  });
  if (process.env.ENVIAR !== "SI") { console.log("Sin ENVIAR=SI: solo vista previa, no se envió."); return; }
  const resendId = await sendEmail({ apiKey: process.env.RESEND_API_KEY ?? "", fetch }, salidaResend(r.correo, r.headers, adjuntos));
  console.log(`ENVIADO por Resend (${resendId}).`);
  const presentada = externos(r.correo.to).map((x) => `INSERT OR IGNORE INTO "MilaContacto" ("correo","presentadaEn") VALUES ('${x.replace(/'/g, "''")}','${new Date().toISOString()}');`);
  writeFileSync("tmp/correo-puntual/registrar.sql", `${[r.sql, ...presentada].join("\n")}\n`);
}

main().catch((e) => { console.error(`::error::${(e as Error).message}`); process.exit(1); });
