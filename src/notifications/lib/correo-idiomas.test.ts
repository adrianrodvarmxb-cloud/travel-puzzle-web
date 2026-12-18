import { describe, expect, it } from "vitest";
import { BOTON_MILA, botonMila, credencialesCorreo, mensajeMila, pieLegal, renderShell } from "./email-layout";

describe("REQ-11476: pie legal y botón de Mila de los correos en los 6 idiomas del sitio", () => {
  it("REQ-11476: el botón tiene texto en es, en, pt, fr, de, it", () => {
    expect(Object.keys(BOTON_MILA).sort()).toEqual(["de", "en", "es", "fr", "it", "pt"]);
  });

  it("REQ-11476: el mensaje prellenado sale completo en el idioma, con folio y viaje", () => {
    expect(mensajeMila({ lang: "pt", folio: "SOL-1", viaje: "Petra", quiero: "quero saber" })).toBe("Olá Mila, tenho a reserva SOL-1 (Petra) e quero saber.");
    expect(mensajeMila({ lang: "de", quiero: "ich habe eine Frage" })).toBe("Hallo Mila, ich habe eine Frage.");
    expect(mensajeMila({ lang: "it", folio: "TP-9", quiero: "ho un dubbio", tipo: "compra" })).toBe("Ciao Mila, ho l'acquisto TP-9 e ho un dubbio.");
  });

  it("REQ-11476: español e inglés no cambian; un idioma desconocido sigue en español", () => {
    expect(mensajeMila({ lang: "es", folio: "SOL-1", quiero: "tengo una duda" })).toBe("Hola Mila, tengo la reserva SOL-1 y tengo una duda.");
    expect(mensajeMila({ lang: "en", folio: "SOL-1", quiero: "I have a question" })).toBe("Hi Mila, I have booking SOL-1 and I have a question.");
    expect(mensajeMila({ lang: "zh", quiero: "x" })).toBe("Hola Mila, x.");
    expect(botonMila({ lang: "zh", whatsapp: "526181129459", quiero: "x" }).text).toContain("Escríbele a Mila por WhatsApp");
  });

  it("REQ-11476: botón y nota en francés", () => {
    const b = botonMila({ lang: "fr", whatsapp: "526181129459", folio: "SOL-1", quiero: "x" });
    expect(b.html).toContain("Écrivez à Mila sur WhatsApp");
    expect(b.html).toContain("Le message contient déjà votre référence SOL-1.");
  });

  it("REQ-11476: el pie legal (RNT, contrato Profeco, términos, privacidad) en cada idioma; es y en como antes", () => {
    expect(credencialesCorreo("es")).toBe("RNT 0410005dffc63 · Contrato de adhesión Profeco No. 6635-2023");
    expect(credencialesCorreo("en")).toBe("RNT 0410005dffc63 · Consumer contract registered with Profeco No. 6635-2023");
    expect(credencialesCorreo("pt")).toBe("RNT 0410005dffc63 · Contrato de adesão registrado na Profeco nº 6635-2023");
    expect(pieLegal("it")).toContain(">Termini<");
    expect(pieLegal("de")).toContain(">Datenschutz<");
    expect(pieLegal("es")).toContain(">Privacidad<");
    expect(pieLegal("zh")).toContain(">Privacy<");
    const html = renderShell({ lang: "fr", subject: "s", preheader: "p", logoUrl: "l", labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "x" }, body: "" });
    expect(html).toContain('<html lang="fr"');
    expect(html).toContain("Contrat d&#39;adhésion enregistré auprès de la Profeco n° 6635-2023");
    expect(html).toContain(">Conditions<");
  });
});
