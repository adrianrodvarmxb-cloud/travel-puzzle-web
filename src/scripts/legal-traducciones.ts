/**
 * REQ-10802 · Revisa si las traducciones de cortesía de Términos, Privacidad y Cookies siguen al día con el español.
 * Uso: npx tsx src/scripts/legal-traducciones.ts
 * Una traducción vieja no se publica (el sitio muestra el español); este script dice cuáles rehacer y la huella nueva.
 */
import { TERMINOS } from "@/legal/lib/terminos";
import { PRIVACIDAD_INTEGRAL } from "@/legal/lib/privacidad";
import { politicaCookiesVigente } from "@/legal/lib/cookies";
import { huella, traduccionesViejas } from "@/legal/lib/traducciones";
import { EN } from "@/legal/lib/traducciones/en";
import { PT } from "@/legal/lib/traducciones/pt";
import { FR } from "@/legal/lib/traducciones/fr";
import { DE } from "@/legal/lib/traducciones/de";
import { IT } from "@/legal/lib/traducciones/it";

const espanol = { terminos: TERMINOS, privacidad: PRIVACIDAD_INTEGRAL, cookies: politicaCookiesVigente(new Date().toISOString().slice(0, 10))?.texto ?? "" };
const viejas = traduccionesViejas(espanol, { en: EN, pt: PT, fr: FR, de: DE, it: IT });
for (const [doc, texto] of Object.entries(espanol)) console.log(`${doc}: huella del español vigente ${huella(texto)}`);
if (viejas.length === 0) console.log("Las 15 traducciones están al día.");
else {
  console.log(`Traducciones viejas (se muestra el español hasta rehacerlas): ${viejas.join(", ")}`);
  process.exitCode = 1;
}
