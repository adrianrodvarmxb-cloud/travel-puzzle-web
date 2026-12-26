/**
 * REQ-10962 · Ola 8, paso de reserva único, PR «tus datos» de un tour de Tangol (frente #535; plan
 * `docs/plan-reservas-tangol-2026-11.md` §2 pasos 4 y 5; gates firmados el 14-11-2026 en #553: G8 = B (datos mínimos:
 * titular con contacto, nombre y apellido de cada viajero con su tipo, hotel solo si la opción recoge en hotel), G9 = B
 * (leyenda visible de que los datos van a Tangol Tours, en Uruguay y Argentina, con liga al aviso de privacidad; sin
 * casilla), G5 (política de cancelación de la opción) y G11 = A (sin tabla nueva); ruta crítica 3 de REQ-10955).
 *
 * Puro: lee el formulario (texto plano), decide qué filas pide (una por viajero según las personas del paso anterior),
 * arma la leyenda y el resumen con la tarifa pública que ya calculó `tangolSteps` (nunca neto ni comisión, REQ-1543)
 * y traduce el `?error=` de regreso a un mensaje. No guarda nada, no llama a Tangol ni a Stripe: la retención
 * (PR 4, G1 = B) y `MakeBooking` (PR 4a) llegan después; mientras, la ruta de envío contesta «disabled» y el cliente
 * cae al asesor (REQ-10766: nada cobra a ciegas).
 */
import { z } from "zod";
import { avisoEdad, nacimientoPermitido, type EdadPermitida } from "@/ficha/lib/edad-permitida"; // REQ-11775
import type { FichaLang } from "@/ficha/lib/model";
import type { Query } from "@/ficha/lib/prefill";
import { transferFromDescription } from "@/tangol/lib/option-transfer";
import { bookingPagePath } from "./flow-page";
import { tangolQuery, type QuoteLine, type TangolOptionChoice, type TangolPeople, type TangolStepsModel } from "./tangol-steps";
import type { TangolQuoteView } from "./tangol-money";
import { carriesMinor, guardianChecked, guardianMissingText, guardianText } from "@/trips/lib/guardian";

export type TravellerKind = "adult" | "child" | "infant";
export const TRAVELLER_KINDS: readonly TravellerKind[] = ["adult", "child", "infant"];
const LANGS = ["es", "en", "pt", "fr", "de", "it"] as const;
/** Mismo patrón que la pasarela admite como código de opción (`isCode` en `gateway/lib/tangol-operations.js`). */
const CODE = /^[A-Za-z0-9]{1,10}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
/** Tope de viajeros = adultos + niños + bebés, 20 cada uno (REQ-10959). */
export const MAX_TRAVELLERS = 60;

export interface TangolTraveller { kind: TravellerKind; firstName: string; lastName: string; age: number | null; birthDate?: string }
export interface TangolHolder { firstName: string; lastName: string; email: string; phone: string }

export interface TangolDetailsInput {
  slug: string;
  date: string;
  option: string;
  people: TangolPeople;
  holder: TangolHolder;
  travellers: TangolTraveller[];
  hotel: string;
  comments: string;
  language: FichaLang;
  /** REQ-11410: casilla del padre, madre o tutor (solo cuenta si la reserva lleva un menor). */
  guardian: boolean;
}

const nombre = z.string().trim().min(1).max(80);
// REQ-11769: fecha real (ni imposible, ni futura, ni antes de 1900).
const nacimiento = z.string().regex(FECHA).refine((s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s) && s >= "1900-01-01" && d.getTime() <= Date.now();
});
const entero = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

/** Esquema del formulario ya aplanado (claves fijas; lo que no está aquí se ignora: nunca entra un campo de más). */
// REQ-10962
export const tangolDetailsSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,200}$/),
  date: z.string().regex(FECHA),
  option: z.string().regex(CODE),
  people: z.object({ adults: entero(1, 20), children: entero(0, 20), infants: entero(0, 20) }),
  holder: z.object({ firstName: nombre, lastName: nombre, email: z.string().trim().email().max(160), phone: z.string().trim().min(6).max(30) }),
  travellers: z.array(z.object({ kind: z.enum(["adult", "child", "infant"]), firstName: nombre, lastName: nombre, age: z.number().int().min(0).max(17).nullable(), birthDate: nacimiento })).min(1).max(MAX_TRAVELLERS),
  hotel: z.string().trim().max(160).default(""),
  comments: z.string().trim().max(500).default(""),
  language: z.enum(LANGS).default("es"),
  guardian: z.boolean().default(false), // REQ-11410
});

