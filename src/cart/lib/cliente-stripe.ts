const norm = (s: string) => s.trim().toLowerCase();

// REQ-11701 (PR 3b): la tarjeta guardada solo se rellena para la cuenta con sesión iniciada (Google o enlace al correo:
// correo verificado) y su propio correo. Con un correo escrito a mano nunca, porque cualquiera pagaría con la tarjeta de otro.
export function guardarTarjetaPara(i: {
  sesion: { userId: string; email: string } | null; emailSolicitud: string; customerGuardado: string | null;
}): { customer: string | null; userId: string | null } {
  if (!i.sesion || norm(i.sesion.email) !== norm(i.emailSolicitud)) return { customer: null, userId: null };
  const customer = i.customerGuardado && /^cus_[A-Za-z0-9]+$/.test(i.customerGuardado) ? i.customerGuardado : null;
  return { customer, userId: i.sesion.userId };
}
