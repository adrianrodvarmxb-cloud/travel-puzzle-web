import { describe, expect, it } from "vitest";
import { keyFactsRows } from "./key-facts";
import { fichaEjemplo } from "./fixtures";

describe("datos clave de la ficha única", () => {
  it("REQ-10815: duración, horarios, idioma, dificultad y edades en el idioma; sin casillas vacías", () => {
    const rows = keyFactsRows(fichaEjemplo().facts, "es");
    expect(rows.map((r) => r.id)).toEqual(["duracion", "horarios", "idiomas", "dificultad", "edades"]);
    expect(rows.find((r) => r.id === "duracion")?.value).toBe("8 h");
    expect(rows.find((r) => r.id === "idiomas")?.value).toBe("Español, Inglés");
    expect(rows.find((r) => r.id === "dificultad")?.value).toBe("1 de 5");
    expect(rows.find((r) => r.id === "edades")?.value).toBe("3 a 9 años");
    expect(rows.every((r) => r.label && r.value && !/N\/D/.test(r.value))).toBe(true);
  });

  it("REQ-12344: sin plazo gratis pero con tramos, el renglón «Cancelación» dice su resumen en lugar de desaparecer", () => {
    const f = fichaEjemplo().facts;
    const cancela = (extra: Parameters<typeof keyFactsRows>[2]) => keyFactsRows(f, "es", extra).find((r) => r.id === "cancelacion")?.value;
    expect(cancela({ cancellationHours: null, cancellationTiers: "Reembolso parcial según anticipación" })).toBe("Reembolso parcial según anticipación");
    expect(cancela({ cancellationHours: 24, cancellationTiers: null })).toBe("Gratis hasta 24 h antes");
    expect(cancela({})).toBeUndefined();
  });

  it("REQ-10815: en inglés, con temporada; sin datos, sin filas", () => {
    const rows = keyFactsRows({ durationMinutes: 150, schedule: null, languages: [], season: "Oct–Apr", difficulty: 3, ages: null }, "en");
    expect(rows).toEqual([
      { id: "duracion", label: "Duration", value: "2 h 30 min" },
      { id: "temporada", label: "Season", value: "Oct–Apr" },
      { id: "dificultad", label: "Physical effort", value: "3 of 5" }, // REQ-11065 (pedido de ficha M1): «esfuerzo»
    ]);
    expect(keyFactsRows({ durationMinutes: null, schedule: " ", languages: [], season: null, difficulty: null, ages: null }, "de")).toEqual([]);
  });

  it("REQ-10870: si el proveedor da la duración en sus palabras (`durationText`, p. ej. «24–48 h» de Big Bus), la fila la usa tal cual; vacía, se calcula de los minutos", () => {
    expect(keyFactsRows({ durationMinutes: null, durationText: "24–48 h", schedule: null, languages: [], season: null, difficulty: null, ages: null }, "es")).toEqual([{ id: "duracion", label: "Duración", value: "24–48 h" }]);
    expect(keyFactsRows({ durationMinutes: 1440, durationText: " ", schedule: null, languages: [], season: null, difficulty: null, ages: null }, "es")[0]?.value).toBe("1 día");
  });
});

describe("REQ-10898: hora de salida y mínimo de personas en los datos clave", () => {
  it("REQ-10898: con dato salen las casillas «Hora de salida» y «Mínimo de personas»; sin dato, ninguna casilla vacía", () => {
    const f = { ...fichaEjemplo().facts, schedule: "08:45", minPax: 4 };
    const rows = keyFactsRows(f, "es");
    expect(rows.map((r) => r.id)).toEqual(["duracion", "horarios", "idiomas", "minimo", "dificultad", "edades"]);
    expect(rows.find((r) => r.id === "horarios")).toEqual({ id: "horarios", label: "Hora de salida", value: "08:45" });
    expect(rows.find((r) => r.id === "minimo")).toEqual({ id: "minimo", label: "Mínimo de personas", value: "4 personas" });
    expect(keyFactsRows({ ...f, minPax: 1 }, "en").find((r) => r.id === "minimo")).toEqual({ id: "minimo", label: "Minimum group", value: "1 person" });
    expect(keyFactsRows({ ...f, schedule: null, minPax: null }, "es").map((r) => r.id)).toEqual(["duracion", "idiomas", "dificultad", "edades"]);
    expect(keyFactsRows({ ...f, minPax: 0 }, "es").some((r) => r.id === "minimo")).toBe(false);
  });
});

describe("REQ-11065 (pedido de ficha M1 y C2): datos clave en una fila con íconos, con cancelación y la edad de niño agrupada", () => {
  it("REQ-11065: con horas de cancelación, la fila «Cancelación» va después del idioma con la etiqueta corta; sin dato, no sale", () => {
    const f = fichaEjemplo();
    const rows = keyFactsRows(f.facts, "es", { cancellationHours: 24 });
    expect(rows.map((r) => r.id)).toEqual(["duracion", "horarios", "idiomas", "cancelacion", "dificultad", "edades"]);
    expect(rows.find((r) => r.id === "cancelacion")).toEqual({ id: "cancelacion", label: "Cancelación", value: "Gratis hasta 24 h antes" });
    expect(keyFactsRows(f.facts, "en", { cancellationHours: 96 }).find((r) => r.id === "cancelacion")?.value).toBe("Free up to 4 days before");
    expect(keyFactsRows(f.facts, "es", { cancellationHours: null }).some((r) => r.id === "cancelacion")).toBe(false);
    expect(keyFactsRows(f.facts, "es").some((r) => r.id === "cancelacion")).toBe(false);
  });

  it("REQ-11065: la dificultad se llama «Esfuerzo físico» (M1)", () => {
    expect(keyFactsRows(fichaEjemplo().facts, "es").find((r) => r.id === "dificultad")?.label).toBe("Esfuerzo físico");
    expect(keyFactsRows(fichaEjemplo().facts, "en").find((r) => r.id === "dificultad")?.label).toBe("Physical effort");
  });
});

describe("REQ-10935: máximo y tipo de grupo, solo con dato", () => {
  const vacio = { durationMinutes: null, schedule: null, languages: [], season: null, difficulty: null, ages: null };

  it("REQ-10935: máximo de personas y grupo privado salen en el idioma", () => {
    expect(keyFactsRows({ ...vacio, maxPax: 15, group: "private" }, "es")).toEqual([
      { id: "maximo", label: "Máximo de personas", value: "15 personas" },
      { id: "grupo", label: "Tipo de grupo", value: "Privado" },
    ]);
    expect(keyFactsRows({ ...vacio, group: "mixed" }, "en")).toEqual([{ id: "grupo", label: "Group type", value: "Private or shared" }]);
    for (const l of ["pt", "fr", "de", "it"] as const) expect(keyFactsRows({ ...vacio, maxPax: 8, group: "private" }, l)).toHaveLength(2);
  });

  it("REQ-10935: sin dato, sin casilla", () => {
    expect(keyFactsRows({ ...vacio, maxPax: null, group: null }, "es")).toEqual([]);
  });
});
