import { describe, expect, it } from "vitest";
import { firmaValida, firmaViaje, urlViaje } from "./enlace-viaje";

const F = "TPV-20261221-9F3A1C2B";

describe("enlace firmado del viaje autorizado (dictamen 21-12-2026, condición 7)", () => {
  it("REQ-11701: solo abre el viaje de ese folio con su firma", async () => {
    const t = await firmaViaje("s3creto", F);
    expect(await firmaValida("s3creto", F, t)).toBe(true);
    expect(await firmaValida("s3creto", "TPV-20261221-00000000", t)).toBe(false);
    expect(await firmaValida("otro", F, t)).toBe(false);
    expect(await firmaValida("s3creto", F, t.slice(0, -1))).toBe(false);
  });
  it("REQ-11701: sin secreto, sin firma o con un folio raro nunca abre", async () => {
    expect(await firmaValida("", F, "x")).toBe(false);
    for (const [f, t] of [[F, undefined], [undefined, "x"], ["SOL-20261211-ABCD", "x"], [[F], "x"]]) expect(await firmaValida("s3creto", f, t)).toBe(false);
    await expect(firmaViaje("", F)).rejects.toThrow();
  });
  it("REQ-11701: el enlace lleva a «Arma tu viaje»", async () => {
    expect(await urlViaje("https://travelpuzzle.com.mx/", "s", F)).toMatch(/^https:\/\/travelpuzzle\.com\.mx\/arma-tu-viaje\?autorizado=TPV-20261221-9F3A1C2B&t=[0-9a-f]{64}$/);
  });
});
