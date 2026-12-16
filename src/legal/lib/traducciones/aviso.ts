/**
 * REQ-10802 · §J del dictamen del abogado (19-11-2026, punto 18): aviso de traducción de cortesía, al inicio y al pie
 * de cada versión en/pt/fr/de/it de Términos, Privacidad y Cookies, adaptado a cada idioma. Puro.
 */
import type { DocumentoLegal, IdiomaTraducido } from "./tipos";

/** Texto literal del dictamen (punto 18). Es la fuente de las cinco versiones. */
export const AVISO_J_ES =
  "Aviso legal: Esta traducción se proporciona únicamente para comodidad informativa del usuario. La versión jurídicamente vinculante es la redactada en idioma español, la cual prevalecerá en caso de cualquier discrepancia o diferencia de interpretación, rigiéndose por las leyes federales de los Estados Unidos Mexicanos.";

// REQ-10802
export const AVISO_J: Record<IdiomaTraducido, string> = {
  en: "Legal notice: This translation is provided solely for the user's informational convenience. The legally binding version is the one written in Spanish, which shall prevail in the event of any discrepancy or difference in interpretation, and is governed by the federal laws of the United Mexican States.",
  pt: "Aviso legal: Esta tradução é fornecida exclusivamente para conveniência informativa do usuário. A versão juridicamente vinculante é a redigida em língua espanhola, que prevalecerá em caso de qualquer discrepância ou diferença de interpretação, regendo-se pelas leis federais dos Estados Unidos Mexicanos.",
  fr: "Avis juridique : la présente traduction est fournie uniquement pour la commodité informative de l'utilisateur. La version juridiquement contraignante est celle rédigée en langue espagnole, qui prévaudra en cas de divergence ou de différence d'interprétation, et qui est régie par les lois fédérales des États-Unis mexicains.",
  de: "Rechtlicher Hinweis: Diese Übersetzung wird ausschließlich zur Information und zur Erleichterung für den Nutzer bereitgestellt. Rechtsverbindlich ist die in spanischer Sprache verfasste Fassung; sie hat bei Abweichungen oder unterschiedlicher Auslegung Vorrang und unterliegt den Bundesgesetzen der Vereinigten Mexikanischen Staaten.",
  it: "Avviso legale: la presente traduzione è fornita esclusivamente per comodità informativa dell'utente. La versione giuridicamente vincolante è quella redatta in lingua spagnola, che prevarrà in caso di qualsiasi discrepanza o differenza di interpretazione ed è disciplinata dalle leggi federali degli Stati Uniti Messicani.",
};

/** Enlace a la versión en español (la que obliga), junto al aviso. */
export const ENLACE_ESPANOL: Record<IdiomaTraducido, string> = {
  en: "Read the Spanish version (legally binding)",
  pt: "Ler a versão em espanhol (juridicamente vinculante)",
  fr: "Lire la version espagnole (juridiquement contraignante)",
  de: "Spanische Fassung lesen (rechtsverbindlich)",
  it: "Leggi la versione in spagnolo (giuridicamente vincolante)",
};

export interface TitulosDoc { title: string; description: string }

// REQ-10802: título (H1 y <title>) y descripción de cada documento traducido.
export const TITULOS: Record<IdiomaTraducido, Record<DocumentoLegal, TitulosDoc>> = {
  en: {
    terminos: { title: "Terms and conditions", description: "Terms and conditions of use of travelpuzzle.com.mx and of the tours offered by Travel Puzzle (courtesy translation)." },
    privacidad: { title: "Comprehensive privacy notice", description: "Travel Puzzle's comprehensive privacy notice: what data we use, why, and how to exercise your ARCO rights (courtesy translation)." },
    cookies: { title: "Cookie policy", description: "Which cookies Travel Puzzle uses, what they are for and how to disable them (courtesy translation)." },
  },
  pt: {
    terminos: { title: "Termos e condições", description: "Termos e condições de uso de travelpuzzle.com.mx e dos tours oferecidos pela Travel Puzzle (tradução de cortesia)." },
    privacidad: { title: "Aviso de privacidade integral", description: "Aviso de privacidade integral da Travel Puzzle: quais dados usamos, para quê e como exercer seus direitos ARCO (tradução de cortesia)." },
    cookies: { title: "Política de cookies", description: "Quais cookies a Travel Puzzle usa, para que servem e como desativá-los (tradução de cortesia)." },
  },
  fr: {
    terminos: { title: "Conditions générales", description: "Conditions générales d'utilisation de travelpuzzle.com.mx et des tours proposés par Travel Puzzle (traduction de courtoisie)." },
    privacidad: { title: "Avis de confidentialité intégral", description: "Avis de confidentialité intégral de Travel Puzzle : quelles données nous utilisons, pourquoi et comment exercer vos droits ARCO (traduction de courtoisie)." },
    cookies: { title: "Politique relative aux cookies", description: "Quels cookies Travel Puzzle utilise, à quoi ils servent et comment les désactiver (traduction de courtoisie)." },
  },
  de: {
    terminos: { title: "Allgemeine Geschäftsbedingungen", description: "Nutzungsbedingungen von travelpuzzle.com.mx und der von Travel Puzzle angebotenen Touren (Übersetzung aus Gefälligkeit)." },
    privacidad: { title: "Umfassender Datenschutzhinweis", description: "Umfassender Datenschutzhinweis von Travel Puzzle: welche Daten wir verwenden, wofür und wie Sie Ihre ARCO-Rechte ausüben (Übersetzung aus Gefälligkeit)." },
    cookies: { title: "Cookie-Richtlinie", description: "Welche Cookies Travel Puzzle verwendet, wofür sie dienen und wie Sie sie deaktivieren (Übersetzung aus Gefälligkeit)." },
  },
  it: {
    terminos: { title: "Termini e condizioni", description: "Termini e condizioni d'uso di travelpuzzle.com.mx e dei tour offerti da Travel Puzzle (traduzione di cortesia)." },
    privacidad: { title: "Informativa sulla privacy integrale", description: "Informativa sulla privacy integrale di Travel Puzzle: quali dati usiamo, per quali finalità e come esercitare i diritti ARCO (traduzione di cortesia)." },
    cookies: { title: "Informativa sui cookie", description: "Quali cookie usa Travel Puzzle, a cosa servono e come disattivarli (traduzione di cortesia)." },
  },
};
