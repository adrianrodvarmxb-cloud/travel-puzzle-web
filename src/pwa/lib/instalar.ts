/** REQ-12518: cuándo y con qué textos se ofrece instalar el sitio como app. Puro. */
export const COPY_INSTALAR = {
  es: { texto: "Instala Travel Puzzle en tu celular o computadora", boton: "Instalar app", ios: "Para instalar Travel Puzzle: toca Compartir y luego «Agregar a inicio»", cerrar: "Cerrar" },
  en: { texto: "Install Travel Puzzle on your phone or computer", boton: "Install app", ios: "To install Travel Puzzle: tap Share, then “Add to Home Screen”", cerrar: "Close" },
  pt: { texto: "Instale a Travel Puzzle no celular ou computador", boton: "Instalar app", ios: "Para instalar a Travel Puzzle: toque em Compartilhar e depois em “Adicionar à Tela de Início”", cerrar: "Fechar" },
  fr: { texto: "Installez Travel Puzzle sur votre téléphone ou ordinateur", boton: "Installer l’appli", ios: "Pour installer Travel Puzzle : touchez Partager puis « Sur l’écran d’accueil »", cerrar: "Fermer" },
  it: { texto: "Installa Travel Puzzle su telefono o computer", boton: "Installa app", ios: "Per installare Travel Puzzle: tocca Condividi e poi «Aggiungi alla schermata Home»", cerrar: "Chiudi" },
  de: { texto: "Travel Puzzle auf Handy oder Computer installieren", boton: "App installieren", ios: "So installierst du Travel Puzzle: auf Teilen tippen, dann „Zum Home-Bildschirm“", cerrar: "Schließen" },
};
export const textoInstalar = (lang: string) => COPY_INSTALAR[(lang in COPY_INSTALAR ? lang : "es") as keyof typeof COPY_INSTALAR];

// UX-12: no se interrumpe la compra (ni el panel).
const SIN_AVISO = /^(\/(en|pt|fr|it|de))?\/(reservar|reserva|arma-tu-viaje|admin)(\/|$)/;
export const rutaSinAviso = (ruta: string) => SIN_AVISO.test(ruta);

/** iPadOS se presenta como Mac; se distingue por la pantalla táctil. */
export const esIos = (ua: string, toques: number) => /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && toques > 1);

export function modoAviso(e: { ruta: string; instalada: boolean; descartado: boolean; cookiesAbierto: boolean; puedePedir: boolean; ios: boolean }): "boton" | "ios" | null {
  if (e.instalada || e.descartado || e.cookiesAbierto || rutaSinAviso(e.ruta)) return null;
  if (e.puedePedir) return "boton";
  return e.ios ? "ios" : null;
}