export type DetailsFormError = "datos" | "travellers-count" | "guardian";
export type DetailsCheckError = "child-age" | "age" | "hotel"; // "age": REQ-11775
/** REQ-10964 (PR 4): motivos del cobro: el total cambió al re-cotizar (G10 = A), la opción ya no se ofrece, o no hay tarifas ni Stripe. */
export type DetailsPurchaseError = "price-changed" | "not-offered" | "unavailable";
export type DetailsError = DetailsFormError | DetailsCheckError | DetailsPurchaseError | "disabled";
const ERRORES: readonly DetailsError[] = ["datos", "travellers-count", "guardian", "child-age", "age", "hotel", "price-changed", "not-offered", "unavailable", "disabled"];

export type FormValues = Record<string, string | string[] | undefined>;
const uno = (f: FormValues, k: string): string | undefined => {
  const v = f[k];
  return Array.isArray(v) ? v[0] : v;
};

/** Los viajeros vienen como `viajero_<n>_tipo|nombre|apellido|edad`, n desde 0 y sin huecos. */
function viajeros(f: FormValues): unknown[] {
  const out: unknown[] = [];
  for (let n = 0; n < MAX_TRAVELLERS; n++) {
    const kind = uno(f, `viajero_${n}_tipo`);
    if (kind === undefined) break;
    const edad = uno(f, `viajero_${n}_edad`);
    out.push({ kind, firstName: uno(f, `viajero_${n}_nombre`), lastName: uno(f, `viajero_${n}_apellido`), age: edad !== undefined && /^\d{1,2}$/.test(edad) ? Number(edad) : null, birthDate: uno(f, `viajero_${n}_nacimiento`) });
  }
  return out;
}

/** Lee el formulario del paso: titular, viajeros y lo que ya traía la URL. Los viajeros deben cuadrar con las personas. */
// REQ-10962
export function tangolDetailsFromForm(f: FormValues): { ok: true; value: TangolDetailsInput } | { ok: false; code: DetailsFormError } {
  const parsed = tangolDetailsSchema.safeParse({
    slug: uno(f, "slug"),
    date: uno(f, "fecha"),
    option: uno(f, "opcion"),
    people: { adults: uno(f, "adultos"), children: uno(f, "ninos"), infants: uno(f, "bebes") },
    holder: { firstName: uno(f, "nombre"), lastName: uno(f, "apellido"), email: uno(f, "correo"), phone: uno(f, "telefono") },
    travellers: viajeros(f),
    hotel: uno(f, "hotel") ?? "",
    comments: uno(f, "comentarios") ?? "",
    language: uno(f, "idioma") ?? "es",
    guardian: guardianChecked(uno(f, "tutor")), // REQ-11410
  });
  if (!parsed.success) return { ok: false, code: "datos" };
  const v = parsed.data;
  const cuenta = (k: TravellerKind) => v.travellers.filter((t) => t.kind === k).length;
  if (cuenta("adult") !== v.people.adults || cuenta("child") !== v.people.children || cuenta("infant") !== v.people.infants) return { ok: false, code: "travellers-count" };
  // REQ-11410: con un menor en la reserva, la confirmación del padre, madre o tutor es obligatoria.
  if (carriesMinor(v.people) && !v.guardian) return { ok: false, code: "guardian" };
  return { ok: true, value: v };
}

/** Años cumplidos en la fecha del tour (ambas «AAAA-MM-DD»). */
// REQ-11775
const edadEn = (nacimiento: string, fecha: string): number => Number(fecha.slice(0, 4)) - Number(nacimiento.slice(0, 4)) - (fecha.slice(5) < nacimiento.slice(5) ? 1 : 0);

/** Comprobación con lo que sabe la ficha: edades del proveedor para cada niño y hotel si la opción recoge. */
// REQ-10962
export function checkTravellers(v: TangolDetailsInput, ctx: { ages: { childFrom: number; childTo: number } | null; allowedAge?: EdadPermitida | null; pickup: boolean }): { ok: true } | { ok: false; code: DetailsCheckError } {
  if (ctx.ages) {
    const { childFrom, childTo } = ctx.ages;
    for (const t of v.travellers) {
      if (t.kind !== "child") continue;
      if (t.age === null || t.age < childFrom || t.age > childTo) return { ok: false, code: "child-age" };
    }
  }
  // REQ-11775: nadie fuera de la edad que permite el proveedor el día del tour, tampoco los adultos.
  const { min = null, max = null } = ctx.allowedAge ?? {};
  for (const t of v.travellers) {
    if (!t.birthDate) continue; // el formulario la exige; solo falta en solicitudes viejas
    const edad = edadEn(t.birthDate, v.date);
    if ((min !== null && edad < min) || (max !== null && edad > max)) return { ok: false, code: "age" };
  }
  if (ctx.pickup && !v.hotel) return { ok: false, code: "hotel" };
  return { ok: true };
}

