import { describe, expect, it } from "vitest";
import { pagoCopy } from "@/cart/lib/pago-copy";
import { TERMINOS } from "./terminos";
import { PRIVACIDAD_INTEGRAL, PRIVACIDAD_SIMPLIFICADO } from "./privacidad";
import { EN } from "./traducciones/en";
import { PT } from "./traducciones/pt";
import { FR } from "./traducciones/fr";
import { DE } from "./traducciones/de";
import { IT } from "./traducciones/it";

// Textos del dictamen docs/legal/dictamen-tarjeta-mismo-viaje-2026-12-21.md, punto 4.
describe("REQ-11701: Términos y privacidad dicen cómo se cobra un viaje con varios servicios", () => {
  it("REQ-11701: «Política de pago» dice cuándo se cobra cada servicio y no niega los cobros sin clic", () => {
    const pago = TERMINOS.split("\n## ").find((s) => s.startsWith("Política de pago"))!;
    expect(pago).toContain("por el monto en pesos ahí indicado, una sola vez y únicamente cuando el prestador lo confirme");
    expect(pago).toContain("TRAVEL PUZZLE avisa por correo antes de cada cobro");
    expect(pago).toContain("retiene ese monto sin cobrarlo; si el prestador no confirma en un máximo de 6 días, se libera sin cargo."); // REQ-12537
    expect(pago).toContain("La tarjeta se elimina cuando se resuelve el último servicio y, a más tardar, el día en que inicia.");
    expect(TERMINOS).not.toContain("nunca hace cargos automáticos");
  });

  it("REQ-11701: el aviso integral y el simplificado dicen para qué se conserva la tarjeta y cuándo se borra", () => {
    const [fines, datos] = PRIVACIDAD_INTEGRAL.split("\n## ").slice(1, 3);
    expect(fines.indexOf("Si paga varios servicios de un mismo viaje")).toBeLessThan(fines.indexOf("El envío de publicidad"));
    expect(datos).toContain("Nunca recibimos el número completo ni el código de seguridad.");
    expect(PRIVACIDAD_INTEGRAL).toContain("guarda su tarjeta para cobrar los servicios del viaje que usted autorizó");
    expect(PRIVACIDAD_SIMPLIFICADO).toContain("Stripe conserva su tarjeta solo para cobrarlos cuando se confirmen y después se elimina.");
  });

  it.each([["en", EN], ["pt", PT], ["fr", FR], ["de", DE], ["it", IT]] as const)("REQ-11701: en %s los Términos nombran el botón como sale en la pantalla", (lang, tr) => {
    expect(tr.terminos.texto).toContain(pagoCopy(lang).boton);
    expect(tr.privacidad.texto).not.toMatch(/Quitar tarjeta/);
  });

  // Nadie ofrece hoy la casilla de «compras futuras»: su texto (dictamen 20-12) entra cuando exista.
  it("REQ-11701: no promete guardar la tarjeta para compras futuras", () => {
    expect(TERMINOS + PRIVACIDAD_INTEGRAL).not.toMatch(/compras futuras|pagos futuros|marcar la casilla/);
  });

  it("REQ-11701: en español también", () => expect(TERMINOS).toContain(pagoCopy("es").boton));
});
