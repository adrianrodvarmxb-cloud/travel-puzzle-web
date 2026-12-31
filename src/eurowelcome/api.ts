/**
 * REQ-11562 · Cliente de la API de Travelzee (Eurowelcome). Credenciales, fetch e idioma por parámetro.
 * Solo apunta al modo de DESARROLLO (apidev.travelzee.com), que según su documentación no toca datos reales.
 * Usuario y contraseña viven en los secretos EUROWELCOME_USER y EUROWELCOME_PASSWORD (los carga el PO); nunca en el repo.
 */
import { basicAuth, tokenDeLogin } from "./lib/flujo";

// shortcut: solo desarrollo; producción (api.travelzee.com) entra con acuerdo firmado y su OK.
export const TRAVELZEE_DEV_BASE = "https://apidev.travelzee.com";
// Producción: solo para comprobar el login del portal de agentes (que corre sobre esta API) y leer el catálogo; nunca canasta ni checkout.
export const TRAVELZEE_PROD_BASE = "https://api.travelzee.com";
export const TRAVELZEE_TIMEOUT_MS = 30_000;

export class TravelzeeError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "TravelzeeError";
  }
}

interface Deps {
  usuario: string;
  password: string;
  fetch: typeof fetch;
  idioma?: "en" | "es" | "pt";
  base?: string;
}

// REQ-11562
export function createTravelzeeApi({ usuario, password, fetch: fetchImpl, idioma = "es", base = TRAVELZEE_DEV_BASE }: Deps) {
  if (!usuario || !password) throw new Error("Faltan EUROWELCOME_USER o EUROWELCOME_PASSWORD");
  let token: string | null = null;

  async function raw(method: string, path: string, auth: string, body?: unknown): Promise<unknown> {
    let res: Response;
    try {
      res = await fetchImpl(`${base}${path}`, {
        method,
        headers: { Authorization: auth, "Accept-Language": idioma, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TRAVELZEE_TIMEOUT_MS),
      });
    } catch (e) {
      throw new TravelzeeError(`Travelzee sin respuesta: ${(e as Error).message}`, 0);
    }
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new TravelzeeError(`Travelzee respondió ${res.status} sin JSON`, res.status);
    }
  }

  async function call(method: string, path: string, body?: unknown): Promise<unknown> {
    if (!token) {
      const login = await raw("POST", "/login", basicAuth(usuario, password));
      token = tokenDeLogin(login);
      const msg = (login as { message?: unknown } | null)?.message;
      if (!token) throw new TravelzeeError(`Login rechazado por Travelzee${typeof msg === "string" ? `: ${msg.slice(0, 120)}` : ""}`, 401);
    }
    return raw(method, path, `Bearer ${token}`, body);
  }

  const seg = (s: string) => encodeURIComponent(s);
  return {
    actividades: () => call("GET", "/activities/"),
    detalle: (url: string) => call("GET", `/activities/${seg(url)}`),
    tarifas: (url: string) => call("GET", `/activities/${seg(url)}/rates`),
    agregarACanasta: (cuerpo: unknown) => call("POST", "/basket", cuerpo),
    canasta: (id: number) => call("GET", `/basket/${id}`),
    checkout: (cuerpo: unknown) => call("POST", "/checkout", cuerpo),
    reserva: (id: number) => call("GET", `/mybooking/${id}`),
    cancelar: (id: number) => call("DELETE", `/mybooking/${id}`),
  };
}
