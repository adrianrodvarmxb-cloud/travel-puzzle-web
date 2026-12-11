import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AccountSignIn } from "./AccountSignIn";

// REQ-11200: aviso legal al entrar (Elías, soporte de FREETOUR, 2-12-2026: el usuario acepta las condiciones de Travel Puzzle).
describe("REQ-11200: «Al continuar aceptas los Términos y el Aviso de privacidad»", () => {
  it("REQ-11200: el aviso enlaza a /terminos y a /privacidad y ya no dice «Al entrar aceptas el aviso de privacidad»", () => {
    const html = renderToStaticMarkup(createElement(AccountSignIn, {}));
    expect(html).toContain("Al continuar aceptas los ");
    expect(html).toContain('<a href="/terminos" class="underline">Términos</a>');
    expect(html).toContain('<a href="/privacidad" class="underline">Aviso de privacidad</a>');
    expect(html).not.toContain("Al entrar aceptas");
  });
});
