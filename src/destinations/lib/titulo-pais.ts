import type { SupportedLanguage } from "@/types";
import { SITE_META } from "@/seo/lib/meta";
import type { CountryNode } from "./catalog";

/** Hay viaje de varios días de agencia (formato «circuito» de la taxonomía) en alguna ciudad del país. */
const tieneCircuitos = (country: CountryNode) => country.cities.some((c) => c.ownTrips.some((t) => t.formato === "circuito"));

// REQ-11576 (G-MX1, Adri 18-12-2026 16:10 UTC): título de país en español con intención «desde México».
// null = se queda el título de antes (los demás idiomas). México (REQ-12247) va sin «desde México».
export function tituloPais(country: CountryNode, lang: SupportedLanguage): string | null {
  if (lang !== "es") return null;
  if (country.iso2 === "MX") return `Tours en ${country.name}: excursiones y free tours | ${SITE_META.name}`; // REQ-12247
  return tieneCircuitos(country)
    ? `Viajes a ${country.name} desde México: circuitos y tours | ${SITE_META.name}`
    : `Tours en ${country.name} desde México: excursiones y free tours | ${SITE_META.name}`;
}

// REQ-11576: descripción con la misma intención; ciudades = «Cusco, Lima y Chiclayo».
export function descripcionPais(country: CountryNode, lang: SupportedLanguage, ciudades: string, mas: boolean): string | null {
  if (lang !== "es" || country.iso2 === "MX") return null;
  const que = tieneCircuitos(country) ? "Circuitos, tours y free tours" : "Tours y free tours";
  const donde = mas ? `${ciudades.replace(/ y (?!.* y )/, ", ")} y más` : ciudades; // un solo «y»: «París, Niza, Lyon y más»
  return `${que} en ${donde}. Compara con el precio en pesos a la vista y arma tu viaje desde México con Mila, asistente con IA, por WhatsApp.`;
}
