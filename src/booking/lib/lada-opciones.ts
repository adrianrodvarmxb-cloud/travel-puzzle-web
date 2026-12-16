import { LADAS, banderaEmoji } from "./lada";
import { LADA_NOMBRES } from "./lada-nombres";

export interface OpcionLada { iso: string; lada: string; nombre: string; bandera: string }

/** Lista del selector en el idioma de la página (sin idioma conocido, español). Pura y en el mismo orden siempre. */
export function opcionesLada(lang: string): OpcionLada[] {
  const fuente = (LADA_NOMBRES as Record<string, string>)[lang] ?? LADA_NOMBRES.es;
  return fuente.split("|").map((par) => {
    const [iso, nombre] = par.split(":");
    return { iso, lada: LADAS[iso], nombre, bandera: banderaEmoji(iso) };
  });
}

const AVISO: Record<string, { mx: string; otro: string; pais: string }> = {
  es: { mx: "Escribe los 10 dígitos de tu celular.", otro: "Revisa el número de celular.", pais: "Código de país" },
  en: { mx: "Enter the 10 digits of your mobile number.", otro: "Check your mobile number.", pais: "Country code" },
  pt: { mx: "Digite os 10 dígitos do seu celular.", otro: "Verifique o número do celular.", pais: "Código do país" },
  fr: { mx: "Saisissez les 10 chiffres de votre portable.", otro: "Vérifiez votre numéro de portable.", pais: "Indicatif du pays" },
  de: { mx: "Geben Sie die 10 Ziffern Ihrer Handynummer ein.", otro: "Prüfen Sie Ihre Handynummer.", pais: "Ländervorwahl" },
  it: { mx: "Inserisci le 10 cifre del tuo cellulare.", otro: "Controlla il numero di cellulare.", pais: "Prefisso internazionale" },
};

/** Textos del campo: aviso si el número no es válido (México pide 10 dígitos) y la etiqueta del selector. */
export function textosLada(lang: string, iso: string): { aviso: string; pais: string } {
  const t = AVISO[lang] ?? AVISO.es;
  return { aviso: iso === "MX" ? t.mx : t.otro, pais: t.pais };
}
