/**
 * REQ-11299 (REQ-11295): Mila lee en Gmail (travelpuzzlemexico@gmail.com) los hilos con proveedores desde GitHub Actions
 * (.github/workflows/gmail-proveedores.yml). El Worker ya tiene las 128 variables que permite Cloudflare, así que la
 * credencial GMAIL_TP_OAUTH es un secreto de GitHub Actions y nunca se lee en el Worker. Este script solo lee Gmail
 * (gmail.readonly) y le manda cada mensaje nuevo al sitio (POST /api/proveedores/gmail con MILA_AVISOS_SECRET), que lo
 * guarda con `procesarEntrante` igual que los correos de comercial@ y sube sus documentos a cPanel.
 * Sin la credencial termina en verde con el aviso «gmail sin credencial». Nunca imprime la credencial ni tokens.
 * Uso: GMAIL_TP_OAUTH=… SITE_URL=… MILA_AVISOS_SECRET=… npx tsx src/scripts/gmail-proveedores.ts
 */
import { leerGmail, sitioHttp } from "../proveedores/gmail";
import { leerCredencial } from "../proveedores/lib/gmail";
import { falloTotal } from "../ops/lib/fallo-total";

async function main() {
  const env = process.env;
  const credencial = leerCredencial(env.GMAIL_TP_OAUTH);
  if (!credencial) {
    console.log(`::warning::gmail sin credencial${env.GMAIL_TP_OAUTH ? " (el JSON no trae client_id, client_secret y refresh_token)" : ""}: no se lee nada. Guía: docs/runbook/gmail-mila.md`);
    return;
  }
  if (!env.MILA_AVISOS_SECRET) {
    console.log("::error::Falta el secreto de GitHub MILA_AVISOS_SECRET (el mismo del puente de avisos de Mila): sin él el sitio no acepta los mensajes.");
    process.exitCode = 1; return;
  }
  const url = env.SITE_URL || "https://travelpuzzle.com.mx";
  const r = await leerGmail({
    credencial, fetch, hoy: new Date().toISOString(), log: console.log,
    sitio: sitioHttp({ url, secreto: env.MILA_AVISOS_SECRET, fetch, log: console.log }),
  });
  // El registro de Actions puede ser público: solo cuentas y errores sin Message-ID ni direcciones.
  const limpio = (e: string) => e.replace(/<[^>]*>/g, "<…>").replace(/[^\s@<>]+@[^\s@<>]+/g, "…@…");
  console.log(JSON.stringify(r.estado === "leido" ? { ...r, errores: r.errores.map(limpio) } : r, null, 2));
  if (r.estado === "leido" && r.errores.length) console.log(`::warning::gmail: ${r.errores.length} error(es) en la corrida; los demás mensajes sí se guardaron.`);
  // REQ-11996: con errores y nada guardado, el workflow sale en rojo.
  if (r.estado === "leido" && falloTotal(r.registrados + r.historicos, r.errores)) { console.log("::error::gmail: no se guardó ningún mensaje"); process.exitCode = 1; }
}

main().catch((e) => { console.log(`::error::gmail: ${(e as Error).message}`); process.exitCode = 1; });
