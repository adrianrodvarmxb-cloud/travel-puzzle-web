import { describe, it, expect } from "vitest";
import { mobileBooking } from "./mobile-booking";
import type { PanelPlan } from "./panel-plan";

const plan = (control: PanelPlan["control"]): PanelPlan => ({ control, chargedBy: "none", chargeCurrency: null, paymentNote: "none", fellBackToAdvisor: false, leadHours: null });

describe("REQ-11159: reserva de FREETOUR en celular con la ficha única", () => {
  it("REQ-11159: con el calendario de FREETOUR registrado, la barra de celular lleva al calendario y el panel se pinta en celular", () => {
    expect(mobileBooking(plan("calendar"), { calendar: true })).toEqual({ barMode: "calendar", panelOnMobile: true });
  });
  it("REQ-11159: sin el control registrado (cae al asesor), la barra sigue con el asesor como hoy", () => {
    expect(mobileBooking(plan("calendar"), {})).toEqual({ barMode: "advisor", panelOnMobile: false });
  });
  it("REQ-11159: Tangol y el resto (asesor, formulario, compra) conservan la barra del asesor (REQ-10573)", () => {
    for (const c of ["advisor", "request-form", "purchase-box"] as const) {
      expect(mobileBooking(plan(c), { calendar: true })).toEqual({ barMode: "advisor", panelOnMobile: false });
    }
  });

  it("REQ-11327: con el botón «Reservar» de Tangol registrado, el panel se pinta en celular y la barra salta a él", () => {
    expect(mobileBooking(plan("request-form"), { "request-form": true })).toEqual({ barMode: "calendar", panelOnMobile: true });
    expect(mobileBooking(plan("request-form"), {})).toEqual({ barMode: "advisor", panelOnMobile: false });
  });
});
