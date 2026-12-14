/** REQ-10802: forma de las traducciones de cortesía de los textos legales. */
export type DocumentoLegal = "terminos" | "privacidad" | "cookies";
export type IdiomaTraducido = "en" | "pt" | "fr" | "de" | "it";
export interface TextoTraducido {
  /** Huella del texto en español del que salió (huella.ts). */
  fuente: string;
  texto: string;
}
export type TraduccionesIdioma = Record<DocumentoLegal, TextoTraducido>;
