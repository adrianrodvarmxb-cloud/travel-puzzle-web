import { readFileSync } from "node:fs";
import { describe, it, expect, afterEach, vi } from "vitest";
import { pedir, errorDeFormulario } from "./pedir";

afterEach(() => vi.unstubAllGlobals());
const src = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

describe("errores que se le ocultaban a quien usa la pantalla", () => {
  it("REQ-11992: sin red no lanza; responde ok=false y status 0", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    expect(await pedir("/x")).toEqual({ ok: false, status: 0, data: {} });
  });
  it("REQ-11989: un 500 sin JSON es ok=false", async () => {
    vi.stubGlobal("fetch", async () => new Response("boom", { status: 500 }));
    expect(await pedir("/x")).toEqual({ ok: false, status: 500, data: {} });
  });
  it("REQ-11991: solo el 400 culpa al dato; 500 y red dan mensaje genérico", () => {
    expect(errorDeFormulario(400, "Escribe un correo válido.")).toBe("Escribe un correo válido.");
    expect(errorDeFormulario(429, "x")).toBe("Demasiados intentos. Espera un minuto.");
    for (const s of [0, 500, 502]) expect(errorDeFormulario(s, "x")).toBe("No pudimos completarlo. Inténtalo de nuevo en unos minutos.");
    for (const f of ["components/account/AccountSettings.tsx", "components/account/AccountSignIn.tsx", "components/admin/AdminSignIn.tsx"])
      expect(src(f)).toContain("errorDeFormulario(");
  });
  it.each(["BorradorControl", "TarifaAvisoControl", "TarifaViajeSelector", "trips/StatusButtons", "SetPasswordForm", "AdminSignIn", "RequestStatusControl", "trips/TranslationEditor"])(
    "REQ-11992/REQ-11989: %s no llama a fetch sin atrapar el fallo", (c) => {
      expect(src(`components/admin/${c}.tsx`)).not.toMatch(/await fetch\(/);
    });
  it("REQ-11990: un fallo del servidor no se muestra como enlace vencido", () => {
    expect(src("components/reviews/ModerateButtons.tsx")).not.toContain("?? 'invalid'");
  });
});
