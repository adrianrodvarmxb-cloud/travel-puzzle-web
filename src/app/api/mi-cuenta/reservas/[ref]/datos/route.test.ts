import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ auth: vi.fn(), enviar: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: m.auth }));
vi.mock("@/reservas-proveedor/deps", () => ({ datosOperadorDeps: () => ({}) }));
vi.mock("@/reservas-proveedor/datos-operador", () => ({ enviarDatosOperador: m.enviar }));
import { safeReturnTo } from "@/accounts/lib/booking-identity";
import { POST } from "./route";

const REF = "TP-SOL-20261211-ABCD";
const mandar = async (q: string) => {
  const r = await POST(new Request(`https://x.mx/api/mi-cuenta/reservas/${REF}/datos${q}`, { method: "POST", body: new FormData() }), { params: Promise.resolve({ ref: REF }) });
  return { status: r.status, url: new URL(r.headers.get("location")!) };
};

describe("REQ-11895: el formulario de datos conserva el idioma de la compra", () => {
  beforeEach(() => { vi.clearAllMocks(); m.auth.mockResolvedValue({ user: { email: "ana@example.com" } }); m.enviar.mockResolvedValue({ r: "invalido", campo: "pasaporte" }); });

  it.each(["es", "en", "pt", "fr", "de", "it"])("REQ-11895: al mandarlo en %s regresa en ese idioma, con el campo por corregir", async (idioma) => {
    const { status, url } = await mandar(`?idioma=${idioma}`);
    expect(status).toBe(303);
    expect(url.pathname).toBe(`/mi-cuenta/reservas/${REF}/datos`);
    expect(Object.fromEntries(url.searchParams)).toEqual({ resultado: "invalido", campo: "pasaporte", idioma });
  });

  it("REQ-11895: si la sesión venció, entra y regresa al formulario en su idioma", async () => {
    m.auth.mockResolvedValue(null);
    const { url } = await mandar("?idioma=de");
    expect(url.pathname).toBe("/mi-cuenta/entrar");
    expect(safeReturnTo(url.searchParams.get("volver"))).toBe(`/mi-cuenta/reservas/${REF}/datos?idioma=de`);
    expect(m.enviar).not.toHaveBeenCalled();
  });

  it("REQ-11895: un idioma que no existe cae en español", async () => {
    expect((await mandar("?idioma=xx")).url.searchParams.get("idioma")).toBe("es");
  });
});
