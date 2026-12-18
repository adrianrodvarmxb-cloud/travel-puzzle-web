/** Rutas y etiquetas de la sección legal. Los textos legales solo existen en español (gate 3). */
export const LEGAL_PATHS = { terms: "/terminos", privacy: "/privacidad" } as const;

const ES = {
  terms: "Términos y condiciones",
  privacy: "Aviso de privacidad",
  updated: "Última actualización",
  spanishOnly: "",
  simplifiedTitle: "Aviso de privacidad simplificado",
  formNotice: "Al continuar aceptas los",
  and: "y el",
};

const EN: typeof ES = {
  terms: "Terms and conditions",
  privacy: "Privacy notice",
  updated: "Last updated",
  spanishOnly: "Legal documents are available in Spanish, which is the version that applies.",
  simplifiedTitle: "Simplified privacy notice",
  formNotice: "By continuing you accept the",
  and: "and the",
};

// REQ-11427 REQ-11527: nombres de los documentos en cada idioma (ya existen sus traducciones de cortesía con §J, REQ-10802).
const OTROS: Record<string, typeof ES> = {
  pt: { ...EN, terms: "Termos e condições", privacy: "Aviso de privacidade", updated: "Última atualização", simplifiedTitle: "Aviso de privacidade simplificado", formNotice: "Ao continuar, você aceita os", and: "e o" },
  fr: { ...EN, terms: "Conditions générales", privacy: "Avis de confidentialité", updated: "Dernière mise à jour", simplifiedTitle: "Avis de confidentialité simplifié", formNotice: "En continuant, vous acceptez les", and: "et" },
  de: { ...EN, terms: "Allgemeine Geschäftsbedingungen", privacy: "Datenschutzhinweis", updated: "Zuletzt aktualisiert", simplifiedTitle: "Vereinfachter Datenschutzhinweis", formNotice: "Indem Sie fortfahren, akzeptieren Sie die", and: "und den" },
  it: { ...EN, terms: "Termini e condizioni", privacy: "Informativa sulla privacy", updated: "Ultimo aggiornamento", simplifiedTitle: "Informativa sulla privacy semplificata", formNotice: "Continuando accetti i", and: "e" },
};

export function legalLabels(lang: string): typeof ES {
  return lang === "es" ? ES : OTROS[lang] ?? EN;
}
