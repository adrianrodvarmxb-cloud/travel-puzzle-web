/** Envío de correos con la API de Resend (https://resend.com/docs/api-reference/emails/send-email). */
export interface OutgoingEmail {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  /** REQ-1294: copias y cabeceras (In-Reply-To) opcionales; los usos actuales no cambian. */
  cc?: string[];
  headers?: Record<string, string>;
  /** Adjuntos en base64 (p. ej. la invitación de calendario). */
  attachments?: { filename: string; content: string; contentType?: string }[];
  /** REQ-11053: Resend no repite el envío con la misma llave durante 24 h. */
  idempotencyKey?: string;
}

export async function sendEmail(
  { apiKey, fetch }: { apiKey: string; fetch: (url: string, init: RequestInit) => Promise<Response> },
  email: OutgoingEmail
): Promise<string> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", ...(email.idempotencyKey && { "Idempotency-Key": email.idempotencyKey }) }, // REQ-11053
    body: JSON.stringify({
      from: email.from,
      to: [email.to],
      subject: email.subject,
      ...(email.html && { html: email.html }),
      text: email.text,
      ...(email.replyTo && { reply_to: email.replyTo }),
      ...(email.cc?.length && { cc: email.cc }),
      ...(email.headers && { headers: email.headers }),
      ...(email.attachments?.length && {
        attachments: email.attachments.map((a) => ({ filename: a.filename, content: a.content, ...(a.contentType && { content_type: a.contentType }) })),
      }),
    }),
  });
  const json = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
  if (!res.ok || !json?.id) throw new Error(`Resend ${res.status}: ${json?.message ?? "sin detalle"}`);
  return json.id;
}
