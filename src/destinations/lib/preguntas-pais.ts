import type { SupportedLanguage } from "@/types";
import { visaPorPaises } from "@/ficha/lib/visa-pais";
import type { CountryNode } from "./catalog";

// REQ-11577 (G-MX2, Adri 18-12-2026 16:11 UTC: «Sí, solo con datos que ya hay»): preguntas para viajar desde México
// en la página de país. Solo español y países distintos de México; la visa sale de visa-pais (REQ-11473) o no sale.
export function preguntasPais(country: CountryNode, lang: SupportedLanguage): { q: string; a: string }[] {
  if (lang !== "es" || country.iso2 === "MX") return [];
  const visa = visaPorPaises([country.iso2], "es");
  return [
    ...(visa.length ? [{ q: `¿Necesito visa para viajar a ${country.name} con pasaporte mexicano?`, a: `${visa[0]} ${visa[visa.length - 1]}` }] : []),
    {
      q: "¿En qué moneda pago?",
      a: "Ves el precio final en pesos mexicanos, con la moneda del proveedor al lado. Lo que cobra Travel Puzzle se cobra en pesos con tarjeta; si un tour se paga con el operador, su ficha lo dice. Un free tour lo reservas sin pagar: al final le das al guía lo que consideres justo.",
    },
    { q: "¿Me ayudan a armar el viaje?", a: "Sí. Nos cuentas qué fechas tienes y qué te gusta, y Mila, nuestra asistente con IA, te ayuda por WhatsApp con tours, traslados y el resto del viaje." },
  ];
}
