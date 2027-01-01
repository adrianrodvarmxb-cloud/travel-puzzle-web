// REQ-10959: pasos «fecha y horario» y «personas» de Tangol en el paso de reserva único. npx vitest run src/booking/lib/tangol-steps.test.ts
import { describe, expect, it } from "vitest";
import type { TangolRates } from "@/tangol/lib/schemas";
import { tangolCalendar, tangolDateOptions, tangolPeopleQuote, tangolQuery, tangolSteps } from "./tangol-steps";

/** Tarifas públicas como las deja `parseTourRates` (sin neto ni comisión). Dos opciones, dos rangos de grupo. */
const rates: TangolRates = {
  tourId: 2490,
  currency: "USD",
  discarded: 0,
  options: [
    { code: "A", description: "Salida de mañana", startTime: "08:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: "Lunes, Miércoles y Viernes" },
    { code: "B", description: "Salida de tarde", startTime: "14:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null },
  ],
  rates: [
    { option: "A", currency: "USD", paxFrom: 1, paxTo: 3, rackAdult: 100, rackChild: 50, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" },
    { option: "A", currency: "USD", paxFrom: 4, paxTo: 10, rackAdult: 90, rackChild: 45, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" },
    { option: "B", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 120, rackChild: null, rackInfant: null, validFrom: "2026-12-01", validTo: "2027-03-31" },
  ],
  blackouts: [{ from: "2026-12-24", to: "2026-12-25" }],
};

const now = new Date("2026-11-28T15:00:00Z");
const today = "2026-11-28";
const base = { rates, today, now, months: 3, lang: "es" as const, slug: "tour-ejemplo", ages: { childFrom: 3, childTo: 11 }, fx: null };

describe("REQ-10959: calendario de Tangol para elegir fecha", () => {
  it("REQ-10959: solo se ofrecen los días con tarifa vigente, de operación de alguna opción, fuera de bloqueos y con la anticipación", () => {
    const cal = tangolCalendar(rates, { today, now, months: 3 });
    expect(cal).not.toBeNull();
    const dias = new Map(cal!.months.flatMap((m) => m.days).map((d) => [d.date, d]));
    expect(dias.get("2026-11-30")?.bookable).toBe(false); // antes de la vigencia (1-12)
    expect(dias.get("2026-12-01")?.bookable).toBe(true); // martes: la opción B opera todos los días
    expect(dias.get("2026-12-24")?.bookable).toBe(false); // bloqueo
    expect(dias.get("2026-12-02")?.bookable).toBe(true); // miércoles: A y B
    expect(cal!.currency).toBe("USD");
    // El precio «desde» del día es la tarifa pública más baja; nunca un neto.
    expect(dias.get("2026-12-02")?.from).toBe(90);
    // Un martes solo opera B: el «desde» del día es el de B, no el de una opción que ese día no sale.
    expect(dias.get("2026-12-01")?.from).toBe(120);
  });

  it("REQ-10959: sin ninguna fecha que se ofrezca en la ventana no hay calendario (nada de fachada vacía)", () => {
    expect(tangolCalendar({ ...rates, blackouts: [{ from: "2026-11-01", to: "2027-12-31" }] }, { today, now, months: 3 })).toBeNull();
  });
});

describe("REQ-10959: opciones y horarios del día elegido", () => {
  it("REQ-10959: un martes solo sale la opción que opera ese día, con su horario y su precio público de adulto", () => {
    const ops = tangolDateOptions(rates, "2026-12-01", { now });
    expect(ops.map((o) => o.code)).toEqual(["B"]);
    expect(ops[0]).toMatchObject({ name: "Salida de tarde", startTime: "14:00", adult: 120, currency: "USD" });
  });

  it("REQ-10959: un miércoles salen las dos; el precio de adulto es el más bajo de las tarifas vigentes de la opción", () => {
    const ops = tangolDateOptions(rates, "2026-12-02", { now });
    expect(ops.map((o) => o.code)).toEqual(["A", "B"]);
    expect(ops[0].adult).toBe(90);
  });

  it("REQ-10959: con menos anticipación que `hoursBooking` o en bloqueo no sale ninguna opción", () => {
    expect(tangolDateOptions(rates, "2026-12-01", { now: new Date("2026-12-01T10:00:00Z") })).toEqual([]);
    expect(tangolDateOptions(rates, "2026-12-25", { now })).toEqual([]);
  });
});

describe("REQ-10959: cotización por personas con la tarifa pública", () => {
  it("REQ-10959: el total es tarifa pública × personas del rango de grupo que cubre al grupo (adultos + niños)", () => {
    const q = tangolPeopleQuote(rates, { date: "2026-12-02", option: "A", adults: 2, children: 1, infants: 1 });
    expect(q.ok).toBe(true);
    expect(q.lines).toEqual([
      { kind: "adult", count: 2, unit: 100, subtotal: 200 },
      { kind: "child", count: 1, unit: 50, subtotal: 50 },
      { kind: "infant", count: 1, unit: 0, subtotal: 0 },
    ]);
    expect(q.total).toBe(250);
    expect(q.currency).toBe("USD");
    // Grupo de 4 cae en el segundo rango.
    expect(tangolPeopleQuote(rates, { date: "2026-12-02", option: "A", adults: 3, children: 1, infants: 0 }).total).toBe(3 * 90 + 45);
  });

  it("REQ-10959: PaxFrom/PaxTo en 0 o null no limitan el tamaño de grupo (así manda Tangol la tarifa sin rangos)", () => {
    const sinRango: TangolRates = { ...rates, rates: [{ option: "B", currency: "USD", paxFrom: 0, paxTo: 0, rackAdult: 120, rackChild: null, rackInfant: null, validFrom: null, validTo: null }, { option: "A", currency: "USD", paxFrom: null, paxTo: null, rackAdult: 100, rackChild: 50, rackInfant: 0, validFrom: null, validTo: null }] };
    expect(tangolPeopleQuote(sinRango, { date: "2026-12-02", option: "B", adults: 7, children: 0, infants: 0 }).total).toBe(840);
    expect(tangolPeopleQuote(sinRango, { date: "2026-12-02", option: "A", adults: 1, children: 2, infants: 0 }).total).toBe(200);
  });

  it("REQ-10959: sin tarifa de niño o de bebé para esa opción no se cotiza y se dice por qué (nunca se inventa un precio)", () => {
    const ninos = tangolPeopleQuote(rates, { date: "2026-12-02", option: "B", adults: 2, children: 1, infants: 0 });
    expect(ninos.ok).toBe(false);
    expect(ninos.reason).toBe("no-children");
    expect(ninos.total).toBeNull();
    const bebes = tangolPeopleQuote(rates, { date: "2026-12-02", option: "B", adults: 2, children: 0, infants: 1 });
    expect(bebes.reason).toBe("no-infants");
  });

  it("REQ-10959: fuera de todo rango de grupo, sin adultos, o fecha u opción que no se ofrecen → sin total", () => {
    expect(tangolPeopleQuote(rates, { date: "2026-12-02", option: "A", adults: 11, children: 0, infants: 0 }).reason).toBe("no-range");
    expect(tangolPeopleQuote(rates, { date: "2026-12-02", option: "A", adults: 0, children: 2, infants: 0 }).reason).toBe("no-adults");
    expect(tangolPeopleQuote(rates, { date: "2026-12-01", option: "A", adults: 2, children: 0, infants: 0 }).reason).toBe("not-offered");
    expect(tangolPeopleQuote(rates, { date: "2026-12-02", option: "Z", adults: 2, children: 0, infants: 0 }).reason).toBe("not-offered");
  });
});

describe("REQ-10959: modelo de los dos pasos desde la URL", () => {
  it("REQ-10959: sin fecha válida solo hay calendario; la fecha de la URL se acepta solo si se ofrece", () => {
    const sin = tangolSteps({ ...base, query: {} });
    expect(sin.date).toBeNull();
    expect(sin.options).toEqual([]);
    expect(sin.calendar?.copy.note).toMatch(/elige/i);
    expect(tangolSteps({ ...base, query: { fecha: "2026-12-24" } }).date).toBeNull();
    const con = tangolSteps({ ...base, query: { fecha: "2026-12-02" } });
    expect(con.date).toBe("2026-12-02");
    expect(con.options.map((o) => o.code)).toEqual(["A", "B"]);
    expect(con.options[0].href).toBe("/reservar/tour-ejemplo?paso=people&fecha=2026-12-02&opcion=A&adultos=1&ninos=0&bebes=0");
  });

  it("REQ-10959: con fecha y opción válidas se cotiza con las personas de la URL (adultos 1–20, niños y bebés 0–20; por omisión 1/0/0 desde REQ-11333) y sale el enlace al siguiente paso", () => {
    const m = tangolSteps({ ...base, query: { fecha: "2026-12-02", opcion: "A", adultos: "3", ninos: "1", bebes: "0" } });
    expect(m.option?.code).toBe("A");
    expect(m.people).toEqual({ adults: 3, children: 1, infants: 0 });
    expect(m.quote?.total).toBe(3 * 90 + 45);
    expect(m.ages).toEqual({ childFrom: 3, childTo: 11 });
    expect(m.nextHref).toBe("/reservar/tour-ejemplo?paso=details&fecha=2026-12-02&opcion=A&adultos=3&ninos=1&bebes=0");
    expect(m.childrenOffered).toBe(true);
    expect(m.infantsOffered).toBe(true);
    const raro = tangolSteps({ ...base, query: { fecha: "2026-12-02", opcion: "A", adultos: "99", ninos: "-1", bebes: "x" } });
    expect(raro.people).toEqual({ adults: 1, children: 0, infants: 0 });
  });

  it("REQ-11333: por omisión 1 adulto; un prellenado sin valor (undefined) no pisa la omisión ni mete «undefined» en la URL; el válido sí", () => {
    const sin = tangolSteps({ ...base, query: { fecha: "2026-12-02", opcion: "A" }, prefill: { adults: undefined, children: undefined } });
    expect(sin.people).toEqual({ adults: 1, children: 0, infants: 0 });
    expect(sin.quote?.ok).toBe(true);
    expect(sin.quote?.total).toBe(100);
    expect(sin.nextHref).toBe("/reservar/tour-ejemplo?paso=details&fecha=2026-12-02&opcion=A&adultos=1&ninos=0&bebes=0");
    expect(sin.dateHrefBase).not.toContain("undefined");
    const con = tangolSteps({ ...base, query: { fecha: "2026-12-02", opcion: "A" }, prefill: { adults: 3, children: 1 } });
    expect(con.people).toEqual({ adults: 3, children: 1, infants: 0 });
  });

  it("REQ-11334: la fecha con un solo horario avanza sola a personas con ese horario; con dos horarios o con opción ya elegida, no", () => {
    const martes = tangolSteps({ ...base, query: { fecha: "2026-12-01" } }); // martes: solo opera B
    expect(martes.options.map((o) => o.code)).toEqual(["B"]);
    expect(martes.autoAdvanceHref).toBe("/reservar/tour-ejemplo?paso=people&fecha=2026-12-01&opcion=B&adultos=1&ninos=0&bebes=0");
    expect(tangolSteps({ ...base, query: { fecha: "2026-12-02" } }).autoAdvanceHref).toBeNull(); // A y B
    expect(tangolSteps({ ...base, query: { fecha: "2026-12-01", opcion: "B" } }).autoAdvanceHref).toBeNull();
    expect(tangolSteps({ ...base, query: {} }).autoAdvanceHref).toBeNull();
  });

  it("REQ-10959: sin cotización válida no hay enlace al siguiente paso; la opción B no ofrece niños ni bebés", () => {
    const m = tangolSteps({ ...base, query: { fecha: "2026-12-02", opcion: "B", adultos: "2", ninos: "1" } });
    expect(m.quote?.ok).toBe(false);
    expect(m.nextHref).toBeNull();
    expect(m.childrenOffered).toBe(false);
    expect(m.infantsOffered).toBe(false);
  });

  it("REQ-10959: la cadena de consulta va en orden fijo y sin lo que no aplica", () => {
    expect(tangolQuery({ paso: "date-time", date: null, option: null, people: null })).toBe("paso=date-time");
    expect(tangolQuery({ paso: "date-time", date: "2026-12-02", option: null, people: { adults: 2, children: 0, infants: 0 } })).toBe("paso=date-time&fecha=2026-12-02&adultos=2&ninos=0&bebes=0");
  });
});

describe("REQ-11323: la moneda de la tarifa se normaliza en la ruta en vivo (Tangol manda «1» por USD en 23 tours)", () => {
  const conUno: TangolRates = { ...rates, currency: "1", rates: rates.rates.map((r) => ({ ...r, currency: "1" })) };

  it("REQ-11323: opciones del día, cotización y calendario dicen USD aunque la tarifa traiga «1»", () => {
    expect(tangolDateOptions(conUno, "2026-12-02", { now })[0].currency).toBe("USD");
    const q = tangolPeopleQuote(conUno, { date: "2026-12-02", option: "A", adults: 2, children: 0, infants: 0 });
    expect(q.currency).toBe("USD");
    expect(tangolPeopleQuote(conUno, { date: "2026-12-02", option: "A", adults: 0, children: 0, infants: 0 }).currency).toBe("USD");
    expect(tangolCalendar(conUno, { today, now, months: 3 })?.currency).toBe("USD");
  });

  it("REQ-11323: sin moneda en la tarifa manda la del tour, también normalizada; un código desconocido no se adivina (null)", () => {
    const sinEnTarifa: TangolRates = { ...rates, currency: "1", rates: rates.rates.map((r) => ({ ...r, currency: null })) };
    expect(tangolDateOptions(sinEnTarifa, "2026-12-02", { now })[0].currency).toBe("USD");
    const raro: TangolRates = { ...rates, currency: "7", rates: rates.rates.map((r) => ({ ...r, currency: "7" })) };
    expect(tangolDateOptions(raro, "2026-12-02", { now })[0].currency).toBeNull();
    expect(tangolPeopleQuote(raro, { date: "2026-12-02", option: "A", adults: 2, children: 0, infants: 0 }).currency).toBeNull();
  });

  it("REQ-11323: una tarifa en ARS o BRL sigue tal cual (ISO de 3 letras): es el cobro el que la rechaza con razón", () => {
    const ars: TangolRates = { ...rates, currency: "ARS", rates: rates.rates.map((r) => ({ ...r, currency: "ars" })) };
    expect(tangolDateOptions(ars, "2026-12-02", { now })[0].currency).toBe("ARS");
  });
});

describe("REQ-11324: los pasos de /reservar muestran pesos finales (REQ-11211, opción A)", () => {
  const fx = { USD: 18.5, EUR: 21, date: "2026-12-11" };

  it("REQ-11324: cada opción del día trae su precio por adulto en pesos finales y la cotización su vista en pesos; el total que viaja al cobro sigue en USD", () => {
    const m = tangolSteps({ ...base, fx, query: { fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "1", bebes: "0" } });
    expect(m.options.map((o) => [o.code, o.adult, o.priceText])).toEqual([["A", 100, "MXN $1,906"] /* REQ-12350: tarifa de 3 personas, la que se cobra */, ["B", 120, "MXN $2,287"]]);
    expect(m.quote?.total).toBe(250);
    expect(m.quote?.currency).toBe("USD");
    expect(m.quoteView?.final).toBe(true);
    expect(m.quoteView?.total).toBe("MXN $4,764");
    expect(m.quoteView?.lines.map((l) => l.text)).toEqual(["MXN $3,811", "MXN $953"]);
    const dias = new Map(m.calendar!.months.flatMap((mes) => mes.cells).filter((c): c is NonNullable<typeof c> => c !== null).map((c) => [c.date, c.price]));
    expect(dias.get("2026-12-02")).toBe("MXN $1,906"); // REQ-12350
    expect(dias.get("2026-12-01")).toBe("MXN $2,287");
  });

  it("REQ-11324: sin tipo de cambio (Banxico caído) todo cae a USD como hoy y la vista lo dice", () => {
    const m = tangolSteps({ ...base, fx: null, query: { fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "0", bebes: "0" } });
    expect(m.options[0].priceText).toBe("USD 100"); // REQ-12350: 2 × 100 = el total de abajo
    expect(m.quoteView?.final).toBe(false);
    expect(m.quoteView?.total).toBe("USD 200");
    expect(m.calendar!.currency).toBe("USD");
  });

  it("REQ-11324: la tarifa con «1» (REQ-11323) también sale en pesos finales", () => {
    const conUno: TangolRates = { ...rates, currency: "1", rates: rates.rates.map((r) => ({ ...r, currency: "1" })) };
    const m = tangolSteps({ ...base, rates: conUno, fx, query: { fecha: "2026-12-02", opcion: "B", adultos: "1", ninos: "0", bebes: "0" } });
    expect(m.quoteView?.total).toBe("MXN $2,287");
  });

  it("REQ-11835: un tour no reembolsable lleva su política escrita a los pasos de compra; con plazo, no hace falta", () => {
    expect(tangolSteps({ ...base, query: {}, cancelHours: null, cancelText: "Sin reembolso." }).cancelText).toBe("Sin reembolso.");
    expect(tangolSteps({ ...base, query: {} }).cancelText).toBeNull();
  });
});

describe("REQ-11775: la edad permitida del proveedor manda sobre la tarifa de niño", () => {
  const query = { fecha: "2026-12-02", opcion: "A", adultos: "1", ninos: "1", bebes: "0" };
  it("REQ-11775: con 18 a 50 años no se ofrecen niños ni bebés aunque haya tarifa, y no se avanza con uno en el enlace", () => {
    const t = tangolSteps({ ...base, ages: null, allowedAge: { min: 18, max: 50 }, query });
    expect(t).toMatchObject({ childrenOffered: false, infantsOffered: false, nextHref: null, allowedAge: { min: 18, max: 50 } });
    expect(t.quote).toMatchObject({ ok: false, reason: "no-children" });
    expect(t.adultsOnlyHref).toBe("/reservar/tour-ejemplo?paso=people&fecha=2026-12-02&opcion=A&adultos=1&ninos=0&bebes=0");
  });
  it("REQ-11775: desde 8 años con tarifa de 8 a 11: niños sí, bebés no; sin edad permitida, igual que antes", () => {
    const t = tangolSteps({ ...base, ages: { childFrom: 8, childTo: 11 }, allowedAge: { min: 8, max: null }, query });
    expect(t).toMatchObject({ childrenOffered: true, infantsOffered: false, adultsOnlyHref: null });
    expect(t.nextHref).not.toBeNull();
    expect(tangolSteps({ ...base, query })).toMatchObject({ childrenOffered: true, infantsOffered: true, allowedAge: null });
  });
});

describe("REQ-12350: el calendario y los horarios cobran lo mismo que el paso de personas", () => {
  const precio = (q: Record<string, string>) => {
    const s = tangolSteps({ ...base, query: { fecha: "2026-12-02", opcion: "A", ...q } });
    const dia = tangolCalendar(rates, { today, now, months: 3, pax: Number(q.adultos ?? 1) })!.months.flatMap((m) => m.days).find((d) => d.date === "2026-12-02")!;
    return { nota: s.calendar!.copy.note, opcion: s.options.find((o) => o.code === "A")!.adult, dia: dia.from, unidad: s.quote!.lines[0].unit };
  };
  it("REQ-12350: con 1 adulto se ve la tarifa de 1 y con 4 la de 4, igual que el total", () => {
    expect(precio({})).toEqual({ nota: "Elige una fecha. Precio por adulto si viaja 1 persona; cambia según cuántas vayan.", opcion: 100, dia: 100, unidad: 100 });
    expect(precio({ adultos: "4" })).toMatchObject({ opcion: 90, dia: 90, unidad: 90 });
  });
  it("REQ-12350: sin tarifa para ese número de personas queda la más baja del día, y sin rangos la nota es la de siempre", () => {
    expect(tangolDateOptions({ ...rates, rates: rates.rates.slice(1) }, "2026-12-02", { now, pax: 1 }).find((o) => o.code === "A")!.adult).toBe(90);
    expect(tangolSteps({ ...base, rates: { ...rates, rates: rates.rates.slice(1) }, query: {} }).calendar!.copy.note).toMatch(/^Elige una fecha\. Precio por adulto de cada fecha/);
  });
});