/** Ruta de regreso al paso «tus datos» con lo que había en la URL y el motivo. */
// REQ-10962
export function detailsReturnPath(i: { slug: string; date: string | null; option: string | null; people: TangolPeople | null }, error?: DetailsError): string {
  const qs = new URLSearchParams();
  qs.set("paso", "details");
  if (i.date) qs.set("fecha", i.date);
  if (i.option) qs.set("opcion", i.option);
  if (i.people) {
    qs.set("adultos", String(i.people.adults));
    qs.set("ninos", String(i.people.children));
    qs.set("bebes", String(i.people.infants));
  }
  if (error) qs.set("error", error); // REQ-11075: sin error = regreso tras entrar a la cuenta
  return `${bookingPagePath(i.slug)}?${qs.toString()}`;
}

export interface TravellerRow { index: number; kind: TravellerKind; ages: { childFrom: number; childTo: number } | null }

export interface TangolDetailsModel {
  slug: string;
  date: string;
  option: Pick<TangolOptionChoice, "code" | "name" | "startTime" | "hoursCancelation">;
  people: TangolPeople;
  travellers: TravellerRow[];
  /** La opción recoge en hotel (por su descripción, REQ-10883): el hotel se exige. */
  hotelRequired: boolean;
  operator: string;
  /** REQ-11410: con un menor, la casilla del padre, madre o tutor (obligatoria) y su texto. */
  guardian: { required: boolean; text: string };
  /** G9 = B: leyenda visible con liga al aviso de privacidad; sin casilla. */
  legend: { text: string; privacyHref: string; privacyLabel: string };
  /** `total` y `currency` son los del cobro (USD, campo oculto); `view` es lo que se pinta: pesos finales (REQ-11324). */
  summary: { lines: QuoteLine[]; total: number; currency: string | null; cancelHours: number | null; cancelText: string | null; view: TangolQuoteView | null };
  /** A dónde se manda el formulario (POST). */
  action: string;
  backHref: string;
  error: DetailsError | null;
  /** REQ-11775: «No admite menores de 18 ni mayores de 50 años.»; null si el proveedor no limita la edad. */
  ageNotice: string | null;
  /** REQ-11775: límites del campo «Fecha de nacimiento» para que la edad se cumpla el día del tour. */
  birthRange: { min?: string; max?: string };
  language: FichaLang;
}

const OPERATOR = "Tangol Tours";
const PRIVACY = "/privacidad";

const LEGEND: Record<FichaLang, string> = {
  es: `Tus datos se comparten con ${OPERATOR}, en Uruguay y Argentina, solo para operar tu reserva.`,
  en: `Your details are shared with ${OPERATOR}, in Uruguay and Argentina, only to operate your booking.`,
  pt: `Seus dados são compartilhados com ${OPERATOR}, no Uruguai e na Argentina, apenas para operar sua reserva.`,
  fr: `Vos données sont partagées avec ${OPERATOR}, en Uruguay et en Argentine, uniquement pour opérer votre réservation.`,
  de: `Ihre Daten werden mit ${OPERATOR}, in Uruguay und Argentinien, nur zur Durchführung Ihrer Buchung geteilt.`,
  it: `I tuoi dati sono condivisi con ${OPERATOR}, in Uruguay e Argentina, solo per operare la tua prenotazione.`,
};
const PRIVACY_LABEL: Record<FichaLang, string> = { es: "Aviso de privacidad", en: "Privacy notice", pt: "Aviso de privacidade", fr: "Politique de confidentialité", de: "Datenschutzhinweis", it: "Informativa sulla privacy" };

