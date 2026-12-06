/**
 * REQ-11055: lo llama un paso `if: failure()` de un workflow de datos. Solo I/O: el texto sale de `avisoFalloWorkflow`
 * y los canales (correo y WhatsApp de Mila) de `canalesAvisoPODesdeEntorno`. Uso: npx tsx src/scripts/aviso-fallo.ts "<proceso>"
 */
import { avisoFalloWorkflow } from "../ops/lib/aviso-fallo";
import { avisarPO, canalesAvisoPODesdeEntorno } from "../notifications/aviso-po";
import { sendEmail } from "../notifications/resend";

const env = process.env;
const aviso = avisoFalloWorkflow({ proceso: process.argv[2] ?? "Workflow de datos", repo: env.GITHUB_REPOSITORY, runId: env.GITHUB_RUN_ID, server: env.GITHUB_SERVER_URL });
avisarPO(aviso, canalesAvisoPODesdeEntorno(env, { fetch, sendEmail, log: console.log })).then((r) => {
  if (r.canales.length === 0) console.log("::warning::Sin canales de aviso configurados");
});
