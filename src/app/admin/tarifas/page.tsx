import { getPrisma } from '@/lib/prisma';
import { createTarifasRepo } from '@/proveedores/tarifa-repo';
import { dbDePrisma } from '@/proveedores/repository';
import { codigoAviso, lineaConcepto, lineaPrecio, type CambioConcepto } from '@/proveedores/lib/tarifas';
import { propuestasEncendido, proveedoresEncendido, tarifaDeps } from '@/proveedores/deps';
import { vistaPrevia } from '@/proveedores/tarifa';
import { createCambiosRepo } from '@/proveedores/cambios-repo';
import { planPrecios } from '@/proveedores/lib/tarifas';
import { CambiosProveedor } from '@/components/admin/CambiosProveedor';
import { TarifaAvisoControl } from '@/components/admin/TarifaAvisoControl';
import { TarifaViajeSelector, type ViajeElegible } from '@/components/admin/TarifaViajeSelector';

const ETIQUETA: Record<string, string> = { por_confirmar: 'Por confirmar', falta_fecha: 'Falta la fecha: pregunta en borradores', falta_monto: 'Sin monto claro', confirmado: 'Confirmado (cambia el día que rige)' };
const SIN_CONCEPTO = 'Falta a qué precio aplica: pregunta en borradores'; // REQ-11695, REQ-11156

