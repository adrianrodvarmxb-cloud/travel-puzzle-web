/**
 * REQ-11823: mientras un `d1 execute --file` (sync diario) importa, D1 rechaza toda consulta con «long-running
 * import» y la ficha sin caché daba 500. La sentencia rechazada no se ejecutó, así que repetirla es seguro.
 * shortcut: espera hasta ~5 s; si un import dura más, partir el SQL del sync en archivos chicos.
 */
const ESPERAS_MS = [500, 1500, 3000];
const EJECUTAN = new Set(['all', 'raw', 'run', 'first']);
const pausa = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function reintenta<T>(consulta: () => Promise<T>, espera: typeof pausa): Promise<T> {
    for (let i = 0; ; i++) {
        try {
            return await consulta();
        } catch (e) {
            if (i >= ESPERAS_MS.length || !String((e as Error)?.message).includes('long-running import')) throw e;
            await espera(ESPERAS_MS[i]);
        }
    }
}

function sentencia<S extends object>(stmt: S, espera: typeof pausa): S {
    return new Proxy(stmt, {
        get(target, prop) {
            const valor = Reflect.get(target, prop);
            if (typeof valor !== 'function') return valor;
            if (prop === 'bind') return (...a: unknown[]) => sentencia(valor.apply(target, a) as S, espera);
            if (EJECUTAN.has(String(prop))) return (...a: unknown[]) => reintenta(() => valor.apply(target, a), espera);
            return valor.bind(target);
        },
    });
}

/** El binding de D1 con reintento en cada sentencia preparada. */
export function conReintento<D extends { prepare(sql: string): object }>(db: D, espera = pausa): D {
    return new Proxy(db, {
        get(target, prop) {
            const valor = Reflect.get(target, prop);
            if (typeof valor !== 'function') return valor;
            if (prop === 'prepare') return (sql: string) => sentencia(target.prepare(sql), espera);
            return valor.bind(target);
        },
    });
}
