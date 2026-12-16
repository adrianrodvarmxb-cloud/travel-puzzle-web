/**
 * Genera `src/booking/lib/lada-nombres.ts`: nombre de cada país de `LADAS` en los 6 idiomas del sitio, ya ordenado.
 * Se genera una vez con Node (Intl) para que el navegador no use Intl al pintar (INC-001).
 * Uso: npx tsx src/scripts/lada-nombres.ts
 */
import { writeFileSync } from "node:fs";
import { LADAS, PAISES_PRIMERO } from "../booking/lib/lada";

const IDIOMAS = ["es", "en", "pt", "fr", "de", "it"] as const;
/** Nombres que Intl no da como se dicen en el sitio. */
const AJUSTES: Partial<Record<(typeof IDIOMAS)[number], Record<string, string>>> = {
  es: { CI: "Costa de Marfil", PS: "Palestina" },
  en: { CI: "Ivory Coast", PS: "Palestine" },
  pt: { PS: "Palestina" },
  fr: { PS: "Palestine" },
  de: { CI: "Elfenbeinküste", PS: "Palästina" },
  it: { PS: "Palestina" },
};

const lineas: string[] = [];
for (const lang of IDIOMAS) {
  const dn = new Intl.DisplayNames([lang], { type: "region" });
  const nombre = (iso: string) => (AJUSTES[lang]?.[iso] ?? dn.of(iso) ?? iso).replace(/[|:]/g, " ");
  const resto = Object.keys(LADAS).filter((k) => !PAISES_PRIMERO.includes(k)).sort((a, b) => nombre(a).localeCompare(nombre(b), lang));
  const lista = [...PAISES_PRIMERO, ...resto].map((iso) => `${iso}:${nombre(iso)}`).join("|");
  lineas.push(`  ${lang}: ${JSON.stringify(lista)},`);
}

const out = `// Generado por src/scripts/lada-nombres.ts; no se edita a mano.
/** País:nombre en el orden de la lista (primero \`PAISES_PRIMERO\`, luego alfabético en cada idioma). */
export const LADA_NOMBRES = {
${lineas.join("\n")}
} as const;
`;
writeFileSync(new URL("../booking/lib/lada-nombres.ts", import.meta.url), out);
console.log("lada-nombres.ts listo:", Object.keys(LADAS).length, "países");
