import { TablaCancelacion } from '../TablaCancelacion';
import type { ConditionsView } from '@/ficha/lib/conditions-view';

/**
 * REQ-10832 · Bloque 14 «Condiciones» de la ficha única: la única política de cancelación (decisión 34) y «Cómo
 * funciona tu reserva» con el plazo único de 48 horas hábiles (decisión 33). Recibe solo la vista ya armada (ISP);
 * los pasos llegan hechos, el bloque no lee banderas (DIP). Siempre sale; sin política, solo los pasos.
 */
export function CondicionesBlock({ view, text }: { view: ConditionsView; text: { heading: string; cancellation: string } }) {
    return (
        <section data-bloque="condiciones" className="mb-8">
            <h2 className="mb-3 font-display text-xl font-bold text-white">{text.heading}</h2>
            {view.tabla ? <div className="mb-4"><TablaCancelacion v={view.tabla} /></div> /* REQ-12422 */ : view.cancellation && (
                <p data-cancelacion className="mb-4 leading-relaxed text-[#E3E9F7]"><span className="font-semibold text-white">{text.cancellation}:</span> {view.cancellation}</p>
            )}
            {view.excepcion && <p data-excepcion-cancelacion className="mb-4 max-w-xl text-sm leading-6 text-[#E3E9F7]">{view.excepcion}</p> /* REQ-12393 */}
            {view.tiers && (
                <div className="mb-8 mt-5 max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#0E1A40]">{/* REQ-10915 */}
                    <table data-tramos-cancelacion className="w-full text-left text-base leading-6 text-[#E3E9F7]">
                        <thead className="text-sm text-[#A9B6D6]">
                            <tr>
                                <th scope="col" className="px-5 py-4 font-medium">{view.tiers.head.plazo}</th>
                                <th scope="col" className="px-5 py-4 text-right font-medium">{view.tiers.head.reembolso}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10 border-t border-white/10">
                            {view.tiers.rows.map((t) => (
                                <tr key={t.plazo}>
                                    <th scope="row" className="px-5 py-4 font-normal">{t.plazo}</th>
                                    <td className="px-5 py-4 text-right font-semibold tabular-nums text-white">{t.reembolso}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {view.howSteps.length > 0 && (
                <div>
                    <h3 className="mb-2 font-semibold text-white">{view.howTitle}</h3>
                    <ol className="list-decimal space-y-1 pl-5 text-sm text-[#E3E9F7]">
                        {view.howSteps.map((s) => <li key={s}>{s}</li>)}
                    </ol>
                </div>
            )}
        </section>
    );
}
