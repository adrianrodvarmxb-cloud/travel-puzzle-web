import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("typecheck estable", () => {
  it("REQ-11637: `npm run typecheck` corre tsc con la pila ampliada para que no se desborde", () => {
    const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
    expect(scripts.typecheck).toBe("node --stack-size=8000 node_modules/typescript/bin/tsc --noEmit");
  });
});
