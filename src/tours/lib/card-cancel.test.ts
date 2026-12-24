import { describe, it, expect } from "vitest";
import { freeCancelIds } from "./card-cancel";
import { experienceCard } from "./experience-card";

const base = { key: "k", href: "/x", title: "T", image: null, city: "Cusco", duration: "3 h", formato: null, rating: null, reviews: 0, provider: "Op", price: null };

describe("REQ-11140: «Cancelación gratis» solo si el proveedor lo trae", () => {
  it("REQ-11140: con plazo en las opciones (JSON de D1 en texto) sale; sin datos o no reembolsable, no", () => {
    const rows = [
      { id: "a", availabilityRules: JSON.stringify({ options: [{ hoursCancelation: 24 }] }), cancellationPolicy: null },
      { id: "b", availabilityRules: null, cancellationPolicy: null },
      { id: "c", availabilityRules: "{roto", cancellationPolicy: "No reembolsable." },
    ];
    expect(freeCancelIds(rows)).toEqual(["a"]);
  });
  it("REQ-12342: un tour de Tangol que nunca devuelve el 100 % no lleva la etiqueta, aunque la API mande horas", () => {
    const fila = (id: string, externalId: number, providerId = "tangol") => ({ id, providerId, externalId, availabilityRules: { options: [{ hoursCancelation: 99 }] }, cancellationPolicy: "Términos Generales" });
    expect(freeCancelIds([fila("crucero", 48009), fila("sin-cancelacion", 48), fila("normal", 1), fila("otro-proveedor", 48009, "freetour")])).toEqual(["normal", "otro-proveedor"]);
  });
  it("REQ-11140: la tarjeta pinta la etiqueta solo con freeCancel=true, en el idioma de la página", () => {
    expect(experienceCard({ ...base, freeCancel: true }, "es").freeCancel).toBe("Cancelación gratis");
    expect(experienceCard({ ...base, freeCancel: true }, "en").freeCancel).toBe("Free cancellation");
    expect(experienceCard(base, "es").freeCancel).toBeNull();
  });
});
