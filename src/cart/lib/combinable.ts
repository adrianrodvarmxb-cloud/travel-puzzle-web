/**
 * REQ-11186: reglas de carrito POR PROVEEDOR. Puro.
 * Un proveedor puede pedir que sus productos no se combinen con los de otros en el mismo carrito
 * (p. ej. Extime, cláusula 1.7 del acuerdo v5: sin combinar sus productos con vuelos ni con terceros sin
 * autorización escrita). No es una bandera global: los demás proveedores siguen combinándose entre sí,
 * y las piezas del mismo proveedor no combinable sí pueden ir juntas.
 * La llave es el id del directorio (`Proveedor.id`); `agencyIds` liga los viajes de carga manual (`Trip.agencyId`).
 */

export interface ReglaCarritoProveedor {
  /** Id del proveedor en el directorio (tabla "Proveedor"). */
  proveedor: string;
  /** `Agency.id` de sus viajes de carga manual (el `Proveedor.agencyId` de la base). */
  agencyIds: readonly string[];
  combinable: boolean;
  /** REQ-11660: tope de piezas de este proveedor en un mismo carrito (sin valor = sin tope). */
  maxPiezas?: number;
  /** De dónde sale la regla (acuerdo y cláusula). */
  fuente: string;
}

// REQ-11186
export const REGLAS_CARRITO: readonly ReglaCarritoProveedor[] = [
  // REQ-11660 (Adri 18-12-2026: «de entrada no puede haber más de una experiencia en carrito cuando son de extime para cumplir la
  // regulación»; se afina con la firma del contrato): combinar dos servicios de viaje en Francia puede volverlos forfait
  // (Código del Turismo francés, Directiva (UE) 2015/2302); Extime pide ley francesa (correo del 18-12).
  { proveedor: "extime-travel", agencyIds: ["ag-ext"], combinable: false, maxPiezas: 1, fuente: "Acuerdo Extime v5/v6, cláusula 1.7 (paquetes en Francia); Adri 18-12-2026: una experiencia por carrito" },
];

/** Lo que ve el viajero cuando intenta mezclar. Sin nombrar al proveedor ni la cláusula. */
export const AVISO_NO_COMBINABLE =
  "Esta experiencia se reserva por separado: su operador no permite combinarla con otros servicios en el mismo viaje. Termina y paga esta reserva, y luego arma lo demás aparte.";

function regla(id: string, reglas: readonly ReglaCarritoProveedor[]): ReglaCarritoProveedor | null {
  const k = id.trim();
  return reglas.find((r) => r.proveedor === k || r.agencyIds.includes(k)) ?? null;
}

/** Id del directorio de un proveedor o agencia; si no tiene regla, el mismo valor. */
function canon(id: string, reglas: readonly ReglaCarritoProveedor[]): string {
  return regla(id, reglas)?.proveedor ?? id.trim();
}

/** REQ-11186: ¿el proveedor (id del directorio o `agencyId`) permite combinarse con otros? Sin regla, sí. */
// REQ-11186
export function esCombinable(id: string, reglas: readonly ReglaCarritoProveedor[] = REGLAS_CARRITO): boolean {
  return regla(id, reglas)?.combinable ?? true;
}

/**
 * REQ-11186: si agregar `nuevo` a un carrito con piezas de `existentes` rompe la regla de algún proveedor, el aviso;
 * si no, null. Mezclar solo está prohibido entre proveedores DISTINTOS cuando alguno de ellos no es combinable.
 */
// REQ-11186
export function motivoNoCombinable(existentes: readonly string[], nuevo: string, reglas: readonly ReglaCarritoProveedor[] = REGLAS_CARRITO): string | null {
  const n = canon(nuevo, reglas);
  const otros = new Set(existentes.map((e) => canon(e, reglas)).filter((e) => e !== n));
  if (otros.size === 0) return null;
  if (!esCombinable(n, reglas) || [...otros].some((o) => !esCombinable(o, reglas))) return AVISO_NO_COMBINABLE;
  return null;
}

type Lang6 = "es" | "en" | "pt" | "fr" | "it" | "de";
const AVISOS: Record<"separado" | "una", Record<Lang6, string>> = {
  separado: {
    es: AVISO_NO_COMBINABLE,
    en: "This experience is booked separately: its operator does not allow combining it with other services in the same trip. Finish and pay this booking, then plan the rest separately.",
    pt: "Esta experiência é reservada separadamente: o operador não permite combiná-la com outros serviços na mesma viagem. Conclua e pague esta reserva e depois monte o resto à parte.",
    fr: "Cette expérience se réserve séparément : son opérateur ne permet pas de la combiner avec d'autres services dans le même voyage. Terminez et payez cette réservation, puis organisez le reste à part.",
    it: "Questa esperienza si prenota a parte: il suo operatore non consente di combinarla con altri servizi nello stesso viaggio. Completa e paga questa prenotazione, poi organizza il resto separatamente.",
    de: "Dieses Erlebnis wird separat gebucht: Der Veranstalter erlaubt keine Kombination mit anderen Leistungen in derselben Reise. Schließen Sie diese Buchung ab und planen Sie den Rest separat.",
  },
  una: {
    es: "De este operador solo puedes llevar una sola experiencia por viaje. Termina y paga esta reserva, y luego reserva la siguiente aparte.",
    en: "With this operator you can include only one experience per trip. Finish and pay this booking, then book the next one separately.",
    pt: "Deste operador você pode incluir só uma experiência por viagem. Conclua e pague esta reserva e depois reserve a próxima à parte.",
    fr: "Avec cet opérateur, vous ne pouvez inclure qu'une seule expérience par voyage. Terminez et payez cette réservation, puis réservez la suivante à part.",
    it: "Con questo operatore puoi includere una sola esperienza per viaggio. Completa e paga questa prenotazione, poi prenota la successiva a parte.",
    de: "Bei diesem Veranstalter ist nur ein Erlebnis pro Reise möglich. Schließen Sie diese Buchung ab und buchen Sie das nächste separat.",
  },
};
const lang6 = (l: string): Lang6 => (["es", "en", "pt", "fr", "it", "de"].includes(l) ? (l as Lang6) : "es");

/**
 * REQ-11660: reglas de carrito por proveedor con el aviso en el idioma del viajero: primero el tope de piezas del
 * proveedor (Extime: 1), luego la regla de no combinar con otros (REQ-11186). Null si la pieza entra.
 */
// REQ-11660
export function motivoCarrito(existentes: readonly string[], nuevo: string, lang: string, reglas: readonly ReglaCarritoProveedor[] = REGLAS_CARRITO): string | null {
  const r = regla(nuevo, reglas);
  if (r?.maxPiezas !== undefined && existentes.filter((e) => canon(e, reglas) === r.proveedor).length >= r.maxPiezas) return AVISOS.una[lang6(lang)];
  return motivoNoCombinable(existentes, nuevo, reglas) ? AVISOS.separado[lang6(lang)] : null;
}
