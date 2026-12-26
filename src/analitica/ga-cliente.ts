import { esUrlPrivada } from "./lib/decision";
import { CONSENTIMIENTO_GOOGLE, GA_MEASUREMENT_ID, configGa, grupoContenido } from "./lib/ga";

type Gtag = (...args: unknown[]) => void;
export type VentanaGa = Window & { dataLayer?: unknown[]; gtag?: Gtag };

/**
 * REQ-11313: carga gtag.js una sola vez (I/O del navegador). Quien llama ya decidió con `debeCargarGa` (lib pura).
 * Recibe la ventana y el documento por parámetro (DIP) para poder probarlo.
 */
export function cargarGa(w: VentanaGa, doc: Document, path: string): void {
  if (w.gtag || esUrlPrivada(w.location?.href ?? path)) return; // REQ-12263
  w.dataLayer = w.dataLayer || [];
  // gtag.js necesita el objeto `arguments`, no un arreglo.
  // eslint-disable-next-line prefer-rest-params
  w.gtag = function gtag() { w.dataLayer!.push(arguments); };
  w.gtag("consent", "default", CONSENTIMIENTO_GOOGLE);
  w.gtag("js", new Date());
  const privado = doc.referrer && esUrlPrivada(doc.referrer); // REQ-12263
  w.gtag("config", GA_MEASUREMENT_ID, { ...configGa(path), ...(privado && { page_referrer: new URL(doc.referrer).origin }) });
  const s = doc.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  doc.head.appendChild(s);
  // REQ-11750: el botón vive en un componente de servidor; un solo oyente aquí mide solo a quien ya aceptó cookies.
  doc.addEventListener("click", (e) => {
    if (!(e.target as Element).closest('a[href^="https://www.linkedin.com/sharing/"]')) return;
    const { pathname } = w.location;
    w.gtag?.("event", "share_linkedin", { content_group: grupoContenido(pathname), page_path: pathname });
  });
}

// REQ-11313: al cambiar de página dentro del sitio, actualiza el pilar (content_group) de lo que se mide.
export function actualizarGrupo(w: VentanaGa, path: string): void {
  (w as unknown as Record<string, boolean>)[`ga-disable-${GA_MEASUREMENT_ID}`] = esUrlPrivada(w.location?.href ?? path); // REQ-12263
  w.gtag?.("set", { content_group: configGa(path).content_group });
}
