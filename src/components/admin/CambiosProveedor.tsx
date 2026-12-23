import { accionesDe, ETIQUETA_TIPO } from '@/proveedores/lib/cambios-propuesta';
import { codigoCambio, cambioPct } from '@/proveedores/lib/cambios-regla';
import { lineaConcepto, lineaPrecio, type CambioPrecio, type planPrecios } from '@/proveedores/lib/tarifas';
import type { FilaCambio } from '@/proveedores/cambios-repo';
import { CambioControl } from './CambioControl';
import { TarifaViajeSelector, type ViajeElegible } from './TarifaViajeSelector';

// Componente de servidor con idioma y zona fijos: la fecha sale igual siempre.
const dia = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('es-MX', { dateStyle: 'long', timeZone: 'UTC' }) : 'sin fecha');
const ESTADO = (c: FilaCambio): string =>
    c.estado === 'por_autorizar' ? 'Necesita autorización: pasa del 20 %'
        : c.estado === 'propuesta' ? 'Propuesta'
            : c.estado === 'aplicado' ? (c.tipo === 'precio' ? 'Aplicado' : 'Cargado en la ficha')
                : c.tipo === 'precio' ? `Listo: cambia el ${dia(c.desde)}` : 'Aprobado: falta cargarlo en la ficha';

/** REQ-10670, REQ-10684: cambios de proveedores sin API: lo que espera una decisión, lo que está listo y lo último aplicado. */
export function CambiosProveedor({ cambios, nombres, viajes, previas }: { cambios: FilaCambio[]; nombres: Map<string, string>; viajes: Map<string, ViajeElegible[]>; previas: Map<string, ReturnType<typeof planPrecios> | null> }) {
    return (
        <section aria-labelledby="cambios-proveedor" className="mt-12">
            <h2 id="cambios-proveedor" className="font-display text-2xl font-bold text-white">Cambios de proveedores sin API</h2>
            <ul className="mt-6 space-y-4">
                {cambios.map((c) => {
                    const acciones = accionesDe(c);
                    const previa = previas.get(c.id);
                    const precios: CambioPrecio[] | null = c.precios ? JSON.parse(c.precios) : previa?.ok ? previa.cambios : null;
                    const pct = c.netoAntes && c.netoNuevo ? Math.round(cambioPct(c.netoAntes, c.netoNuevo) * 10) / 10 : null;
                    return (
                        <li key={c.id} className="rounded-2xl border border-white/10 bg-white/5 p-5 text-base text-[#D5DCEE]">
                            <p className="text-sm text-[#B9C6EA]">{codigoCambio(c.numero)} · {ETIQUETA_TIPO[c.tipo]} · {ESTADO(c)}</p>
                            <h3 className="mt-1 text-lg font-semibold text-white">{nombres.get(c.proveedorId) ?? c.proveedorId}, {c.producto}</h3>
                            {c.tipo === 'precio' && c.netoNuevo != null && (
                                <p className="mt-1">Neto{c.concepto ? ` de ${lineaConcepto({ concepto: c.concepto, nombre: c.nombre ?? undefined, netoAntes: c.netoAntes ?? undefined, netoNuevo: c.netoNuevo }, c.moneda)}` : ` nuevo: ${c.netoNuevo} ${c.moneda}`}{pct != null && ` (${pct > 0 ? '+' : ''}${pct} %)`}, desde el {dia(c.desde)}</p>
                            )}
                            {precios && <p className="mt-1 text-white">Precio en la página, {precios.map(lineaPrecio).join('; ')} {c.moneda}</p>}
                            {c.tipo !== 'precio' && <p className="mt-2 max-w-prose whitespace-pre-wrap">{c.texto}</p>}
                            {c.tipo === 'precio' && c.motivo && c.estado === 'propuesta' && <p className="mt-1 text-[#FFCF70]">No se aplica sola: {c.motivo}.</p>}
                            {previa && !previa.ok && <p className="mt-1 text-[#FFCF70]">No se puede calcular: {previa.motivo}.</p>}
                            {c.autorizadoPor && <p className="mt-1 text-sm">Autorizó {c.autorizadoPor}</p>}
                            {acciones.includes('ligar') && <TarifaViajeSelector id={String(c.numero)} api="/api/admin/cambios" boton="Guardar viaje" viajes={viajes.get(c.proveedorId) ?? []} tripId={c.tripId} optionId={c.optionId} />}
                            <CambioControl numero={c.numero} acciones={acciones.filter((a) => a !== 'ligar' && !(a === 'autorizar' && previa && !previa.ok))} texto={c.tipo !== 'precio'} />
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
