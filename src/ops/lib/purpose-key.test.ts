import { describe, it, expect } from "vitest";
import { linkSecret } from "./purpose-key";
import { CLAVES_INTERNAS } from "./worker-secrets";

describe("REQ-11021: llaves de enlaces firmados separadas de CRON_SECRET", () => {
  it("REQ-11021: LINK_SECRET se genera solo en la publicación como las demás claves internas", () => {
    expect(CLAVES_INTERNAS).toContain("LINK_SECRET");
  });
  it("REQ-11021: cada propósito tiene su llave y ninguna es CRON_SECRET", () => {
    const env = { LINK_SECRET: "L".repeat(44), CRON_SECRET: "C".repeat(44) };
    const a = linkSecret(env, "password-link");
    const b = linkSecret(env, "review-link");
    expect(a).not.toBe(b);
    expect(a).not.toContain(env.CRON_SECRET);
    expect(b).not.toContain(env.CRON_SECRET);
  });
  it("REQ-11021: sin LINK_SECRET no hay llave (falla cerrada: ningún enlace es válido)", () => {
    expect(linkSecret({ CRON_SECRET: "C".repeat(44) }, "review-link")).toBe("");
  });
});
