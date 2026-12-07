// REQ-11146: las llaves de Stripe viajan con cada versión desde los secretos de GitHub, para que un deploy en curso no
// regrese a la llave anterior una llave cargada a mano en el panel de Cloudflare (6-12-2026: el PO cargó la llave real
// y el checkout siguió abriendo cs_test_).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { armarSecretos, SECRETOS_DE_GITHUB } from "./lib/worker-secrets";

describe("REQ-11146: STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET viajan con la versión", () => {
  it("REQ-11146: están en la lista de secretos de GitHub y se mandan cuando tienen valor", () => {
    expect(SECRETOS_DE_GITHUB).toEqual(expect.arrayContaining(["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"]));
    const { secretos } = armarSecretos({ env: { STRIPE_SECRET_KEY: "sk_x", STRIPE_WEBHOOK_SECRET: "whsec_x" }, existentes: ["CRON_SECRET", "AUTH_SECRET", "LINK_SECRET"], generar: () => "g" });
    expect(secretos).toMatchObject({ STRIPE_SECRET_KEY: "sk_x", STRIPE_WEBHOOK_SECRET: "whsec_x" });
  });
  it("REQ-11146: sin valor en GitHub no se mandan (la versión hereda la que ya tiene el Worker)", () => {
    const { secretos } = armarSecretos({ env: {}, existentes: ["CRON_SECRET", "AUTH_SECRET", "LINK_SECRET"], generar: () => "g" });
    expect(secretos).not.toHaveProperty("STRIPE_SECRET_KEY");
  });
  it("REQ-11146: el workflow de deploy pasa los dos secretos al paso que arma el archivo", () => {
    const wf = readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8");
    expect(wf).toContain("STRIPE_SECRET_KEY: ${{ secrets.STRIPE_SECRET_KEY }}");
    expect(wf).toContain("STRIPE_WEBHOOK_SECRET: ${{ secrets.STRIPE_WEBHOOK_SECRET }}");
  });
});
