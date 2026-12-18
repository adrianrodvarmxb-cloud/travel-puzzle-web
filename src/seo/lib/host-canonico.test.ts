import { describe, expect, it } from "vitest";
import { wwwToApex } from "./host-canonico";

describe("REQ-11526: www responde con 301 al dominio sin www", () => {
  it("REQ-11526: GET y HEAD en www van al mismo camino y consulta sin www", () => {
    expect(wwwToApex(new URL("https://www.travelpuzzle.com.mx/destinos/fr/paris?x=1"), "GET")).toBe("https://travelpuzzle.com.mx/destinos/fr/paris?x=1");
    expect(wwwToApex(new URL("https://www.travelpuzzle.com.mx/"), "HEAD")).toBe("https://travelpuzzle.com.mx/");
  });
  it("REQ-11526: el dominio sin www, los previews y los POST no se tocan", () => {
    expect(wwwToApex(new URL("https://travelpuzzle.com.mx/tours"), "GET")).toBeNull();
    expect(wwwToApex(new URL("https://pr-1-travel-puzzle-web.adrianrodvarmxb.workers.dev/"), "GET")).toBeNull();
    expect(wwwToApex(new URL("https://www.travelpuzzle.com.mx/mi-cuenta/entrar"), "POST")).toBeNull();
  });
});
