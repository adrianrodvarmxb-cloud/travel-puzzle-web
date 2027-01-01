// @vitest-environment happy-dom
// REQ-11728: «Agregar a mi viaje» parte del boleto, la fecha y las personas elegidas en la ficha. npx vitest run src/cart/eleccion-ficha.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SessionProvider } from "next-auth/react";
import { AddToTripForm } from "@/components/ficha/panel/AddToTripForm";
import { TripRequestForm } from "@/components/trips/TripRequestForm";
import { leerEleccion } from "@/trips/eleccion";
import { addFormFromFicha } from "./lib/add-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const boletos = [{ id: "d24", name: "Discover 24 h" }, { id: "x48", name: "Explore 48 h" }];
const options = boletos.map((b) => ({ ...b, tiers: [] })) as never;
let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; vi.unstubAllGlobals(); });

const escribir = (el: HTMLInputElement | HTMLSelectElement, v: string) => act(() => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, v);
  el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
});

function ficha() {
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  root = createRoot(el);
  const solicitud = createElement(TripRequestForm, { tripId: "t1", custom: false, currency: "EUR", options, availability: { slots: [], closedDates: [], weekdays: [], seasons: [], validFrom: null, validTo: null } as never, minNoticeHours: 0, hotelPickup: false, lang: "es", returnPath: "/v" });
  const agregar = createElement(AddToTripForm, { view: { ref: "bbt-fr-p01-001", label: "Agregar a mi viaje", quote: false, note: null } as never, locator: { source: "viaje", slug: "paris-bus", lang: "es" } as never, viaje: { options: boletos, currency: "EUR", lang: "es" } });
  act(() => root!.render(createElement(SessionProvider, { session: null, children: createElement("div", null, solicitud, agregar) })));
  return el;
}

describe("REQ-11728: lo elegido en la ficha llega a «Agregar a mi viaje»", () => {
  it("REQ-11728: con Explore 48 h, 12 de abril, 3 adultos y 1 menor, el formulario abre así y así se envía", async () => {
    const enviado = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({}), { status: 200 }));
    const el = ficha();
    vi.stubGlobal("fetch", enviado);
    const s = el.querySelector("#solicitar")!;
    escribir(s.querySelector("select")!, "x48");
    escribir(s.querySelector<HTMLInputElement>('input[type=date]')!, "2027-04-12");
    const [adultos, ninos] = [...s.querySelectorAll<HTMLInputElement>("input[type=number]")];
    escribir(adultos, "3");
    escribir(ninos, "1");
    act(() => el.querySelector<HTMLButtonElement>("[data-ref]")!.click());
    const a = el.querySelector("[data-agregar] form")!;
    // REQ-12363: ya no se vuelven a pedir; solo falta la casilla del tutor.
    expect(a.querySelectorAll("input[type=date], input[type=number], select")).toHaveLength(0);
    act(() => a.querySelector<HTMLInputElement>("[data-confirma-tutor] input")!.click());
    await act(async () => { a.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); await vi.waitFor(() => expect(enviado).toHaveBeenCalled(), 20_000); }); // máquina lenta: importa zod al enviar
    expect(JSON.parse(String(enviado.mock.calls[0][1].body))).toMatchObject({ date: "2027-04-12", adults: 3, children: 1, optionId: "x48" });
  }, 30_000);

  it("REQ-12363: sin menores, con la fecha ya elegida, un solo toque agrega lo del formulario de la ficha", async () => {
    const enviado = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({}), { status: 200 }));
    const el = ficha();
    vi.stubGlobal("fetch", enviado);
    const boton = () => el.querySelector<HTMLButtonElement>("[data-ref]")!;
    act(() => boton().click()); // sin fecha: no abre otro formulario, lleva al campo de arriba
    expect(el.querySelector("[data-agregar] form")).toBeNull();
    expect(document.activeElement).toBe(el.querySelector("#solicitar input[type=date]"));
    escribir(el.querySelector<HTMLInputElement>("#solicitar input[type=date]")!, "2027-04-12");
    await act(async () => { boton().click(); await vi.waitFor(() => expect(enviado).toHaveBeenCalled(), 20_000); });
    expect(el.querySelector("[data-agregar] form")).toBeNull();
    expect(JSON.parse(String(enviado.mock.calls[0][1].body))).toMatchObject({ date: "2027-04-12", adults: 2, children: 0, optionId: "d24" });
  }, 30_000);

  it("REQ-11728: al salir de la ficha se olvida; un boleto que ya no se ofrece no pisa el actual", () => {
    ficha();
    expect(leerEleccion()).toMatchObject({ optionId: "d24", adults: 2 });
    act(() => root!.unmount());
    root = null;
    expect(leerEleccion()).toBeNull();
    expect(addFormFromFicha({ date: "", optionId: "viejo", adults: 2, children: 0, addonIds: [] }, ["d24"])).toEqual({ date: "", adults: "2", children: "0", optionId: null, addonIds: [] });
  });
});
