/** REQ-11075: copy del bloque «Entra para reservar» (cuenta obligatoria para reservar en línea), en los idiomas del sitio. */
export interface LoginToBookCopy { title: string; body: string; google: string; email: string; note: string }

export const LOGIN_TO_BOOK: Record<"es" | "en" | "pt" | "fr" | "de" | "it", LoginToBookCopy> = {
  es: { title: "Entra para reservar", body: "Confirmamos tu correo para enviarte la reserva y que la veas en «Mis reservas». Al entrar regresas aquí.", google: "Entrar con Google", email: "Recibir un enlace en mi correo", note: "Sin contraseñas." },
  en: { title: "Sign in to book", body: "We confirm your email so we can send you the booking and you can see it in «My bookings». You come back here after signing in.", google: "Continue with Google", email: "Email me a sign-in link", note: "No passwords." },
  pt: { title: "Entre para reservar", body: "Confirmamos seu e-mail para enviar a reserva e você vê-la em «Minhas reservas». Ao entrar, você volta aqui.", google: "Entrar com Google", email: "Receber um link no meu e-mail", note: "Sem senhas." },
  fr: { title: "Connectez-vous pour réserver", body: "Nous confirmons votre e-mail pour vous envoyer la réservation et la retrouver dans « Mes réservations ». Après la connexion, vous revenez ici.", google: "Continuer avec Google", email: "Recevoir un lien par e-mail", note: "Sans mot de passe." },
  de: { title: "Zum Buchen anmelden", body: "Wir bestätigen Ihre E-Mail, um Ihnen die Buchung zu senden; Sie finden sie unter „Meine Buchungen“. Nach der Anmeldung kommen Sie hierher zurück.", google: "Mit Google fortfahren", email: "Anmeldelink per E-Mail erhalten", note: "Ohne Passwort." },
  it: { title: "Accedi per prenotare", body: "Confermiamo la tua e-mail per inviarti la prenotazione e vederla in «Le mie prenotazioni». Dopo l’accesso torni qui.", google: "Continua con Google", email: "Ricevi un link via e-mail", note: "Senza password." },
};

// REQ-11075
export function loginToBookCopy(lang: string | null | undefined): LoginToBookCopy {
  return (LOGIN_TO_BOOK as Record<string, LoginToBookCopy>)[lang ?? "es"] ?? LOGIN_TO_BOOK.es;
}
