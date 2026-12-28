// REQ-10968: FICHA_PROVIDER_GUARANTEES_ENABLED encendida (orden del PO del 1-12-2026, garantías sin Contrato de Adhesión).
// npx vitest run src/ficha/flag-provider-guarantees.test.ts
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { providerGuaranteesOn } from "./lib/flags";
import { guaranteesFor } from "./lib/guarantees";
import { TRIP_PROVIDER } from "./adapters/trip";

import { expandirWrangler } from "@/site/lib/banderas";
const wrangler = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));
const valor = wrangler.match(/"FICHA_PROVIDER_GUARANTEES_ENABLED":\s*"([^"]*)"/)?.[1];

function viaje(providerId: string | null) {
  return {
    provider: TRIP_PROVIDER,
    providerId,
    lang: "es" as const,
    section: "viajes",
    taxonomy: { tipo: { slug: "circuito" } },
    price: { amount: 1, currency: "USD" },
    booking: { chargedBy: "travelpuzzle" },
  } as unknown as Parameters<typeof guaranteesFor>[0];
}

describe("REQ-10968: garantías por proveedor encendidas (sin Contrato de Adhesión en el bloque 21)", () => {
  it("REQ-10968: wrangler.jsonc enciende FICHA_PROVIDER_GUARANTEES_ENABLED con \"true\" exacto", () => {
    expect(valor).toBe("true");
    expect(providerGuaranteesOn({ FICHA_PROVIDER_GUARANTEES_ENABLED: valor })).toBe(true);
  });

  it("REQ-10968: con la bandera de producción, ningún viaje de agencia menciona PROFECO ni el Contrato de Adhesión", () => {
    const on = providerGuaranteesOn({ FICHA_PROVIDER_GUARANTEES_ENABLED: valor });
    for (const id of ["ag-tas", "ag-fch", "cmw1i6ny60000psp7qpewtc21", "ag-exo", null]) {
      const textos = guaranteesFor(viaje(id), { providerGuarantees: on }).map((g) => g.text).join(" ");
      expect(textos).not.toMatch(/PROFECO|Adhesi/i);
    }
  });

  it("REQ-10968: un proveedor con datos en su expediente muestra solo los suyos; sin datos, nada (solo el enlace a /terminos)", () => {
    const on = providerGuaranteesOn({ FICHA_PROVIDER_GUARANTEES_ENABLED: valor });
    expect(guaranteesFor(viaje("ag-tas"), { providerGuarantees: on }).every((g) => g.id.startsWith("proveedor-"))).toBe(true);
    expect(guaranteesFor(viaje("ag-tas"), { providerGuarantees: on }).length).toBeGreaterThan(0);
    expect(guaranteesFor(viaje("ag-exo"), { providerGuarantees: on })).toEqual([]);
  });
});
