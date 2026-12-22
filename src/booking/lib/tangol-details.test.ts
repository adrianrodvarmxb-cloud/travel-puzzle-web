// REQ-10962: paso «tus datos» de un tour de Tangol (G8 = B, G9 = B, G5 = B del plan de reservas). npx vitest run src/booking/lib/tangol-details.test.ts
import { describe, expect, it } from "vitest";
import type { TangolRates } from "@/tangol/lib/schemas";
import { tangolSteps } from "./tangol-steps";
import { checkTravellers, detailsReturnPath, tangolDetailsErrorText, tangolDetailsFromForm, tangolDetailsModel } from "./tangol-details";

const rates: TangolRates = {
  tourId: 2490, currency: "USD", discarded: 0,
  options: [
    { code: "A", description: "Salida de mañana", startTime: "08:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null },
    { code: "H", description: "Con traslado desde hotel", startTime: "07:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null },
  ],
  rates: [
    { option: "A", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 100, rackChild: 50, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" },
    { option: "H", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 130, rackChild: 65, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" },
  ],
  blackouts: [],
};
const now = new Date("2026-11-28T15:00:00Z");
const ages = { childFrom: 3, childTo: 11 };

const pasos = (query: Record<string, string>) => tangolSteps({ rates, today: "2026-11-28", now, months: 2, lang: "es", slug: "tour-ejemplo", query, ages, fx: { USD: 18.5, EUR: 21, date: "2026-12-11" } });

const formaBase = {
  slug: "tour-ejemplo", fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "1", bebes: "0", idioma: "es",
  nombre: "Ana", apellido: "Pérez", correo: "ana@example.com", telefono: "+52 55 1234 5678",
  viajero_0_tipo: "adult", viajero_0_nombre: "Ana", viajero_0_apellido: "Pérez", viajero_0_nacimiento: "1988-03-04",
  viajero_1_tipo: "adult", viajero_1_nombre: "Luis", viajero_1_apellido: "Pérez", viajero_1_nacimiento: "1985-11-20",
  viajero_2_tipo: "child", viajero_2_nombre: "Sofía", viajero_2_apellido: "Pérez", viajero_2_nacimiento: "2019-06-15", viajero_2_edad: "7",
  hotel: "", comentarios: "", tutor: "on", // REQ-11410: hay una niña, la casilla del tutor va marcada
};

describe("REQ-10962: «tus datos» de Tangol: lectura del formulario (G8 = B: titular con contacto, nombre y apellido de cada viajero)", () => {
  it("REQ-10962: un formulario completo se lee como titular + viajeros por tipo, con la fecha, la opción y las personas del paso anterior", () => {
    const r = tangolDetailsFromForm(formaBase);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.slug).toBe("tour-ejemplo");
    expect(r.value.date).toBe("2026-12-02");
    expect(r.value.option).toBe("A");
    expect(r.value.people).toEqual({ adults: 2, children: 1, infants: 0 });
    expect(r.value.holder).toEqual({ firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "+52 55 1234 5678" });
    expect(r.value.travellers).toEqual([
      { kind: "adult", firstName: "Ana", lastName: "Pérez", age: null, birthDate: "1988-03-04" },
      { kind: "adult", firstName: "Luis", lastName: "Pérez", age: null, birthDate: "1985-11-20" },
      { kind: "child", firstName: "Sofía", lastName: "Pérez", age: 7, birthDate: "2019-06-15" },
    ]);
    expect(r.value.hotel).toBe("");
    expect(r.value.language).toBe("es");
  });

  it("REQ-10962: los viajeros deben ser exactamente los adultos, niños y bebés del paso de personas; si no, no pasa", () => {
    const { viajero_2_tipo: _t, viajero_2_nombre: _n, viajero_2_apellido: _a, viajero_2_edad: _e, ...sinNina } = formaBase;
    expect(tangolDetailsFromForm(sinNina)).toEqual({ ok: false, code: "travellers-count" });
    expect(tangolDetailsFromForm({ ...formaBase, viajero_2_tipo: "infant" })).toEqual({ ok: false, code: "travellers-count" });
  });

  it("REQ-10962: correo inválido, teléfono corto, opción con caracteres raros o personas fuera de 1–20 → «datos»; nunca se aceptan campos de más", () => {
    expect(tangolDetailsFromForm({ ...formaBase, correo: "ana" })).toEqual({ ok: false, code: "datos" });
    expect(tangolDetailsFromForm({ ...formaBase, telefono: "12" })).toEqual({ ok: false, code: "datos" });
    expect(tangolDetailsFromForm({ ...formaBase, opcion: "A; drop" })).toEqual({ ok: false, code: "datos" });
    expect(tangolDetailsFromForm({ ...formaBase, adultos: "0" })).toEqual({ ok: false, code: "datos" });
    const r = tangolDetailsFromForm({ ...formaBase, neto: "1", comision: "20" } as Record<string, string>);
    expect(r.ok).toBe(true);
    if (r.ok) expect(Object.keys(r.value)).not.toContain("neto");
  });

  it("REQ-10962: los valores de la URL pueden venir repetidos (arreglos) y se toma el primero", () => {
    const r = tangolDetailsFromForm({ ...formaBase, adultos: ["2", "9"] });
    expect(r.ok && r.value.people.adults).toBe(2);
  });
});

describe("REQ-10962: comprobación contra la ficha y la opción (edades del proveedor, hotel si hay recogida)", () => {
  const ok = tangolDetailsFromForm(formaBase);
  const value = ok.ok ? ok.value : (null as never);

  it("REQ-10962: la edad de cada niño va dentro de las edades que da el proveedor; sin edad o fuera de rango no pasa", () => {
    expect(checkTravellers(value, { ages, pickup: false })).toEqual({ ok: true });
    const mayor = { ...value, travellers: value.travellers.map((t) => (t.kind === "child" ? { ...t, age: 14 } : t)) };
    expect(checkTravellers(mayor, { ages, pickup: false })).toEqual({ ok: false, code: "child-age" });
    const sinEdad = { ...value, travellers: value.travellers.map((t) => (t.kind === "child" ? { ...t, age: null } : t)) };
    expect(checkTravellers(sinEdad, { ages, pickup: false })).toEqual({ ok: false, code: "child-age" });
    // Sin edades del proveedor no se exige la edad (no se inventa un rango).
    expect(checkTravellers(sinEdad, { ages: null, pickup: false })).toEqual({ ok: true });
  });

  it("REQ-10962: con recogida en hotel, el hotel es obligatorio; sin recogida, opcional", () => {
    expect(checkTravellers(value, { ages, pickup: true })).toEqual({ ok: false, code: "hotel" });
    expect(checkTravellers({ ...value, hotel: "Hotel Posada" }, { ages, pickup: true })).toEqual({ ok: true });
  });
});

describe("REQ-10962: modelo del paso «tus datos» (G9 = B: leyenda de datos a Uruguay y Argentina; G5: política de la opción; resumen con tarifa pública)", () => {
  const query = { fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "1", bebes: "0" };

  it("REQ-10962: sin fecha, opción o total válido no hay modelo (no se piden datos sin saber qué se reserva)", () => {
    expect(tangolDetailsModel({ tangol: pasos({}), lang: "es", slug: "tour-ejemplo", query: {} })).toBeNull();
    const sinOpcion = { ...query, opcion: "ZZ" };
    expect(tangolDetailsModel({ tangol: pasos(sinOpcion), lang: "es", slug: "tour-ejemplo", query: sinOpcion })).toBeNull();
  });

  it("REQ-10962: con total válido: una fila por viajero (adultos, niños con sus edades, bebés), hotel opcional sin recogida, leyenda con Tangol Tours, Uruguay y Argentina y liga al aviso, resumen con la tarifa pública y la política de la opción", () => {
    const m = tangolDetailsModel({ tangol: pasos(query), lang: "es", slug: "tour-ejemplo", query });
    expect(m).not.toBeNull();
    if (!m) return;
    expect(m.date).toBe("2026-12-02");
    expect(m.option).toMatchObject({ code: "A", name: "Salida de mañana", startTime: "08:00", hoursCancelation: 48 });
    expect(m.people).toEqual({ adults: 2, children: 1, infants: 0 });
    expect(m.travellers).toEqual([
      { index: 0, kind: "adult", ages: null },
      { index: 1, kind: "adult", ages: null },
      { index: 2, kind: "child", ages: { childFrom: 3, childTo: 11 } },
    ]);
    expect(m.hotelRequired).toBe(false);
    expect(m.operator).toBe("Tangol Tours");
    expect(m.legend.text).toContain("Tangol Tours");
    expect(m.legend.text).toContain("Uruguay");
    expect(m.legend.text).toContain("Argentina");
    expect(m.legend.privacyHref).toBe("/privacidad");
    expect(m.summary.total).toBe(250);
    expect(m.summary.currency).toBe("USD");
    expect(m.summary.lines.map((l) => [l.kind, l.count, l.subtotal])).toEqual([["adult", 2, 200], ["child", 1, 50]]);
    // REQ-11324: el resumen trae la vista en pesos finales que ya armó `tangolSteps`; el total del campo oculto sigue en USD.
    expect(m.summary.view).toEqual(pasos(query).quoteView);
    expect(m.action).toBe("/api/tangol/compra");
    expect(m.backHref).toBe("/reservar/tour-ejemplo?paso=people&fecha=2026-12-02&opcion=A&adultos=2&ninos=1&bebes=0");
    expect(m.error).toBeNull();
    expect(JSON.stringify(m)).not.toMatch(/neto|comisi|utilidad|euro/i);
  });

  it("REQ-10962: la opción con traslado desde hotel exige el hotel", () => {
    const q = { ...query, opcion: "H" };
    const m = tangolDetailsModel({ tangol: pasos(q), lang: "es", slug: "tour-ejemplo", query: q });
    expect(m?.hotelRequired).toBe(true);
  });

  it("REQ-10962: `?error=` de la URL se traduce a un mensaje; «disabled» dice que el pago en línea aún no está y manda al asesor, sin inventar otra cosa", () => {
    const q = { ...query, error: "disabled" };
    const m = tangolDetailsModel({ tangol: pasos(q), lang: "en", slug: "tour-ejemplo", query: q });
    expect(m?.error).toBe("disabled");
    expect(tangolDetailsErrorText("disabled", "en")).toMatch(/advisor/i);
    expect(tangolDetailsErrorText("datos", "es")).toMatch(/revisa/i);
    expect(tangolDetailsErrorText("child-age", "es")).toMatch(/edad/i);
    expect(tangolDetailsErrorText("hotel", "es")).toMatch(/hotel/i);
    const otro = { ...query, error: "lo-que-sea" };
    expect(tangolDetailsModel({ tangol: pasos(otro), lang: "es", slug: "tour-ejemplo", query: otro })?.error).toBeNull();
  });

  it("REQ-10964: los motivos del cobro (precio que cambió, opción que ya no se ofrece, sin tarifas) tienen texto en los 6 idiomas y se leen de la URL", () => {
    for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const) {
      for (const code of ["price-changed", "not-offered", "unavailable"] as const) expect(tangolDetailsErrorText(code, lang).length).toBeGreaterThan(10);
    }
    expect(tangolDetailsErrorText("price-changed", "es")).toMatch(/precio/i);
    expect(tangolDetailsErrorText("not-offered", "es")).toMatch(/fecha/i);
    expect(tangolDetailsErrorText("unavailable", "es")).toMatch(/asesor/i);
    const q = { ...query, error: "price-changed" };
    expect(tangolDetailsModel({ tangol: pasos(q), lang: "es", slug: "tour-ejemplo", query: q })?.error).toBe("price-changed");
    expect(detailsReturnPath({ slug: "tour-ejemplo", date: "2026-12-02", option: "A", people: null }, "price-changed")).toContain("error=price-changed");
  });

  it("REQ-10962: la leyenda sale en los 6 idiomas de la página", () => {
    for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const) {
      const m = tangolDetailsModel({ tangol: pasos(query), lang, slug: "tour-ejemplo", query });
      expect(m?.legend.text).toContain("Tangol Tours");
    }
  });
});

describe("REQ-10962: ruta de regreso al paso «tus datos» con el motivo", () => {
  it("REQ-10962: conserva fecha, opción y personas y agrega `error`", () => {
    const r = tangolDetailsFromForm(formaBase);
    if (!r.ok) throw new Error("forma inválida");
    expect(detailsReturnPath(r.value, "disabled")).toBe("/reservar/tour-ejemplo?paso=details&fecha=2026-12-02&opcion=A&adultos=2&ninos=1&bebes=0&error=disabled");
  });
  it("REQ-10962: con el formulario inválido vuelve con lo que se pueda leer de la URL (slug limpio) y `error=datos`", () => {
    expect(detailsReturnPath({ slug: "Tour Ejemplo", date: null, option: null, people: null }, "datos")).toBe("/reservar/tour-ejemplo?paso=details&error=datos");
  });
});

describe("REQ-11410: confirmación del padre, madre o tutor en /reservar (REQ-10646)", () => {
  it("REQ-11410: con un menor y sin la casilla, regresa al paso con el motivo «guardian» y el texto lo explica", () => {
    const { tutor: _t, ...sinTutor } = formaBase;
    expect(tangolDetailsFromForm(sinTutor)).toEqual({ ok: false, code: "guardian" });
    expect(tangolDetailsErrorText("guardian", "es")).toContain("padre, madre o tutor");
  });

  it("REQ-11410: con la casilla marcada se lee como confirmada; sin menores no se exige", () => {
    const r = tangolDetailsFromForm(formaBase);
    expect(r.ok && r.value.guardian).toBe(true);
    const soloAdultos = { ...formaBase, ninos: "0", tutor: "" } as Record<string, string>;
    delete soloAdultos.viajero_2_tipo;
    const r2 = tangolDetailsFromForm(soloAdultos);
    expect(r2.ok).toBe(true);
  });

  it("REQ-11410: el modelo del paso pide la casilla solo si hay niños o bebés, con el texto en el idioma de la página", () => {
    const con = tangolDetailsModel({ tangol: pasos({ paso: "details", fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "1", bebes: "0" }), lang: "es", slug: "tour-ejemplo", query: {} });
    expect(con?.guardian).toEqual({ required: true, text: "Confirmo que soy padre, madre o tutor del menor, o que tengo su autorización, y que lo acompañará un adulto." });
    const sin = tangolDetailsModel({ tangol: pasos({ paso: "details", fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "0", bebes: "0" }), lang: "en", slug: "tour-ejemplo", query: {} });
    expect(sin?.guardian.required).toBe(false);
  });
});

describe("REQ-11769: fecha de nacimiento real de cada viajero de Tangol (PO, 22-12-2026: «ok pídelo»)", () => {
  it("REQ-11769: sin fecha, con fecha futura o imposible no pasa («datos»)", () => {
    for (const mala of [undefined, "", "2999-01-01", "1899-12-31", "2020-02-31", "15/06/2019"]) {
      expect(tangolDetailsFromForm({ ...formaBase, viajero_1_nacimiento: mala })).toEqual({ ok: false, code: "datos" });
    }
  });
});
