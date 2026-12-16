/**
 * REQ-11363 (frente #1206; auditoría con API, hallazgo 3; LFPC 76 Bis V, NOM-010): antes de pagar, la línea «Al
 * continuar aceptas los Términos, el contrato de adhesión registrado ante Profeco y la política de cancelación de esta
 * opción», con enlaces a /terminos, /contrato-de-adhesion y /privacidad. Sin casilla obligatoria. Las rutas salen de
 * `LEGAL_PATHS` y `CONTRATO_PROFECO_PATH` (credenciales). Los textos legales solo existen en español: en los demás
 * idiomas la línea va en inglés y lo dice. Puro.
 */
import { LEGAL_PATHS } from "./labels";
import { CONTRATO_PROFECO_PATH } from "./credenciales-vista";

export interface LineaAceptacion {
  partes: ({ texto: string } | { texto: string; href: string })[];
}

const ES = { a: "Al continuar aceptas los ", t: "Términos", b: ", el ", c: "contrato de adhesión registrado ante Profeco", d: " y la política de cancelación de esta opción. Consulta el ", p: "aviso de privacidad", e: "." };
const EN = { a: "By continuing you accept the ", t: "Terms", b: ", the ", c: "consumer contract registered with Profeco", d: " and the cancellation policy of this option. See the ", p: "privacy notice", e: " (legal documents in Spanish)." };

// REQ-11363
export function lineaAceptacion(lang: string): LineaAceptacion {
  const x = lang === "es" ? ES : EN;
  return {
    partes: [
      { texto: x.a }, { texto: x.t, href: LEGAL_PATHS.terms }, { texto: x.b }, { texto: x.c, href: CONTRATO_PROFECO_PATH },
      { texto: x.d }, { texto: x.p, href: LEGAL_PATHS.privacy }, { texto: x.e },
    ],
  };
}
