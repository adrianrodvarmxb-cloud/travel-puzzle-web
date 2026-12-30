// REQ-11989/11992: fetch para pantallas; nunca lanza, así el botón no se queda cargando ni calla el fallo.
export async function pedir<T = Record<string, unknown>>(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: Partial<T> }> {
    const res = await fetch(url, init).catch(() => null);
    if (!res) return { ok: false, status: 0, data: {} };
    const data = (await res.json().catch(() => ({}))) as Partial<T>;
    return { ok: res.ok, status: res.status, data };
}

export const FALLO_GENERICO = 'No pudimos completarlo. Inténtalo de nuevo en unos minutos.';

// REQ-11991: solo un 400 es culpa de lo que se escribió.
export function errorDeFormulario(status: number, datoMal: string, muchos = 'Demasiados intentos. Espera un minuto.', generico = FALLO_GENERICO): string {
    if (status === 429) return muchos;
    return status === 400 ? datoMal : generico;
}
