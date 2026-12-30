import { describe, expect, it } from "vitest";
import { addonChoices, addonsFromNotes, addonsLine, addonsPickOn, addonsTotal, pickedAddons, ADDONS_NOTE_PREFIX } from "./addon-pick";

const extras = [
  { id: "individual", kind: "single-room", name: "Habitación individual", price: 372, perPerson: true, from: true },
  { id: "cena-gala", kind: "date-surcharge", name: "Cena de gala", price: 0, required: true, condition: "Salidas con el 24 o 31 de diciembre" },
  { name: "Vuelo interno", price: 0, quote: true },
  { id: "traslado", name: "Traslado privado", price: 90, perPerson: false },
  { id: "verano", name: "Noche extra de verano", price: 50, season: { from: "2027-06-01", to: "2027-08-31" } },
];

describe("addon-pick (panel de reserva con adicionales)", () => {
  it("REQ-11223: opcionales elegibles, «a consultar» sin precio y obligatorios solo como aviso", () => {
    const { choices, notices } = addonChoices(extras, { date: "2027-03-10" });
    expect(choices.map((c) => c.id)).toEqual(["individual", "x2", "traslado"]);
    expect(choices[0]).toMatchObject({ price: 372, perPerson: true, from: true });
    expect(choices[1]).toMatchObject({ name: "Vuelo interno", price: null });
    expect(choices[2]).toMatchObject({ price: 90, perPerson: false });
    expect(notices).toEqual([{ id: "cena-gala", name: "Cena de gala", condition: "Salidas con el 24 o 31 de diciembre" }]);
  });

  it("REQ-11223: el de temporada solo sale si la fecha cae dentro; sin fecha, sale", () => {
    expect(addonChoices(extras, { date: "2027-07-02" }).choices.some((c) => c.id === "verano")).toBe(true);
    expect(addonChoices(extras, {}).choices.some((c) => c.id === "verano")).toBe(true);
  });

  it("REQ-11223: usa los textos traducidos por índice y tolera basura", () => {
    const { choices } = addonChoices(extras, { texts: [{ name: "Single room" }], date: "2027-03-10" });
    expect(choices[0].name).toBe("Single room");
    expect(addonChoices(null)).toEqual({ choices: [], notices: [] });
    expect(addonChoices([null, 3, { price: 5 }]).choices).toEqual([]);
  });

  it("REQ-11224: solo cuenta ids válidos; por persona × (adultos + niños), por grupo una vez, «a consultar» no suma", () => {
    const { choices } = addonChoices(extras, { date: "2027-03-10" });
    const picked = pickedAddons(choices, ["traslado", "individual", "x2", "inventado", "individual"]);
    expect(picked.map((c) => c.id)).toEqual(["individual", "x2", "traslado"]);
    expect(addonsTotal(picked, { adults: 2, children: 1 })).toBe(372 * 3 + 90);
    expect(addonsTotal([], { adults: 2, children: 0 })).toBe(0);
  });

  it("REQ-11225: línea legible y solo esa línea sale de las notas", () => {
    const { choices } = addonChoices(extras, { date: "2027-03-10" });
    const line = addonsLine(pickedAddons(choices, ["individual", "x2", "traslado"]), (n) => `USD ${n}`);
    expect(line).toBe("Habitación individual (desde USD 372 por persona); Vuelo interno (a consultar); Traslado privado (USD 90 por grupo)");
    expect(addonsFromNotes(`nota interna del equipo\n${ADDONS_NOTE_PREFIX}${line}\notra`)).toBe(line);
    expect(addonsFromNotes("solo notas internas")).toBeNull();
    expect(addonsFromNotes(null)).toBeNull();
  });

  it("REQ-11226: FICHA_ADDONS_ENABLED «true» deja el panel como hoy; «panel-preview» solo en workers.dev y localhost; «panel» en producción", () => {
    expect(addonsPickOn(undefined, "travelpuzzle.com.mx")).toBe(false);
    expect(addonsPickOn("true", "localhost")).toBe(false);
    expect(addonsPickOn("panel-preview", "travelpuzzle.com.mx")).toBe(false);
    expect(addonsPickOn("panel-preview", "pr-1-travel-puzzle-web.x.workers.dev")).toBe(true);
    expect(addonsPickOn(" PANEL ", "travelpuzzle.com.mx")).toBe(true);
  });
});

it("REQ-10917: lo que se paga en destino no se puede elegir como adicional", () => {
  expect(addonChoices([{ kind: "pay-on-site", name: "Impuesto de muelle", price: 8 }]).choices).toEqual([]);
});
