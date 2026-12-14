import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { SEARCH_CONSOLE_FILE, searchConsoleFileBody } from "./search-console";

describe("verificación de Search Console (REQ-11311)", () => {
  it("REQ-11311: el archivo responde exactamente lo que pide Google", () => {
    expect(searchConsoleFileBody()).toBe("google-site-verification: google2b824819ee73fa00.html");
  });
  it("REQ-11311: la ruta existe con el mismo nombre de archivo", () => {
    expect(existsSync(`src/app/${SEARCH_CONSOLE_FILE}/route.ts`)).toBe(true);
  });
});
