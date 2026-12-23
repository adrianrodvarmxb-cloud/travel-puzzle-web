import { describe, expect, it } from "vitest";
import { cargarMeta, medirPagina, type VentanaMeta } from "../meta-cliente";
import { META_CONSENTIMIENTO_DESDE, META_DATASET_ID, cuerpoCapi, debeMedirMeta, eventoMetaSchema, rutaMedible } from "./meta";

const base = { host: "travelpuzzle.com.mx", raw: "aceptadas:2027-01-15", desde: "2027-01-10" };
const evento = { nombre: "Contact" as const, id: "0f8fad5b-d9cb-469f-a165-70867728950e", url: "https://travelpuzzle.com.mx/tours", consentimiento: "aceptadas:2027-01-15" };

describe("Píxel de Meta y API de conversiones", () => {
  it("REQ-11952: apagado mientras la política de cookies no nombre a Meta", () => {
    expect(META_CONSENTIMIENTO_DESDE).toBeNull();
    expect(debeMedirMeta({ ...base, desde: null })).toBe(false);
  });

  it("REQ-11952: solo producción y solo con un «Aceptar» posterior al texto nuevo", () => {
    expect(debeMedirMeta(base)).toBe(true);
    expect(debeMedirMeta({ ...base, host: "pr-1.workers.dev" })).toBe(false);
    expect(debeMedirMeta({ ...base, raw: "aceptadas:2026-12-20" })).toBe(false);
    expect(debeMedirMeta({ ...base, raw: "necesarias:2027-01-15" })).toBe(false);
    expect(debeMedirMeta({ ...base, raw: null })).toBe(false);
  });

  it("REQ-11952: nunca mide páginas con datos del cliente, en ningún idioma", () => {
    for (const p of ["/reserva/abc123", "/en/reserva/abc123", "/mi-cuenta", "/admin/solicitudes", "/baja", "/login", "/signup"]) expect(rutaMedible(p)).toBe(false);
    for (const p of ["/", "/en/tours", "/destinos/pe", "/reservar/x"]) expect(rutaMedible(p)).toBe(true);
  });

  it("REQ-11952: el servidor solo acepta eventos conocidos de nuestro dominio", () => {
    expect(eventoMetaSchema.safeParse(evento).success).toBe(true);
    expect(eventoMetaSchema.safeParse({ ...evento, nombre: "Purchase" }).success).toBe(false);
    expect(eventoMetaSchema.safeParse({ ...evento, url: "https://otro.com/x" }).success).toBe(false);
  });

  it("REQ-11952: el cuerpo lleva el mismo nombre e identificador y la URL sin parámetros", () => {
    const [d] = cuerpoCapi({ ...evento, url: "https://travelpuzzle.com.mx/tours?correo=a@b.mx#x" }, { ip: "1.2.3.4", ua: "UA", fbp: "fb.1.2.3" }, 1_800_000_000_999).data;
    expect(d).toEqual({
      event_name: "Contact", event_id: evento.id, event_time: 1_800_000_000, action_source: "website",
      event_source_url: "https://travelpuzzle.com.mx/tours",
      user_data: { client_ip_address: "1.2.3.4", client_user_agent: "UA", fbp: "fb.1.2.3" },
    });
  });

  it("REQ-11952: el píxel y el servidor mandan el mismo identificador; sin historial automático ni autoConfig", () => {
    const enviados: { nombre: string; id: string }[] = [];
    const scripts: { src: string }[] = [];
    const doc = { createElement: () => ({ async: false, src: "" }), head: { appendChild: (s: { src: string }) => scripts.push(s) }, addEventListener: () => {} } as unknown as Document;
    const w = { location: { pathname: "/tours", href: "https://travelpuzzle.com.mx/tours" }, crypto } as unknown as VentanaMeta;
    const enviar = (_: string, cuerpo: string) => { enviados.push(JSON.parse(cuerpo)); };
    cargarMeta(w, doc, () => "aceptadas:2027-01-15", enviar);
    medirPagina(w, () => "aceptadas:2027-01-15", enviar);
    const cola = w.fbq!.queue.map((a) => Array.from(a));
    expect(scripts.map((s) => s.src)).toEqual(["https://connect.facebook.net/en_US/fbevents.js"]);
    expect(w.fbq!.disablePushState).toBe(true);
    expect(cola[0]).toEqual(["set", "autoConfig", false, META_DATASET_ID]);
    expect(cola[1]).toEqual(["init", META_DATASET_ID]);
    expect(cola[2]).toEqual(["track", "PageView", {}, { eventID: enviados[0].id }]);
    expect(enviados[0].nombre).toBe("PageView");
  });
});
