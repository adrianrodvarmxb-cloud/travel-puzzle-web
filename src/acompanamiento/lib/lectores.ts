/** Puro · REQ-12533: cómo se detecta el cambio de fecha de cada proveedor y de dónde sale la fecha en cada API. */
import type { OctoBooking } from "@/octo/lib/schemas";
import { asArray, text, type XmlNode } from "@/tourcms/lib/xml";

/** «api»: la vigilancia diaria lo consulta. «correo»: llega por su correo y lo confirma el equipo (ola 2). */
export const COBERTURA: Readonly<Record<string, "api" | "correo">> = {
  tangol: "api", "big-bus-tours": "api", "extime-travel": "api",
  // shortcut: FREETOUR da estado y eventId, no la fecha; pasa a «api» si una respuesta real la trae.
  freetour: "correo",
  "destino-colombia": "correo", "exotic-escapes": "correo", "fantastica-china": "correo", "inca-world-peru": "correo", "turismo-asiatico": "correo", "jordan-experience": "correo",
};

const dia = (v: string | null | undefined): string | null => /^\d{4}-\d{2}-\d{2}/.exec(v?.trim() ?? "")?.[0] ?? null;

export const fechaDeOcto = (b: Pick<OctoBooking, "availability">): string | null => dia(b.availability?.localDateTimeStart);

export const fechaDeTourcms = (booking: XmlNode): string | null =>
  dia(text(asArray(((booking.components ?? {}) as XmlNode).component as XmlNode | XmlNode[])[0]?.start_date));
