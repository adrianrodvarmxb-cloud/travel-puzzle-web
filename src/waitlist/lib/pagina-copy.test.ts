import { describe, expect, it } from "vitest";
import { paginaListaEspera } from "./pagina-copy";

describe("REQ-11673: página de la lista de espera en el idioma del cliente", () => {
  it("REQ-11673: cada idioma trae sus textos; sin idioma, español igual que antes", () => {
    expect(paginaListaEspera(null).vencido.title).toBe("Este enlace ya no está vigente");
    expect(paginaListaEspera("pt").confirmar).toBe("Sim, me tire da lista");
    expect(paginaListaEspera("de").hecho.title).toBe("Erledigt, wir benachrichtigen dich nicht mehr");
    for (const l of ["en", "pt", "fr", "de", "it"]) expect(paginaListaEspera(l).fallo.title).not.toBe(paginaListaEspera("es").fallo.title); // REQ-11985
    for (const l of ["en", "pt", "fr", "de", "it"]) expect(paginaListaEspera(l).baja.title).not.toBe(paginaListaEspera("es").baja.title);
  });
});
