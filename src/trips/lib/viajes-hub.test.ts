import { describe, it, expect } from "vitest";
import { viajesHubLocation } from "./viajes-hub";
import { tripPath } from "./public";

describe("REQ-11034: /viajes y /viajes/{destino} responden 301 a la canónica de /destinos", () => {
  const conHub = new Set(["pe", "mx", "co"]);
  it("REQ-11034: /viajes → /destinos", () => {
    expect(viajesHubLocation(null, conHub)).toBe("/destinos");
  });
  it("REQ-11034: /viajes/{país} → el hub del país en /destinos cuando existe (el destino es el de tripPath)", () => {
    const destino = tripPath({ slug: "x", countries: ["PE"] }).split("/")[2];
    expect(destino).toBe("peru");
    expect(viajesHubLocation(destino, conHub)).toBe("/destinos/pe");
    expect(viajesHubLocation("mexico", conHub)).toBe("/destinos/mx");
    expect(viajesHubLocation("Peru/", conHub)).toBe("/destinos/pe");
  });
  it("REQ-11034: país sin hub, continente, «mundo» o basura → /destinos (nunca a una página que da 404)", () => {
    expect(viajesHubLocation("francia", conHub)).toBe("/destinos");
    expect(viajesHubLocation("latinoamerica", conHub)).toBe("/destinos");
    expect(viajesHubLocation("mundo", conHub)).toBe("/destinos");
    expect(viajesHubLocation("<script>", conHub)).toBe("/destinos");
  });
});
