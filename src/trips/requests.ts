/** Solicitudes de cotización (gate M): validar contra el viaje, guardar y avisar. Dependencias por parámetro. */
import { porGrupo } from "./lib/pricing";
import { isDateOpen, availableTimes, estimateFor, requestRef, guardarConFolioUnico } from "./lib/request";
import { hasChildRule } from "./lib/minors";
import { guardianRecord } from "./lib/guardian";
import type { DayAvailability } from "./lib/day-price";
import { buildRequestCustomerEmail, buildRequestTeamEmail } from "./lib/request-email";
import { formatMoney, priceDisplay, type FxRates } from "./lib/money";
import type { RequestInput } from "./schemas/request";
import type { TripOption } from "./lib/pricing";
import { addonChoices, addonsLine, addonsTotal, pickedAddons, ADDONS_NOTE_PREFIX } from "./lib/addon-pick";

interface PublicTrip {
  id: string; code: string; titleEs: string; kind: string; currency: "MXN" | "USD" | "EUR"; minNoticeHours: number; path: string;
  options: TripOption[]; availability: DayAvailability & { slots: { time: string; capacity: number | null }[] };
  /** REQ-11962: la nota del precio dice si es por grupo privado. */
  priceNote?: string | null;
  /** REQ-11224: adicionales del proveedor (precio público). */
  extras?: unknown;
}
type Mail = { to: string; subject: string; html: string; text: string };

export interface RequestDeps {
  now: Date; random: () => string; siteUrl: string; whatsapp?: string;
  /** REQ-11226: FICHA_ADDONS_ENABLED ("panel"/"panel-preview") ya resuelta para esta petición; apagada, los adicionales elegidos se ignoran. */
  addonsEnabled?: boolean;
  /** REQ-11458: tipo de cambio del día para el estimado en pesos finales + moneda del proveedor; sin él, la moneda del viaje. */
  fx?: () => Promise<FxRates | null>;
  /** Solo viajes publicados. */
  findTrip(id: string): Promise<PublicTrip | null>;
  save(row: Record<string, unknown>): Promise<void>;
  sendCustomer(m: Mail): Promise<unknown>;
  sendTeam(m: Omit<Mail, "to">): Promise<unknown>;
}

/** REQ-11458 (PO, 17 dic 2026): el estimado del correo en pesos finales con la moneda del proveedor al lado. */
async function estimateText(est: number, currency: PublicTrip["currency"], lang: string, d: Pick<RequestDeps, "fx">): Promise<string> {
  const rates = d.fx ? await d.fx().catch(() => null) : null;
  const pd = rates ? priceDisplay(est, currency, rates, lang) : null;
  if (!pd) return formatMoney(est, currency, lang);
  return pd.original ? `${pd.main} (${pd.original})` : pd.main;
}

const paxText = (r: RequestInput) =>
  [`${r.adults} ${r.adults === 1 ? "adulto" : "adultos"}`, r.children ? `${r.children} ${r.children === 1 ? "niño" : "niños"} (${r.childAges.join(", ")})` : "", r.infants ? `${r.infants} ${r.infants === 1 ? "infante" : "infantes"}` : ""].filter(Boolean).join(", ");

