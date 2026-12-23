// REQ-12236: apoyo de los workflows. `actual` lee por stdin `wrangler deployments status --json`;
// `ci` escribe wrangler.ci.jsonc y .dev.vars para levantar el Worker en el runner.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { configCi, versionActual } from "../ops/lib/version-humo";

if (process.argv[2] === "actual") console.log(versionActual(readFileSync(0, "utf8")));
else if (process.argv[2] === "ci") {
  writeFileSync("wrangler.ci.jsonc", configCi(readFileSync("wrangler.jsonc", "utf8")));
  const vars = ["FREETOUR_EMAIL", "FREETOUR_PASSWORD"].filter((n) => process.env[n]).map((n) => `${n}=${JSON.stringify(process.env[n])}`);
  for (const n of ["AUTH_SECRET", "CRON_SECRET"]) vars.push(`${n}="${randomBytes(32).toString("hex")}"`);
  writeFileSync(".dev.vars", vars.join("\n") + "\n", { mode: 0o600 });
} else throw new Error("Uso: version-humo.ts actual|ci");