const conceptos = (s?: string | null): CambioConcepto[] => { try { const v = JSON.parse(s ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

/** REQ-1672, REQ-1580: cambios de tarifa avisados por proveedores. Nada cambia hasta que el PO confirma.
 *  REQ-11695: sin anexo de netos, el PO liga el aviso al viaje y la opción y ve el precio antes → después. */
export default async function TarifasPage() {
    if (!proveedoresEncendido(process.env as Record<string, string | undefined>)) {
        return <p className="text-[#A9B6D6]">Proveedores de Mila está apagado (PROVEEDORES_MILA_ON).</p>;
    }
    const repo = createTarifasRepo(dbDePrisma(getPrisma() as never));
    const avisos = await repo.avisos(['por_confirmar', 'falta_fecha', 'falta_monto', 'confirmado']);
    const nombres = new Map((await getPrisma().$queryRawUnsafe<{ id: string; nombre: string }[]>(`SELECT "id","nombre" FROM "Proveedor"`)).map((p) => [p.id, p.nombre]));
    const anexos = new Map<string, { id: string; producto: string }[]>();
    for (const a of avisos) if (!anexos.has(a.proveedorId)) anexos.set(a.proveedorId, (await repo.anexo(a.proveedorId)).map((r) => ({ id: r.id, producto: r.producto })));
    // REQ-11695: viajes de la agencia de cada proveedor (para ligar el aviso) y la vista previa del cambio.
    const prisma = getPrisma();
    const deps = tarifaDeps(process.env as Record<string, string | undefined>);
    const agencias = new Map((await prisma.$queryRawUnsafe<{ id: string; agencyId: string | null }[]>(`SELECT "id","agencyId" FROM "Proveedor"`)).map((p) => [p.id, p.agencyId]));
    const viajes = new Map<string, ViajeElegible[]>();
    // REQ-10670: cambios de proveedores sin API, tras su bandera; usan los mismos viajes elegibles.
    const cambios = propuestasEncendido(process.env as Record<string, string | undefined>) ? await createCambiosRepo(dbDePrisma(prisma as never)).paraPanel() : [];
    for (const a of [...avisos, ...cambios.map((c) => ({ proveedorId: c.proveedorId, tarifaId: c.tipo === 'precio' && c.estado === 'propuesta' ? null : 'no-se-elige' }))]) {
        const ag = agencias.get(a.proveedorId);
        if (a.tarifaId || viajes.has(a.proveedorId)) continue;
        const filas = ag ? await prisma.trip.findMany({ where: { agencyId: ag }, select: { id: true, code: true, titleEs: true, options: true }, orderBy: { code: 'asc' }, take: 500 }) : [];
        viajes.set(a.proveedorId, filas.map((t) => ({ id: t.id, etiqueta: `${t.code} · ${t.titleEs}`, opciones: ((t.options ?? []) as unknown as { id: string; name?: string }[]).map((o) => ({ id: o.id, nombre: o.name || o.id })) })));
    }
    const previas = new Map(await Promise.all(avisos.map(async (a) => [a.id, a.tarifaId ? null : await vistaPrevia(a, deps)] as const)));
    const enPagina = new Map(await Promise.all(cambios.filter((c) => c.tipo === 'precio' && !c.precios && c.tripId && c.optionId && c.concepto && c.netoAntes && c.netoNuevo).map(async (c) => {
        const v = await deps.viaje!(c.tripId!);
        return [c.id, v ? planPrecios(v, c.optionId!, [{ concepto: c.concepto!, nombre: c.nombre ?? undefined, netoAntes: c.netoAntes!, netoNuevo: c.netoNuevo! }], c.moneda) : null] as const;
    })));
    return (
        <>
            <h1 className="font-display text-4xl font-bold text-white">Tarifas</h1>
            <ul className="mt-8 space-y-4">
                {avisos.length === 0 && <li className="text-[#A9B6D6]">No hay cambios de tarifa pendientes.</li>}
                {avisos.map((a) => {
                    const producto = anexos.get(a.proveedorId)?.find((r) => r.id === a.tarifaId)?.producto;
                    const nuevo = !a.tarifaId && (a.conceptos || a.pidioConcepto || a.tripId); // REQ-11695
                    const con = conceptos(a.conceptos);
                    const previa = previas.get(a.id);
                    return (
                        <li key={a.id} className="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-[#D5DCEE]">
                            <span className="font-data text-[11px] uppercase tracking-wider text-[#9AAEE0]">{codigoAviso(a.numero)} · {a.estado === 'falta_monto' && a.pidioConcepto ? SIN_CONCEPTO : (ETIQUETA[a.estado] ?? a.estado)}</span>
                            <p className="mt-2 font-semibold text-white">{nombres.get(a.proveedorId) ?? a.proveedorId} · {producto ?? 'Producto sin identificar'}</p>
                            {nuevo && con.length > 0
                                ? <p>Neto {con.map((c) => lineaConcepto(c, a.moneda)).join('; ')} · desde {a.desde ?? 'sin fecha'}</p>
                                : <p>Neto {a.netoAntes != null ? `${a.netoAntes} → ` : ''}{a.netoNuevo ?? '¿?'} {a.moneda ?? ''} · desde {a.desde ?? 'sin fecha'}</p>}
                            {nuevo && previa?.ok && <p className="mt-1 text-white">En la página: {previa.cambios.map(lineaPrecio).join('; ')}</p>}
                            {nuevo && previa && !previa.ok && <p className="mt-1 text-[#FFCF70]">No cambia: {previa.motivo}</p>}
                            {a.nota && <p className="mt-1 text-[#FFCF70]">{a.nota}</p>}
                            <details className="mt-2"><summary className="cursor-pointer text-xs text-[#9AAEE0]">Correo del proveedor</summary><p className="mt-1 whitespace-pre-wrap text-xs">{a.asunto}{'\n'}{a.texto.slice(0, 1200)}</p></details>
                            {nuevo && a.estado !== 'confirmado' && con.length > 0 && <TarifaViajeSelector id={a.id} viajes={viajes.get(a.proveedorId) ?? []} tripId={a.tripId} optionId={a.optionId} />}
                            {a.estado !== 'confirmado' && (
                                nuevo
                                    ? <TarifaAvisoControl id={a.id} puedeConfirmar={a.estado === 'por_confirmar' && !!previa?.ok} />
                                    : <TarifaAvisoControl id={a.id} puedeConfirmar={a.estado === 'por_confirmar'} renglones={a.tarifaId ? undefined : anexos.get(a.proveedorId)} />
                            )}
                        </li>
                    );
                })}
            </ul>
            {cambios.length > 0 && <CambiosProveedor cambios={cambios} nombres={nombres} viajes={viajes} previas={enPagina} />}
        </>
    );
}
