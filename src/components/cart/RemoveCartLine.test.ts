// npx vitest run src/components/cart/RemoveCartLine.test.ts
// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RemoveCartLine } from "./RemoveCartLine";

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.innerHTML = ""; });

async function quitar(respuesta: () => Promise<Response>) {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal("fetch", vi.fn(respuesta));
  const recarga = vi.spyOn(window.location, "reload").mockImplementation(() => {});
  const caja = document.body.appendChild(document.createElement("div"));
  await act(async () => createRoot(caja).render(createElement(RemoveCartLine, { refId: "a", date: "2027-01-05", label: "Quitar", error: "No se pudo quitar. Inténtalo otra vez." })));
  await act(async () => { caja.querySelector("button")!.click(); });
  return { caja, recarga };
}

describe("REQ-11811: «Quitar» en el carrito", () => {
  it("REQ-11811: si el servidor o la red fallan, lo dice, no recarga y deja intentarlo otra vez", async () => {
    for (const falla of [async () => new Response(null, { status: 503 }), async () => { throw new Error("red"); }]) {
      const { caja, recarga } = await quitar(falla);
      expect(caja.querySelector("[role=alert]")!.textContent).toBe("No se pudo quitar. Inténtalo otra vez.");
      expect(recarga).not.toHaveBeenCalled();
      expect(caja.querySelector("button")!.disabled).toBe(false);
    }
  });
  it("REQ-11811: si se quitó, recarga sin aviso", async () => {
    const { caja, recarga } = await quitar(async () => new Response("{}", { status: 200 }));
    expect(recarga).toHaveBeenCalledTimes(1);
    expect(caja.querySelector("[role=alert]")).toBeNull();
  });
});
