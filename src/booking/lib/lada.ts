/**
 * Selector de lada del celular en los formularios de reserva (pedido del PO, 16-12-2026; folio pendiente por el
 * congelamiento del 15 al 20 de diciembre). Como GetYourGuide, Civitatis y Booking: país con bandera y lada, México
 * (+52) por defecto, y el número se guarda en E.164 («+» y solo dígitos) para que Mila pueda escribir por WhatsApp.
 * Puro: sin Intl, sin fechas ni azar (render determinista, INC-001). Los nombres por idioma están en `lada-nombres.ts`
 * (generado con `npx tsx src/scripts/lada-nombres.ts`).
 */

/** Lada internacional por país (ISO 3166-1 alfa-2). Varios países comparten lada (+1, +7, +44…). */
export const LADAS: Readonly<Record<string, string>> = {
  AF: "93", AL: "355", DZ: "213", AS: "1", AD: "376", AO: "244", AI: "1", AG: "1", AR: "54", AM: "374", AW: "297",
  AU: "61", AT: "43", AZ: "994", BS: "1", BH: "973", BD: "880", BB: "1", BY: "375", BE: "32", BZ: "501", BJ: "229",
  BM: "1", BT: "975", BO: "591", BA: "387", BW: "267", BR: "55", VG: "1", BN: "673", BG: "359", BF: "226", BI: "257",
  KH: "855", CM: "237", CA: "1", CV: "238", BQ: "599", KY: "1", CF: "236", TD: "235", CL: "56", CN: "86", CO: "57",
  KM: "269", CG: "242", CD: "243", CK: "682", CR: "506", CI: "225", HR: "385", CU: "53", CW: "599", CY: "357",
  CZ: "420", DK: "45", DJ: "253", DM: "1", DO: "1", EC: "593", EG: "20", SV: "503", GQ: "240", ER: "291", EE: "372",
  SZ: "268", ET: "251", FK: "500", FO: "298", FJ: "679", FI: "358", FR: "33", GF: "594", PF: "689", GA: "241",
  GM: "220", GE: "995", DE: "49", GH: "233", GI: "350", GR: "30", GL: "299", GD: "1", GP: "590", GU: "1", GT: "502",
  GG: "44", GN: "224", GW: "245", GY: "592", HT: "509", HN: "504", HK: "852", HU: "36", IS: "354", IN: "91",
  ID: "62", IR: "98", IQ: "964", IE: "353", IM: "44", IL: "972", IT: "39", JM: "1", JP: "81", JE: "44", JO: "962",
  KZ: "7", KE: "254", KI: "686", XK: "383", KW: "965", KG: "996", LA: "856", LV: "371", LB: "961", LS: "266",
  LR: "231", LY: "218", LI: "423", LT: "370", LU: "352", MO: "853", MG: "261", MW: "265", MY: "60", MV: "960",
  ML: "223", MT: "356", MH: "692", MQ: "596", MR: "222", MU: "230", YT: "262", MX: "52", FM: "691", MD: "373",
  MC: "377", MN: "976", ME: "382", MS: "1", MA: "212", MZ: "258", MM: "95", NA: "264", NR: "674", NP: "977",
  NL: "31", NC: "687", NZ: "64", NI: "505", NE: "227", NG: "234", NU: "683", KP: "850", MK: "389", MP: "1", NO: "47",
  OM: "968", PK: "92", PW: "680", PS: "970", PA: "507", PG: "675", PY: "595", PE: "51", PH: "63", PL: "48",
  PT: "351", PR: "1", QA: "974", RE: "262", RO: "40", RU: "7", RW: "250", BL: "590", SH: "290", KN: "1", LC: "1",
  MF: "590", PM: "508", VC: "1", WS: "685", SM: "378", ST: "239", SA: "966", SN: "221", RS: "381", SC: "248",
  SL: "232", SG: "65", SX: "1", SK: "421", SI: "386", SB: "677", SO: "252", ZA: "27", KR: "82", SS: "211", ES: "34",
  LK: "94", SD: "249", SR: "597", SE: "46", CH: "41", SY: "963", TW: "886", TJ: "992", TZ: "255", TH: "66",
  TL: "670", TG: "228", TO: "676", TT: "1", TN: "216", TR: "90", TM: "993", TC: "1", TV: "688", UG: "256", UA: "380",
  AE: "971", GB: "44", US: "1", UY: "598", UZ: "998", VI: "1", VU: "678", VA: "39", VE: "58", VN: "84", WF: "681",
  YE: "967", ZM: "260", ZW: "263",
};

