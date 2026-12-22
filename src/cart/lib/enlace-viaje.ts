/**
 * REQ-11701 (dictamen 21-12-2026, condición 7): el enlace con el que el cliente ve su viaje autorizado, quita un servicio
 * o quita su tarjeta sin tener cuenta. La firma (HMAC-SHA256 del folio) solo sale por su correo o tras autorizar.
 */
import { igualesTiempoConstante } from "@/reservas-proveedor/lib/token";

const enc = new TextEncoder();

// REQ-11701
export async function firmaViaje(secreto: string, folio: string): Promise<string> {
  if (!secreto) throw new Error("sin secreto para firmar el viaje");
  const key = await crypto.subtle.importKey("raw", enc.encode(`carrito-viaje:${secreto}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(folio)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// REQ-11701
export async function firmaValida(secreto: string, folio: unknown, firma: unknown): Promise<boolean> {
  if (!secreto || typeof folio !== "string" || typeof firma !== "string" || !/^TPV-\d{8}-[0-9A-F]{8}$/.test(folio)) return false;
  return igualesTiempoConstante(await firmaViaje(secreto, folio), firma);
}

// REQ-11701
export async function urlViaje(site: string, secreto: string, folio: string): Promise<string> {
  return `${site.replace(/\/+$/, "")}/arma-tu-viaje?autorizado=${encodeURIComponent(folio)}&t=${await firmaViaje(secreto, folio)}`;
}
