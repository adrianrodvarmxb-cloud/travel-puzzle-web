import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { lineaAceptacion } from "./aceptacion";
import { AceptaTerminos } from "@/components/reserva/AceptaTerminos";

describe("REQ-11363: línea de términos antes de pagar (sin casilla)", () => {
  it("REQ-11363: en español dice la frase pedida con enlaces a /terminos, /contrato-de-adhesion y /privacidad", () => {
    const l = lineaAceptacion("es");
    const texto = l.partes.map((p) => p.texto).join("");
    expect(texto).toContain("Al continuar aceptas los Términos, el contrato de adhesión registrado ante Profeco y la política de cancelación de esta opción");
    expect(l.partes.filter((p) => "href" in p).map((p) => (p as { href: string }).href)).toEqual(["/terminos", "/contrato-de-adhesion", "/privacidad"]);
  });
  it("REQ-11363: el componente pinta los tres enlaces y ninguna casilla; en otro idioma, en inglés", () => {
    const html = renderToStaticMarkup(createElement(AceptaTerminos, { lang: "es" }));
    for (const h of ['href="/terminos"', 'href="/contrato-de-adhesion"', 'href="/privacidad"']) expect(html).toContain(h);
    expect(html).not.toContain("checkbox");
    expect(renderToStaticMarkup(createElement(AceptaTerminos, { lang: "fr" }))).toContain("By continuing you accept the");
  });
});
