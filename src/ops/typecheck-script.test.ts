import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("REQ-11637: `npm run typecheck` corre tsc con la pila ampliada (no se desborda con .next/ presente)", () => {
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> };
  expect(scripts.typecheck).toBe("node --stack-size=8000 node_modules/typescript/bin/tsc --noEmit");
});