export const LADA_DEFECTO = "MX";

/** Arriba de la lista, como los referentes: los países de donde más reservan. */
export const PAISES_PRIMERO: readonly string[] = ["MX", "US", "CA", "ES", "AR", "CO", "CL", "PE", "BR", "GT"];

/** Lada compartida: el país que se elige al pegar un número con «+». */
const PREFERIDO: Readonly<Record<string, string>> = { "1": "US", "7": "RU", "44": "GB", "39": "IT", "590": "GP", "599": "CW", "262": "RE" };

/** Países donde el 0 inicial es parte del número internacional (no es prefijo para llamadas nacionales). */
const CONSERVA_CERO = new Set(["IT", "SM", "VA", "CI", "CG"]);

/** Bandera como emoji (dos indicadores regionales). La fuente de banderas la pinta igual en Windows. */
export function banderaEmoji(iso: string): string {
  const s = iso.toUpperCase();
  if (!/^[A-Z]{2}$/.test(s)) return "";
  return String.fromCodePoint(...[...s].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

export function esPaisLada(iso: string | null | undefined): iso is string {
  return !!iso && Object.prototype.hasOwnProperty.call(LADAS, iso);
}

/**
 * Número nacional + país → E.164 («+52 6181234567» → «+526181234567»). null si no es válido.
 * Quita espacios, guiones, paréntesis y el 0 de marcación nacional (salvo Italia y pocos más). México: 10 dígitos
 * (también acepta los viejos 044/045 y el 1 de celular). +1: 10 dígitos (acepta el 1 inicial).
 */
// REQ-11680: lada del celular en E.164 (selector con bandera, PR #1309)
export function aE164(iso: string, nacional: string): string | null {
  if (!esPaisLada(iso)) return null;
  const lada = LADAS[iso];
  let d = nacional.replace(/\D/g, "");
  if (iso === "MX" && /^(044|045)\d{10}$/.test(d)) d = d.slice(3);
  if (!CONSERVA_CERO.has(iso)) d = d.replace(/^0+/, "");
  if (iso === "MX") {
    if (/^1\d{10}$/.test(d)) d = d.slice(1);
    return d.length === 10 ? `+52${d}` : null;
  }
  if (lada === "1") {
    if (/^1\d{10}$/.test(d)) d = d.slice(1);
    return d.length === 10 ? `+1${d}` : null;
  }
  if (d.length < 4 || lada.length + d.length > 15) return null;
  return `+${lada}${d}`;
}

/** Ladas únicas, de la más larga a la más corta, para reconocer el país de un número con «+». */
const LADAS_UNICAS = [...new Set(Object.values(LADAS))].sort((a, b) => b.length - a.length || a.localeCompare(b));

/**
 * Número internacional («+52 618…», «0052 618…») → país y número nacional. Si la lada es compartida y el país actual
 * la usa, se queda el actual (p. ej. Canadá con +1). Sin «+» ni «00», o lada desconocida: null.
 */
export function separarTelefono(valor: string, isoActual?: string): { iso: string; nacional: string } | null {
  const t = valor.trim();
  const intl = t.startsWith("+") ? t.slice(1) : t.startsWith("00") ? t.slice(2) : null;
  if (intl === null) return null;
  const d = intl.replace(/\D/g, "");
  const lada = LADAS_UNICAS.find((l) => d.startsWith(l));
  if (!lada) return null;
  const iso = isoActual && LADAS[isoActual] === lada ? isoActual : PREFERIDO[lada] ?? Object.keys(LADAS).find((k) => LADAS[k] === lada)!;
  return { iso, nacional: d.slice(lada.length) };
}