const ERROR_TEXT: Record<FichaLang, Record<Exclude<DetailsError, "guardian">, string>> = {
  es: { datos: "Revisa tus datos: nombre, apellido y fecha de nacimiento de cada viajero, y correo y teléfono de quien reserva.", "travellers-count": "Los viajeros no coinciden con las personas que elegiste; vuelve al paso de personas.", "child-age": "Revisa la edad de cada niño: debe estar dentro de las edades que acepta el tour.", age: "Un viajero no tiene la edad permitida el día del tour. Revisa su fecha de nacimiento.", hotel: "Esta opción te recoge en tu hotel: dinos cuál.", "price-changed": "El precio cambió al volver a consultarlo con el operador. Revisa el total actualizado y vuelve a enviar.", "not-offered": "Esa fecha u opción ya no se ofrece. Elige otra fecha.", unavailable: "No pudimos consultar el tour en este momento. Mila te ayuda a terminar la reserva por WhatsApp.", disabled: "El pago en línea de este tour todavía no está disponible. Mila te ayuda a terminar la reserva por WhatsApp." },
  en: { datos: "Check your details: first name, last name and date of birth of each traveller, and the email and phone of the booking contact.", "travellers-count": "The travellers do not match the people you chose; go back to the people step.", "child-age": "Check each child's age: it must be within the ages the tour accepts.", age: "A traveller is not within the allowed age on the day of the tour. Check their date of birth.", hotel: "This option picks you up at your hotel: tell us which one.", "price-changed": "The price changed when we checked it again with the operator. Review the updated total and submit again.", "not-offered": "That date or option is no longer offered. Choose another date.", unavailable: "We could not check the tour right now. Mila will help you finish the booking on WhatsApp.", disabled: "Online payment for this tour is not available yet. Mila will help you finish the booking on WhatsApp." },
  pt: { datos: "Revise seus dados: nome, sobrenome e data de nascimento de cada viajante, e e-mail e telefone de quem reserva.", "travellers-count": "Os viajantes não coincidem com as pessoas que você escolheu; volte ao passo de pessoas.", "child-age": "Revise a idade de cada criança: deve estar dentro das idades que o passeio aceita.", age: "Um viajante não tem a idade permitida no dia do passeio. Revise a data de nascimento.", hotel: "Esta opção busca você no hotel: diga qual.", "price-changed": "O preço mudou ao consultá-lo de novo com o operador. Revise o total atualizado e envie novamente.", "not-offered": "Essa data ou opção já não é oferecida. Escolha outra data.", unavailable: "Não conseguimos consultar o passeio agora. A Mila ajuda você a concluir a reserva pelo WhatsApp.", disabled: "O pagamento on-line deste passeio ainda não está disponível. A Mila ajuda você a concluir a reserva pelo WhatsApp." },
  fr: { datos: "Vérifiez vos coordonnées : prénom, nom et date de naissance de chaque voyageur, ainsi que l’e-mail et le téléphone de la personne qui réserve.", "travellers-count": "Les voyageurs ne correspondent pas aux personnes choisies ; revenez à l'étape des personnes.", "child-age": "Vérifiez l'âge de chaque enfant : il doit être dans les âges acceptés par le circuit.", age: "Un voyageur n’a pas l’âge autorisé le jour du circuit. Vérifiez sa date de naissance.", hotel: "Cette option vous prend à votre hôtel : indiquez lequel.", "price-changed": "Le prix a changé lors de la nouvelle vérification auprès de l'opérateur. Vérifiez le total mis à jour et renvoyez.", "not-offered": "Cette date ou option n'est plus proposée. Choisissez une autre date.", unavailable: "Nous n'avons pas pu vérifier le circuit pour le moment. Mila vous aide à terminer la réservation sur WhatsApp.", disabled: "Le paiement en ligne de ce circuit n'est pas encore disponible. Mila vous aide à terminer la réservation sur WhatsApp." },
  de: { datos: "Prüfen Sie Ihre Daten: Vorname, Nachname und Geburtsdatum jedes Reisenden sowie E-Mail und Telefon der buchenden Person.", "travellers-count": "Die Reisenden stimmen nicht mit den gewählten Personen überein; zurück zum Schritt Personen.", "child-age": "Prüfen Sie das Alter jedes Kindes: es muss innerhalb der vom Tour akzeptierten Altersspanne liegen.", age: "Ein Reisender hat am Tag der Tour nicht das zulässige Alter. Prüfen Sie das Geburtsdatum.", hotel: "Diese Option holt Sie im Hotel ab: sagen Sie uns, in welchem.", "price-changed": "Der Preis hat sich bei der erneuten Prüfung beim Veranstalter geändert. Prüfen Sie die aktualisierte Summe und senden Sie erneut.", "not-offered": "Dieses Datum oder diese Option wird nicht mehr angeboten. Wählen Sie ein anderes Datum.", unavailable: "Wir konnten die Tour gerade nicht prüfen. Mila hilft Ihnen, die Buchung über WhatsApp abzuschließen.", disabled: "Die Online-Zahlung für diese Tour ist noch nicht verfügbar. Mila hilft Ihnen, die Buchung über WhatsApp abzuschließen." },
  it: { datos: "Controlla i tuoi dati: nome, cognome e data di nascita di ogni viaggiatore, ed e-mail e telefono di chi prenota.", "travellers-count": "I viaggiatori non corrispondono alle persone scelte; torna al passo delle persone.", "child-age": "Controlla l'età di ogni bambino: deve rientrare nelle età accettate dal tour.", age: "Un viaggiatore non ha l’età consentita il giorno del tour. Controlla la data di nascita.", hotel: "Questa opzione ti viene a prendere in hotel: dicci quale.", "price-changed": "Il prezzo è cambiato alla nuova verifica con l'operatore. Controlla il totale aggiornato e invia di nuovo.", "not-offered": "Quella data o opzione non è più offerta. Scegli un'altra data.", unavailable: "Non siamo riusciti a verificare il tour in questo momento. Mila ti aiuta a completare la prenotazione su WhatsApp.", disabled: "Il pagamento online di questo tour non è ancora disponibile. Mila ti aiuta a completare la prenotazione su WhatsApp." },
};

