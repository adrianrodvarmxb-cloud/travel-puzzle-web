import { describe, it, expect } from "vitest";
import { rawUrlEncode, signTourcms, stringToSign, tourcmsHeaders } from "./signature";

describe("firma de TourCMS", () => {
  it("REQ-11174: reproduce el ejemplo publicado por TourCMS (canal 3930, clave PASSWORD)", async () => {
    const toSign = stringToSign(3930, 0, "GET", 1796933298, "/c/tour/datesprices/dep/manage/search.xml?id=1");
    expect(toSign).toBe("3930/0/GET/1796933298/c/tour/datesprices/dep/manage/search.xml?id=1");
    expect(await signTourcms("PASSWORD", toSign)).toBe("kC7gTkP6s8pawRQtudGKfv6scpayyCpPZjqxU8AwAWE%3D");
  });

  it("REQ-11174: codifica como rawurlencode de PHP", () => {
    expect(rawUrlEncode("a+b/c=!'()*")).toBe("a%2Bb%2Fc%3D%21%27%28%29%2A");
  });

  it("REQ-11174: arma las cabeceras con canal, agente y hora", async () => {
    const h = await tourcmsHeaders({ apiKey: "k", channelId: 3930, agentId: 126, verb: "GET", path: "/c/tours/list.xml", outboundTime: 100 });
    expect(h["x-tourcms-date"]).toBe("100");
    expect(h.Authorization).toMatch(/^TourCMS 3930:126:[A-Za-z0-9%]+$/);
  });
});
