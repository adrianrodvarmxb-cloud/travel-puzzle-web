// REQ-11394: las pruebas de planes de consulta corren el Prisma real (src/lib/d1/prisma-en-memoria.ts).
// En CI la suite corre antes del paso «Cliente de Prisma»; si el cliente no está generado, se genera aquí una vez.
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";

export default function setup() {
  if (existsSync(path.resolve(__dirname, "../../node_modules/.prisma/client/schema.prisma"))) return;
  execSync("npx prisma generate", { stdio: "inherit", env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? "file:./dev.db" } });
}