/** Mensaje del motivo de regreso en el idioma de la página. */
// REQ-10962
export function tangolDetailsErrorText(code: DetailsError, lang: FichaLang): string {
  if (code === "guardian") return guardianMissingText(lang); // REQ-11410
  return (ERROR_TEXT[lang] ?? ERROR_TEXT.es)[code];
}

const errorDeQuery = (q: Query): DetailsError | null => {
  const v = Array.isArray(q.error) ? q.error[0] : q.error;
  return v && (ERRORES as readonly string[]).includes(v) ? (v as DetailsError) : null;
};

/** Filas de viajeros en orden: adultos, niños (con las edades del proveedor), bebés. */
function filas(people: TangolPeople, ages: { childFrom: number; childTo: number } | null): TravellerRow[] {
  const out: TravellerRow[] = [];
  const agrega = (kind: TravellerKind, n: number) => {
    for (let k = 0; k < n; k++) out.push({ index: out.length, kind, ages: kind === "child" ? ages : null });
  };
  agrega("adult", people.adults);
  agrega("child", people.children);
  agrega("infant", people.infants);
  return out;
}

/** El modelo del paso a partir de lo que ya decidió `tangolSteps`; sin fecha, opción o total válido, null. */
// REQ-10962
export function tangolDetailsModel(i: { tangol: TangolStepsModel; lang: FichaLang; slug: string; query: Query }): TangolDetailsModel | null {
  const t = i.tangol;
  if (!t.date || !t.option || !t.quote?.ok || t.quote.total === null) return null;
  return {
    slug: i.slug,
    date: t.date,
    option: { code: t.option.code, name: t.option.name, startTime: t.option.startTime, hoursCancelation: t.option.hoursCancelation },
    people: t.people,
    travellers: filas(t.people, t.ages),
    hotelRequired: transferFromDescription(t.option.name) === true,
    guardian: { required: carriesMinor(t.people), text: guardianText(i.lang) }, // REQ-11410
    operator: OPERATOR,
    legend: { text: LEGEND[i.lang] ?? LEGEND.es, privacyHref: PRIVACY, privacyLabel: PRIVACY_LABEL[i.lang] ?? PRIVACY_LABEL.es },
    summary: { lines: t.quote.lines, total: t.quote.total, currency: t.quote.currency, cancelHours: t.option.hoursCancelation, cancelText: t.cancelText /* REQ-11835 */, view: t.quoteView }, // REQ-11324
    action: "/api/tangol/compra",
    backHref: `${bookingPagePath(i.slug)}?${tangolQuery({ paso: "people", date: t.date, option: t.option.code, people: t.people })}`,
    error: errorDeQuery(i.query),
    ageNotice: avisoEdad(t.allowedAge, i.lang), // REQ-11775
    birthRange: nacimientoPermitido(t.allowedAge, t.date), // REQ-11775
    language: i.lang,
  };
}
