import { describe, expect, it } from "vitest";
import { addDays, mixWindow, mixProblems, planDelDia, MIX_WINDOW_DAYS, MIX_MAX, FREE_TOUR_POSTS_B1 } from "./mix";
import { CALENDARIO, type CalendarItem } from "../content/calendario";

const p = (publishedAt: string, mix: "pago" | "free", clusterId?: string) => ({ publishedAt, mix, draft: false, clusterId, targetTerm: clusterId ?? publishedAt });
const cal: CalendarItem[] = [
  { id: "A", pillar: "europa", mix: "pago", term: "a", catalog: "/tours" },
  { id: "B", pillar: "europa", mix: "pago", term: "b", catalog: "/tours" },
  { id: "F1", pillar: "mexico", mix: "free", term: "f1", catalog: "/tours" },
  { id: "C", pillar: "china", mix: "pago", term: "c", catalog: "/tours" },
];

const dias = (n: number, desde: string, mix: "pago" | "free", id: string) => Array.from({ length: n }, (_, i) => p(addDays(desde, i), mix, `${id}${i}`));

describe("mezcla del blog", () => {
  it("REQ-12100: como máximo 1 free tour en 10 días y nunca un tope para lo de pago", () => {
    expect(MIX_WINDOW_DAYS).toBe(10);
    expect(MIX_MAX.free).toBe(1);
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-11-07", -9)).toBe("2026-10-29");
    const nueve = dias(9, "2026-11-01", "pago", "x");
    expect(mixWindow(nueve, "2026-11-10")).toEqual({ pago: 9, free: 0 });
    expect(mixProblems({ publishedAt: "2026-11-10", mix: "pago" }, nueve)).toEqual([]);
    expect(mixProblems({ publishedAt: "2026-11-10", mix: "free" }, nueve)).toEqual([]);
    const uno = [p("2026-11-03", "free")];
    expect(mixProblems({ publishedAt: "2026-11-12", mix: "free" }, uno)[0]).toMatch(/1 entradas de free/);
    expect(mixProblems({ publishedAt: "2026-11-13", mix: "free" }, uno)).toEqual([]);
  });

  it("REQ-962: una entrada por día; los borradores y los que no declaran mezcla no cuentan", () => {
    expect(mixProblems({ publishedAt: "2026-11-07", mix: "pago" }, [p("2026-11-07", "free")])).toEqual(["ya hay una entrada publicada el 2026-11-07"]);
    expect(mixWindow([{ ...p("2026-11-07", "pago"), draft: true }, { publishedAt: "2026-11-06", draft: false }], "2026-11-07")).toEqual({ pago: 0, free: 0 });
  });

  it("REQ-10725 (REQ-983): si B1 se apagara, el plan salta los free tours y sigue publicando de pago", () => {
    expect(planDelDia({ posts: [], calendar: cal, today: "2026-11-07", b1: false })).toMatchObject({ kind: "pago", item: { id: "A" } });
    const used = [p("2026-11-06", "pago", "A"), p("2026-11-05", "pago", "B")];
    expect(planDelDia({ posts: used, calendar: cal, today: "2026-11-07", b1: false })).toMatchObject({ kind: "pago", item: { id: "C" } });
    expect(planDelDia({ posts: dias(9, "2026-10-29", "pago", "x"), calendar: cal, today: "2026-11-07", b1: false }).kind).toBe("pago");
    expect(planDelDia({ posts: [p("2026-11-07", "pago", "A")], calendar: cal, today: "2026-11-07", b1: false }).kind).toBe("ninguno");
  });

  it("REQ-12100: con B1 encendido sigue el calendario; el día 1 toca free y los 9 siguientes son de pago, sin días vacíos", () => {
    expect(FREE_TOUR_POSTS_B1).toBe(true);
    const used = [p("2026-11-06", "pago", "A"), p("2026-11-05", "pago", "B")];
    expect(planDelDia({ posts: used, calendar: cal, today: "2026-11-07", b1: true })).toMatchObject({ kind: "free", item: { id: "F1" } });
    // El calendario real, 30 días seguidos desde lo ya publicado.
    const posts = dias(10, "2026-12-13", "pago", "x");
    const serie: string[] = [];
    for (let i = 0; i < 30; i++) {
      const today = addDays("2026-12-23", i);
      const r = planDelDia({ posts, calendar: CALENDARIO, today, b1: true });
      serie.push(r.kind);
      posts.push(p(today, r.kind as "pago" | "free", r.item!.id));
    }
    expect(serie).not.toContain("ninguno");
    expect(serie.filter((k) => k === "free")).toHaveLength(3);
  });
});
