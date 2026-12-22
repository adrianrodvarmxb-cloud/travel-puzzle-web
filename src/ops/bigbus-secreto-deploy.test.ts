import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { armarSecretos } from "./lib/worker-secrets";

describe("REQ-3330: la llave de prueba de Big Bus viaja de GitHub al Worker", () => {
  it("REQ-3330: con valor se manda como BIGBUS_OCTO_API_KEY; sin valor no", () => {
    const base = { existentes: ["CRON_SECRET", "AUTH_SECRET", "LINK_SECRET"], generar: () => "g" };
    expect(armarSecretos({ ...base, env: { BIGBUS_OCTO_API_KEY: "k" } }).secretos).toMatchObject({ BIGBUS_OCTO_API_KEY: "k" });
    expect(armarSecretos({ ...base, env: {} }).secretos).not.toHaveProperty("BIGBUS_OCTO_API_KEY");
  });
  it("REQ-3330: el deploy la toma del secreto de prueba de GitHub", () => {
    expect(readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8")).toContain("BIGBUS_OCTO_API_KEY: ${{ secrets.BIGBUS_OCTO_TEST_KEY }}");
  });
});
