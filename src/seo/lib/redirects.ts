// REQ-11098: redirecciones fijas de SEO que aplica next.config (sin I/O).
export type SeoRedirect = { source: string; destination: string; statusCode: 301 };

// REQ-11098: buscadores y herramientas piden /sitemap.xml por defecto; el índice vive en /sitemap-index.xml.
export function seoRedirectRules(): SeoRedirect[] {
  return [{ source: "/sitemap.xml", destination: "/sitemap-index.xml", statusCode: 301 }];
}