export async function submitRequest(r: RequestInput, d: RequestDeps): Promise<{ ok: true; ref: string } | { ok: false; error: string }> {
  const trip = await d.findTrip(r.tripId);
  if (!trip) return { ok: false, error: "Este viaje ya no está disponible." };

  let option: TripOption | null = null;
  let est: number | null = null;
  let picked: ReturnType<typeof pickedAddons> = [];
  let when: string;
  if (r.kind === "reserva") {
    if (!isDateOpen(r.date, trip.availability, trip.minNoticeHours, d.now)) return { ok: false, error: "Esa fecha no está disponible. Elige otra." };
    const times = availableTimes(r.date, trip.availability, trip.minNoticeHours, d.now);
    if (times.length && !times.includes(r.time)) return { ok: false, error: "Ese horario no está disponible." };
    option = trip.options.find((o) => o.id === r.optionId) ?? trip.options[0] ?? null;
    // REQ-11166: el rango de edad solo vale si el proveedor tiene tarifa de niño; sin ella, el menor paga como adulto.
    if (option && hasChildRule(option) && r.childAges.some((a) => a < option!.childAgeMin || a > option!.childAgeMax)) {
      return { ok: false, error: `Los niños de esta opción son de ${option.childAgeMin} a ${option.childAgeMax} años; los mayores cuentan como adultos.` };
    }
    est = estimateFor(option, r, r.date, trip.availability, porGrupo(trip.priceNote)); // REQ-11962
    // REQ-3454
    // REQ-11224: los adicionales elegidos (solo con la bandera) se validan contra el viaje y suman al estimado con su precio público.
    if (d.addonsEnabled && r.addonIds.length) {
      picked = pickedAddons(addonChoices(trip.extras, { date: r.date }).choices, r.addonIds);
      if (est !== null) est += addonsTotal(picked, r);
    }
    when = r.time ? `${r.date} · ${r.time}` : r.date;
  } else {
    when = `${r.startDate} → ${r.endDate} · ${r.serviceType === "private" ? "Privado" : "En grupo"}`;
  }


  // REQ-11410: con un menor, la confirmación del padre, madre o tutor va con la solicitud (texto, idioma, canal y hora).
  const guardian = guardianRecord(r, { confirmed: r.guardian, lang: r.language, channel: "solicitud", at: d.now });
  // REQ-11225: la línea de adicionales va a las notas internas (el equipo la ve en el panel; Mila lee solo esa línea).
  const addons = picked.length ? addonsLine(picked, (n) => formatMoney(n, trip.currency, "es")) : null;
  // REQ-11654: con folio repetido se guarda con otro.
  const ref = await guardarConFolioUnico(() => requestRef(d.now, d.random()), (ref) => d.save({
    ref, tripId: trip.id, tripCode: trip.code, tripTitle: trip.titleEs, kind: r.kind, status: "new",
    date: r.kind === "reserva" ? r.date : r.startDate, endDate: r.kind === "personalizado" ? r.endDate : null, time: r.kind === "reserva" ? r.time : "",
    serviceType: r.kind === "personalizado" ? r.serviceType : option?.mode ?? null, optionId: option?.id ?? null, optionName: option?.name ?? null,
    adults: r.adults, children: r.children, infants: r.infants, childAges: r.childAges,
    firstName: r.firstName, lastName: r.lastName, email: r.email, phone: r.phone, hotel: r.hotel, comments: r.comments, language: r.language,
    estimate: est, currency: trip.currency, consent: true,
    ...(addons ? { notes: `${ADDONS_NOTE_PREFIX}${addons}` } : {}),
    ...(guardian ? { minorGuardian: guardian } : {}),
  }));

  const site = d.siteUrl.replace(/\/+$/, "");
  const summary = {
    ref, tripTitle: trip.titleEs, tripCode: trip.code, tripUrl: `${site}${trip.path}`, kind: r.kind, when, option: option?.name ?? null, pax: paxText(r),
    estimate: est !== null ? await estimateText(est, trip.currency, r.language, d) : null, addons, name: `${r.firstName} ${r.lastName}`, email: r.email, phone: r.phone,
    hotel: r.hotel, comments: r.comments, logoUrl: `${site}/brand/logo-tp-oscuro.png`, whatsapp: d.whatsapp, adminUrl: `${site}/admin/solicitudes`,
  };
  // Los correos nunca tumban la solicitud (ya quedó guardada).
  await Promise.all([
    d.sendCustomer({ to: r.email, ...buildRequestCustomerEmail(summary, r.language) }).catch((e) => console.error(`[solicitudes] correo al cliente ${ref}:`, (e as Error).message)),
    d.sendTeam(buildRequestTeamEmail(summary)).catch((e) => console.error(`[solicitudes] aviso al equipo ${ref}:`, (e as Error).message)),
  ]);
  return { ok: true, ref };
}
