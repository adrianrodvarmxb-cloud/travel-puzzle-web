import { META_DATASET_ID, rutaMedible } from "./lib/meta";

type Fbq = ((...args: unknown[]) => void) & { queue: IArguments[]; callMethod?: (...a: unknown[]) => void; loaded?: boolean; version?: string; push?: unknown; disablePushState?: boolean };
export type VentanaMeta = Window & { fbq?: Fbq; _fbq?: Fbq };
type Enviar = (url: string, cuerpo: string) => void;
type Permiso = () => string | null;

const enviarAlServidor: Enviar = (url, cuerpo) => {
  void fetch(url, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: cuerpo }).catch(() => {});
};

// REQ-11952: un evento sale por el píxel y por el servidor con el mismo identificador (Meta los cuenta una vez).
function medir(w: VentanaMeta, nombre: "PageView" | "Contact", permiso: Permiso, enviar: Enviar): void {
  const raw = permiso();
  if (!w.fbq || !raw?.startsWith("aceptadas") || !rutaMedible(w.location.pathname)) return;
  const id = w.crypto.randomUUID();
  w.fbq("track", nombre, {}, { eventID: id });
  enviar("/api/meta", JSON.stringify({ nombre, id, url: w.location.href, consentimiento: raw }));
}

export function medirPagina(w: VentanaMeta, permiso: Permiso, enviar: Enviar = enviarAlServidor): void {
  medir(w, "PageView", permiso, enviar);
}

// REQ-11952: carga el píxel una sola vez. Quien llama ya decidió con `debeMedirMeta`.
export function cargarMeta(w: VentanaMeta, doc: Document, permiso: Permiso, enviar: Enviar = enviarAlServidor): void {
  if (w.fbq || !rutaMedible(w.location.pathname)) return;
  const fbq = function () {
    // eslint-disable-next-line prefer-rest-params
    if (fbq.callMethod) fbq.callMethod(...(Array.from(arguments) as unknown[]));
    // eslint-disable-next-line prefer-rest-params
    else fbq.queue.push(arguments);
  } as unknown as Fbq;
  Object.assign(fbq, { queue: [], loaded: true, version: "2.0", push: fbq, disablePushState: true });
  w.fbq = w._fbq = fbq;
  // Sin autoConfig: el píxel no lee botones ni formularios de la página.
  fbq("set", "autoConfig", false, META_DATASET_ID);
  fbq("init", META_DATASET_ID);
  const s = doc.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  doc.head.appendChild(s);
  doc.addEventListener("click", (e) => {
    if ((e.target as Element).closest('a[href*="wa.me/"], a[href*="api.whatsapp.com/"]')) medir(w, "Contact", permiso, enviar);
  });
  medirPagina(w, permiso, enviar);
}
