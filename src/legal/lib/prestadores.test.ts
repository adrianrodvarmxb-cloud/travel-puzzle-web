import { describe, it, expect } from "vitest";
import { CONDICIONES_PRESTADORES, bloqueCondicionesPrestadores, prestadorCubierto } from "./prestadores";
import { TERMINOS } from "./terminos";
import { hiddenProviders } from "@/catalog/lib/provider-visibility";

describe("/terminos · condiciones de cada prestador (REQ-11216)", () => {
  it("REQ-11216: FREETOUR y Tangol tienen su entrada, con la fuente de sus condiciones", () => {
    expect(prestadorCubierto("freetour")).toBe(true);
    expect(prestadorCubierto("tangol")).toBe(true);
    expect(prestadorCubierto("tangol-partidos")).toBe(true);
    for (const c of CONDICIONES_PRESTADORES) expect(c.fuente.length).toBeGreaterThan(10);
  });

  it("REQ-11216: todo proveedor que entra al catálogo tras su bandera tiene entrada antes de publicarse", () => {
    for (const id of hiddenProviders({})) expect(prestadorCubierto(id), id).toBe(true);
  });

  it("REQ-11216: como los referentes y los acuerdos, los T&C no nombran al operador (va en la ficha y la confirmación)", () => {
    const bloque = bloqueCondicionesPrestadores();
    for (const marca of [/free ?tour/i, /tangol/i]) expect(bloque).not.toMatch(marca);
    expect(bloque).toContain("la ficha y la confirmación");
  });

  it("REQ-11216: tours a propina: sin costo, propina voluntaria; si hay pago, es en euros con el prestador y el peso es aproximado", () => {
    const b = bloqueCondicionesPrestadores();
    expect(b).toMatch(/propina es voluntaria/);
    expect(b).toMatch(/en euros/);
    expect(b).toMatch(/aproximado/);
    expect(b).toMatch(/no lo cobra Travel Puzzle/);
    expect(b).toMatch(/reembolso es automático/);
  });

  it("REQ-11216: operador receptivo: asistencia en destino, 24 horas, 100 % si cancela el operador y mismo medio de pago", () => {
    const b = bloqueCondicionesPrestadores();
    expect(b).toMatch(/emergencias 24 h/);
    expect(b).toMatch(/hasta 24 horas antes del servicio/);
    expect(b).toMatch(/100 %/);
    expect(b).toMatch(/mismo medio de pago/);
  });

  it("REQ-11216: Fantástica China tiene su entrada al firmar el acuerdo v6 (cláusulas 4, 5.3 y 10), sin nombrarla", () => {
    expect(prestadorCubierto("fantastica-china")).toBe(true);
    const fc = CONDICIONES_PRESTADORES.find((c) => c.providerIds.includes("fantastica-china"))!;
    expect(fc.fuente).toMatch(/v6 firmado/);
    expect(fc.texto).toMatch(/entre 30 y 45 días/);
    expect(fc.texto).toMatch(/48 horas/);
    expect(fc.texto).toMatch(/caso por caso/);
    expect(fc.texto).toMatch(/servicios no utilizados/);
    expect(fc.texto).toMatch(/alternativa de igual o mejor nivel/);
    expect(fc.texto).toMatch(/14 días/);
    expect(fc.texto).toMatch(/mismo medio de pago/);
    expect(bloqueCondicionesPrestadores()).not.toMatch(/fant[aá]stica|china|optima/i);
  });

  it("REQ-11216: Tangol tal cual su acuerdo v4.1 firmado: plazo más estricto, cargos por no-show, sin cargo si no confirma, vuelos y reclamaciones", () => {
    const tg = CONDICIONES_PRESTADORES.find((c) => c.providerIds.includes("tangol"))!;
    expect(tg.fuente).toMatch(/1\.5.*4\.2.*5\.1.*5\.2.*5\.3.*5\.4.*6\.2.*6\.3/);
    expect(tg.texto).toMatch(/el más estricto/);
    expect(tg.texto).toMatch(/no se presenta \(no-show\)/);
    expect(tg.texto).toMatch(/no se confirma.*no se hace ningún cargo/);
    expect(tg.texto).toMatch(/aerolínea/);
    expect(tg.texto).toMatch(/14 días/);
    expect(tg.texto).toMatch(/Ley Federal de Protección al Consumidor/);
  });

  it("REQ-11216: el bloque va dentro de «Prestadores de servicios», antes de la puntualidad", () => {
    const i = TERMINOS.indexOf("## Prestadores de servicios\n");
    const fin = TERMINOS.indexOf("\n## ", i + 3);
    const j = TERMINOS.indexOf(bloqueCondicionesPrestadores());
    expect(j).toBeGreaterThan(i);
    expect(j).toBeLessThan(fin);
    expect(j).toBeLessThan(TERMINOS.indexOf("EL CLIENTE debe presentarse puntualmente"));
  });
});
