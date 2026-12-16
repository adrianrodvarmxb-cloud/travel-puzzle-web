import { describe, expect, it } from "vitest";
import { countryIso2, countryTranslations, ISO_COUNTRY_NAMES } from "./ids";

// REQ-1340
describe("REQ-1340: /destinos/gb dice «Reino Unido» y Edimburgo cuelga de GB", () => {
  it("REQ-1340: el país GB se pinta «Reino Unido» aunque la fila traiga «Inglaterra»", () => {
    const t = countryTranslations("GB", { es: "Inglaterra", en: "England" }) as Record<string, string>;
    expect(t.es).toBe("Reino Unido");
    expect(t.en).toBe("United Kingdom");
    expect(ISO_COUNTRY_NAMES.GB.es).toBe("Reino Unido");
  });

  it("REQ-1340: Escocia (SCT, donde está Edimburgo) resuelve a gb, así la URL /destinos/gb/edimburgo existe", () => {
    expect(countryIso2({ code: "SCT", iso2: null })).toBe("GB");
  });
});
