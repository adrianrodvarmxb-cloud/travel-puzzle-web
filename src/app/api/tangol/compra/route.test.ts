// REQ-10962: POST /api/tangol/compra (hoy solo valida y regresa al paso; nada guarda ni cobra). npx vitest run src/app/api/tangol/compra/route.test.ts
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "./route";

const forma = (over: Record<string, string> = {}) => {
  const f = new URLSearchParams({
    slug: "tour-ejemplo", fecha: "2026-12-02", opcion: "A", adultos: "1", ninos: "0", bebes: "0", idioma: "es",
    nombre: "Ana", apellido: "Pérez", correo: "ana@example.com", telefono: "+52 55 1234 5678",
    viajero_0_tipo: "adult", viajero_0_nombre: "Ana", viajero_0_apellido: "Pérez",
    ...over,
  });
  return new Request("https://preview.workers.dev/api/tangol/compra", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", host: "preview.workers.dev" }, body: f.toString() });
};

describe("REQ-10962: POST /api/tangol/compra", () => {
  const antes = process.env.BOOKING_FLOW_UNICO_ENABLED;
  beforeEach(() => { process.env.BOOKING_FLOW_UNICO_ENABLED = "preview"; });
  afterEach(() => { if (antes === undefined) delete process.env.BOOKING_FLOW_UNICO_ENABLED; else process.env.BOOKING_FLOW_UNICO_ENABLED = antes; });

  it("REQ-10962: con la bandera apagada la ruta no existe (404)", async () => {
    process.env.BOOKING_FLOW_UNICO_ENABLED = "false";
    expect((await POST(forma())).status).toBe(404);
  });

  it("REQ-10962: en preview, con la bandera en «preview» pero desde un host que no es de preview, 404", async () => {
    const r = new Request("https://travelpuzzle.com.mx/api/tangol/compra", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", host: "travelpuzzle.com.mx" }, body: "slug=tour-ejemplo" });
    expect((await POST(r)).status).toBe(404);
  });

  it("REQ-10962: formulario inválido → 303 de vuelta al paso con `error=datos`, conservando lo que se leyó de la URL", async () => {
    const r = await POST(forma({ correo: "ana" }));
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("https://preview.workers.dev/reservar/tour-ejemplo?paso=details&fecha=2026-12-02&opcion=A&adultos=1&ninos=0&bebes=0&error=datos");
  });

  it("REQ-10962: viajeros que no cuadran → `error=travellers-count`", async () => {
    const r = await POST(forma({ adultos: "2" }));
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toContain("error=travellers-count");
  });

  it("REQ-10962: formulario válido → 303 con `error=disabled`: el cobro con retención (PR 4) y MakeBooking (PR 4a) no existen; nada se guarda", async () => {
    const r = await POST(forma());
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("https://preview.workers.dev/reservar/tour-ejemplo?paso=details&fecha=2026-12-02&opcion=A&adultos=1&ninos=0&bebes=0&error=disabled");
  });

  it("REQ-10962: sin cuerpo legible o sin slug no hay a dónde volver: 400", async () => {
    const r = new Request("https://preview.workers.dev/api/tangol/compra", { method: "POST", headers: { host: "preview.workers.dev", "content-type": "text/plain" }, body: "x" });
    expect((await POST(r)).status).toBe(400);
    expect((await POST(forma({ slug: "" }))).status).toBe(400);
  });
});
