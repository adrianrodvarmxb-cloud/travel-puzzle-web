import { eventoEmbudo, ubicacionSegura } from "./lib/embudo";
import { CONSENTIMIENTO_GOOGLE, GA_MEASUREMENT_ID, configGa, grupoContenido } from "./lib/ga";

type Gtag = (...args: unknown[]) => void;
export type VentanaGa = Window & { dataLayer?: unknown[]; gtag?: Gtag };

/**
 * REQ-11313: carga gtag.js una sola vez (I/O del navegador). Quien llama ya decidió con `debeCargarGa` (lib pura).
 * Recibe la ventana y el documento por parámetro (DIP) para poder probarlo.
 */
export function cargarGa(w: VentanaGa, doc: Document, path: string): void {
  if (w.gtag) return;
  w.dataLayer = w.dataLayer || [];
  // gtag.js necesita el objeto `arguments`, no un arreglo.
  // eslint-disable-next-line prefer-rest-params
  w.gtag = function gtag() { w.dataLayer!.push(arguments); };
  w.gtag("consent", "default", CONSENTIMIENTO_GOOGLE);
  w.gtag("js", new Date());
  const ref = doc.referrer;
  w.gtag("config", GA_MEASUREMENT_ID, { ...configGa(path), page_location: ubicacionSegura(w.location.href), ...(ref ? { page_referrer: ubicacionSegura(ref) } : {}) });
  medirNavegacion(w, doc);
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
  w.gtag?.("set", { content_group: configGa(path).content_group });
}

// REQ-11896, REQ-11897: en cada cambio de página fija la dirección sin datos privados y manda el paso del embudo.
// Se instala antes de cargar gtag.js: así corre antes que su propio oyente del historial.
function medirNavegacion(w: VentanaGa, doc: Document): void {
  let ultimo = "";
  const medir = () => {
    const { href, pathname, search } = w.location;
    w.gtag?.("set", { page_location: ubicacionSegura(href) });
    // Solo en la página de éxito: al salir, el DOM puede ser todavía el anterior y contaría otro pago.
    const paso = eventoEmbudo(pathname, search) ?? (pathname.endsWith("/pago/exito") ? doc.querySelector("[data-embudo]")?.getAttribute("data-embudo") : null);
    const clave = `${paso} ${pathname} ${new URLSearchParams(search).get("search")}`;
    if (paso && clave !== ultimo) w.gtag?.("event", paso);
    ultimo = clave;
  };
  for (const metodo of ["pushState", "replaceState"] as const) {
    const original = w.history[metodo].bind(w.history);
    w.history[metodo] = (...args: Parameters<History["pushState"]>) => { original(...args); medir(); };
  }
  w.addEventListener("popstate", medir);
  medir();
}
