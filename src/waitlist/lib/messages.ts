/**
 * REQ-11408 · Textos del formulario «Avísame si se libera» según la respuesta de /api/lista-espera. Puro.
 * El copy solo promete lo que existe: WhatsApp solo si el formulario lo ofreció y el cliente lo aceptó.
 */
export type WaitlistUiState = { tone: "ok" | "info" | "error"; text: string };

// REQ-11408
export function waitlistMessage(status: number, body: { status?: string; error?: string } | null, conWhatsapp: boolean): WaitlistUiState {
  const canal = conWhatsapp ? "por correo y por WhatsApp" : "por correo";
  if (status === 201 || (status === 200 && body?.status === "created"))
    return { tone: "ok", text: `Listo, ya estás en la lista. Si se libera un lugar para tu grupo te avisamos ${canal}, en orden de llegada, y tendrás 2 horas para reservar con el enlace que te mandemos.` };
  if (status === 200 && body?.status === "duplicate") return { tone: "info", text: "Ya estabas en la lista para esta fecha con ese correo. Te avisamos en cuanto se libere un lugar." };
  if (body?.error === "has_seats") return { tone: "info", text: "¡Se acaba de liberar lugar para tu grupo! Recarga la página para reservarlo." };
  if (body?.error === "closed") return { tone: "error", text: "Esta fecha ya pasó; elige otra en la ficha del tour." };
  if (body?.error === "whatsapp") return { tone: "error", text: "Revisa tu número de WhatsApp (con lada)." };
  if (body?.error === "invalid") return { tone: "error", text: "Revisa tu nombre y tu correo." };
  return { tone: "error", text: "No pudimos anotarte en este momento. Intenta de nuevo en unos minutos." };
}

/** ¿El evento está lleno para mostrar la lista en lugar del formulario de reserva? */
// REQ-11408
export function eventIsFull(ev: { isAvailable: boolean; availableAdultPlaces: number } | undefined | null): boolean {
  return !!ev && (!ev.isAvailable || ev.availableAdultPlaces < 1);
}

/** Encabezado del paso de reserva: con la fecha llena (lista de espera encendida) no invita a reservar. */
// REQ-12297
export function encabezadoReserva(llena: boolean, bookingsEnabled: boolean): { status: string; title: string; subtitle: string } {
  if (llena) return { status: "Fecha llena", title: "Avísame si se libera", subtitle: "Déjanos tus datos y te avisamos por orden de llegada." };
  return { status: bookingsEnabled ? "Estás por reservar" : "Reservas en línea muy pronto", title: "Aparta tu lugar", subtitle: "Confirma las personas y tus datos; te mandamos todo por correo." };
}
