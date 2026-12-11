/**
 * REQ-11113: revisión de un sitio publicado: toda URL de sus sitemaps responde 200 sin redirección, no lleva noindex
 * (meta robots/googlebot o X-Robots-Tag) y su canónica es ella misma. Una ficha con noindex (antes las de FREETOUR, REQ-831; hoy indexables, REQ-11197)
 * que se cuele en un sitemap sale como problema. Puro: el I/O está en src/scripts/sitemaps-revisar.ts.
 */
const unescapeXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

// REQ-11113
export function sitemapLocs(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => unescapeXml(m[1]));
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1] ?? null;
const tags = (html: string, el: string) => [...html.matchAll(new RegExp(`<${el}\\b[^>]*>`, "gi"))].map((m) => m[0]);

export interface PageCheck { url: string; status: number; xRobotsTag: string | null; html: string }

// REQ-11113
export function pageProblems({ url, status, xRobotsTag, html }: PageCheck): string[] {
  if (status !== 200) return [`responde ${status}`];
  const out: string[] = [];
  const metaNoindex = tags(html, "meta").some((t) => /^(robots|googlebot)$/i.test(attr(t, "name") ?? "") && /noindex/i.test(attr(t, "content") ?? ""));
  if (metaNoindex) out.push("noindex (meta robots)");
  if (xRobotsTag && /noindex/i.test(xRobotsTag)) out.push("noindex (X-Robots-Tag)");
  const canonical = tags(html, "link").find((t) => (attr(t, "rel") ?? "").toLowerCase() === "canonical");
  const href = canonical ? attr(canonical, "href") : null;
  if (!href) out.push("sin canónica");
  else if (unescapeXml(href) !== url) out.push(`canónica distinta: ${unescapeXml(href)}`);
  return out;
}
