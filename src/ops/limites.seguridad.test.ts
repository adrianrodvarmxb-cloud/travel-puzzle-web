import { describe, expect, it } from "vitest";
import { claveDeIp, limitPost } from "./lib/limite-post";
import { dentroDelTope } from "./lib/tope";
import { checkWithLock } from "../accounts/lib/login-lock";
import { parseSignup } from "../waitlist/lib/signup";
import { joinWaitlist, type JoinDeps } from "../waitlist/join";
import { submitContact, type ContactDeps } from "../contact/send";
import { placeBooking } from "../booking/service";

const kv = () => { const m = new Map<string, string>(); return { get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => { m.set(k, v); } }; };
const peticion = (ruta: string, ip = "1.2.3.4") => new Request(`https://x.mx${ruta}`, { method: "POST", headers: { "cf-connecting-ip": ip } });
const claves = async (ruta: string, ip?: string) => { const v: string[] = []; await limitPost(peticion(ruta, ip), { limit: async (o) => { v.push(o.key); return { success: false }; } }); return v[0]; };
const alta = { proveedor: "freetour", producto: "1", fecha: "2027-01-10", adultos: 2, nombre: "Ana", email: "a@b.co" };

describe("REQ-12262: límites y abuso", () => {
  it("REQ-12262: la forma /_next/data cuenta como la ruta real", async () => {
    expect(await claves("/_next/data/abc/api/contacto.json")).toBe("/api/contacto:1.2.3.4");
  });
  it("REQ-12262: reseñas, carrito y cambios de reserva tienen tope; el token no crea otro cubo", async () => {
    for (const r of ["/api/reviews", "/api/reviews/viaje", "/api/arma-tu-viaje/carrito"]) expect(await claves(r)).toBeTruthy();
    expect(await claves("/api/reserva/abc/modificar")).toBe("reserva-token:1.2.3.4");
  });
  it("REQ-12262: en IPv6 cuenta la red /64", () => {
    expect(claveDeIp("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2");
    expect(claveDeIp("2001:0db8:0001:0002:ffff:1:2:3")).toBe("2001:db8:1:2");
    expect(claveDeIp("2001:db8::9")).toBe("2001:db8:0:0");
    expect(claveDeIp("1.2.3.4")).toBe("1.2.3.4");
  });
  it("REQ-12262: el tope por clave corta al llegar al máximo", async () => {
    const k = kv();
    expect([await dentroDelTope(k, "a", 2), await dentroDelTope(k, "A", 2), await dentroDelTope(k, "a", 2)]).toEqual([true, true, false]);
  });
  it("REQ-12262: 20 contraseñas en paralelo no pasan de 5 comparaciones", async () => {
    let comparadas = 0;
    const s = kv();
    await Promise.all(Array.from({ length: 20 }, () => checkWithLock("z@x.co", s, async () => { comparadas++; await new Promise((r) => setTimeout(r, 1)); return false; })));
    expect(comparadas).toBeLessThanOrEqual(5);
  });
  it("REQ-12262: el nombre de la lista de espera no lleva enlaces ni saltos, y hay tope por correo antes de llamar al proveedor", async () => {
    expect(parseSignup(alta).ok).toBe(true);
    for (const nombre of ["gana en https://mal.io", "www.mal.io", "Ana\nPaga aquí"]) expect(parseSignup({ ...alta, nombre }).ok).toBe(false);
    const d = { permitir: async () => false, event: async () => { throw new Error("no debe llamar"); } } as unknown as JoinDeps;
    expect(await joinWaitlist(alta, d)).toMatchObject({ ok: false });
  });
  it("REQ-12262: pasado el tope, el equipo recibe el aviso pero el acuse ya no sale", async () => {
    const enviados: string[] = [];
    const d: ContactDeps = { enabled: true, teamInbox: "equipo@x.mx", log: () => {}, send: async (m) => { enviados.push(m.to); return "id"; }, acuse: { logoUrl: "l" }, permitirAcuse: async () => false };
    await submitContact({ kind: "contacto", name: "Ana", email: "a@b.co", topic: "otro", message: "hola, quiero información", language: "es", elapsedMs: 9000, website: "" } as never, d);
    expect(enviados).toEqual(["equipo@x.mx"]);
  });
  it("REQ-12262: una reserva sin pago no pasa de 20 personas", async () => {
    await expect(placeBooking({ eventId: 1, adults: 21, children: 0, price: 0, customer: { email: "a@b.co", firstName: "A", lastName: "B" } } as never,
      { enabled: true, gateway: { createBooking: async () => { throw new Error("no"); } }, getEvent: async () => { throw new Error("no"); } })).rejects.toThrow(/20 personas/);
  });
});
