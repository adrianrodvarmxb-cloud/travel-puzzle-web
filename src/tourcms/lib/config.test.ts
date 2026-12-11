import { describe, it, expect } from "vitest";
import { tourcmsConfig, TOURCMS_BASE_URL } from "./config";

const full = { EXTIME_TOURCMS_ENABLED: "true", TOURCMS_AGENT_ID: "126", TOURCMS_API_KEY: "secreto", EXTIME_TOURCMS_CHANNEL_ID: "3930" };

describe("tourcmsConfig", () => {
  it("REQ-11174: apagada por omisión (sin bandera o con otro valor no hay config)", () => {
    expect(tourcmsConfig({ ...full, EXTIME_TOURCMS_ENABLED: undefined })).toBeNull();
    expect(tourcmsConfig({ ...full, EXTIME_TOURCMS_ENABLED: "false" })).toBeNull();
    expect(tourcmsConfig({ ...full, EXTIME_TOURCMS_ENABLED: "TRUE" })).toBeNull();
  });

  it("REQ-11174: con la bandera pero sin clave, agente o canal válidos tampoco", () => {
    expect(tourcmsConfig({ ...full, TOURCMS_API_KEY: "" })).toBeNull();
    expect(tourcmsConfig({ ...full, TOURCMS_AGENT_ID: "abc" })).toBeNull();
    expect(tourcmsConfig({ ...full, EXTIME_TOURCMS_CHANNEL_ID: "0" })).toBeNull();
  });

  it("REQ-11174: encendida y completa da la config con el host oficial", () => {
    expect(tourcmsConfig(full)).toEqual({ baseUrl: TOURCMS_BASE_URL, agentId: 126, apiKey: "secreto", channelId: 3930 });
  });
});
