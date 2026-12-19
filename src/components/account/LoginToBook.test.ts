import { afterEach, describe, it, expect, vi } from "vitest";

afterEach(() => { vi.unstubAllEnvs(); });
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

async function load() {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_BOOKING_LOGIN_REQUIRED", "true");
  const { SessionProvider } = await import("next-auth/react");
  const { LoginToBook } = await import("./LoginToBook");
  return { SessionProvider, LoginToBook };
}

describe("REQ-11075: «Entra para reservar» en los formularios de reserva", () => {
  it("REQ-11075: sin sesión muestra entrar con Google o con enlace, no el formulario", async () => {
    const { SessionProvider, LoginToBook } = await load();
    const html = renderToStaticMarkup(createElement(SessionProvider, { session: null, children: createElement(LoginToBook, { lang: "es", children: createElement("form", { id: "datos" }) }) }));
    expect(html).toContain("Entra para reservar");
    expect(html).toContain("Recibir un enlace en mi correo");
    expect(html).not.toContain('id="datos"');
  });
  it("REQ-11677: «Entrar con Google» no sale hasta que el servidor confirma que Google está configurado", async () => {
    const { SessionProvider, LoginToBook } = await load();
    const html = renderToStaticMarkup(createElement(SessionProvider, { session: null, children: createElement(LoginToBook, { lang: "es", children: createElement("form", { id: "datos" }) }) }));
    expect(html).not.toContain("Entrar con Google");
    expect(html).toContain("Recibir un enlace en mi correo");
  });
  it("REQ-11075: con sesión muestra el formulario", async () => {
    const { SessionProvider, LoginToBook } = await load();
    const session = { user: { email: "ana@correo.com" }, expires: "2099-01-01T00:00:00.000Z" } as unknown as import("next-auth").Session;
    const html = renderToStaticMarkup(createElement(SessionProvider, { session, children: createElement(LoginToBook, { lang: "en", children: createElement("form", { id: "datos" }) }) }));
    expect(html).toContain('id="datos"');
    expect(html).not.toContain("Sign in to book");
  });
});
