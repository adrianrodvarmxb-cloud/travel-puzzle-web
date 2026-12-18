import { describe, it, expect } from "vitest";
import { FREETOUR_HOSTS, resolveFreetourConfig } from "./hosts";

describe("resolveFreetourConfig", () => {
  const creds = { FREETOUR_EMAIL: "e@x.com", FREETOUR_PASSWORD: "p" };

  it("usa stage por defecto", () => {
    expect(resolveFreetourConfig(creds).baseUrl).toBe(FREETOUR_HOSTS.stage);
  });

  it("usa producción solo si FREETOUR_ENV=production", () => {
    const cfg = resolveFreetourConfig({ ...creds, FREETOUR_ENV: "production" });
    expect(cfg.environment).toBe("production");
    expect(cfg.baseUrl).toBe(FREETOUR_HOSTS.production);
  });

  it("cualquier otro valor cae en stage", () => {
    expect(resolveFreetourConfig({ ...creds, FREETOUR_ENV: "prod" }).environment).toBe("stage");
  });

  it("exige credenciales", () => {
    expect(() => resolveFreetourConfig({})).toThrow(/FREETOUR_EMAIL/);
    expect(() => resolveFreetourConfig({ FREETOUR_EMAIL: "e" })).toThrow(/FREETOUR_PASSWORD/);
  });
});

// REQ-113: interruptor de versión de la API (2.0 por defecto; regreso inmediato quitando la variable)
describe("REQ-113 FREETOUR_API_VERSION", () => {
  const creds = { FREETOUR_EMAIL: "e@x.com", FREETOUR_PASSWORD: "p", FREETOUR_ENV: "production" };
  it("REQ-113: sin variable sigue en v.2.0 (nada cambia)", () => {
    expect(resolveFreetourConfig(creds).baseUrl).toBe("https://secure.freetour.com/partnersAPI/v.2.0");
    expect(resolveFreetourConfig(creds).apiVersion).toBe("2.0");
  });
  it("REQ-113: 2.2 cambia la ruta en producción y en stage", () => {
    expect(resolveFreetourConfig({ ...creds, FREETOUR_API_VERSION: "2.2" }).baseUrl).toBe("https://secure.freetour.com/partnersAPI/v.2.2");
    expect(resolveFreetourConfig({ FREETOUR_EMAIL: "e", FREETOUR_PASSWORD: "p", FREETOUR_API_VERSION: "2.2" }).baseUrl).toBe("https://stage.freetour.dev/partnersAPI/v.2.2");
  });
  it("REQ-113: un valor desconocido no rompe: se queda en 2.0", () => {
    expect(resolveFreetourConfig({ ...creds, FREETOUR_API_VERSION: "9.9" }).apiVersion).toBe("2.0");
    expect(resolveFreetourConfig({ ...creds, FREETOUR_API_VERSION: " 2.2 " }).apiVersion).toBe("2.2");
  });
});

describe("REQ-11532: FREETOUR simulado en el staging de la prueba de carga", () => {
  const base = { FREETOUR_EMAIL: "a@b.c", FREETOUR_PASSWORD: "x" };
  it("REQ-11532: FREETOUR_API_BASE local reemplaza el host (con la versión de la API)", () => {
    expect(resolveFreetourConfig({ ...base, FREETOUR_API_BASE: "http://127.0.0.1:3901/partnersAPI/v.2.0" }).baseUrl).toBe("http://127.0.0.1:3901/partnersAPI/v.2.0");
  });
  it("REQ-11532: una base que no es local se ignora (las credenciales nunca salen a otro host)", () => {
    expect(resolveFreetourConfig({ ...base, FREETOUR_API_BASE: "https://evil.example/partnersAPI/v.2.0" }).baseUrl).toBe(FREETOUR_HOSTS.stage);
    expect(resolveFreetourConfig({ ...base, FREETOUR_ENV: "production", FREETOUR_API_BASE: "http://evil.example" }).baseUrl).toBe(FREETOUR_HOSTS.production);
  });
});
