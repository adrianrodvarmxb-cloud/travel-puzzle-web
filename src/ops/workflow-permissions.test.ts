import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";

// REQ-11023: todo workflow declara `permissions:` (el GITHUB_TOKEN no hereda los permisos por defecto del repo).
describe("REQ-11023: workflows con permisos mínimos", () => {
  it("REQ-11023: cada workflow de .github/workflows declara permissions", () => {
    const sin = readdirSync(".github/workflows").filter((f) => /\.ya?ml$/.test(f))
      .filter((f) => !/^permissions:/m.test(readFileSync(`.github/workflows/${f}`, "utf8")) && !/^\s{4}permissions:/m.test(readFileSync(`.github/workflows/${f}`, "utf8")));
    expect(sin).toEqual([]);
  });
});
