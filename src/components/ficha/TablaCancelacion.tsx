'use client';
import { useRef } from 'react';
import type { VistaTabla } from '@/proveedores/lib/gran-lujo';

/**
 * REQ-12422 · Gran Lujo: dos líneas y «Ver fechas y montos»; la tabla se abre en una ventana (hoja inferior en celular,
 * centrada en computadora) con × visible (UX-04, UX-30, UX-52). Todo el texto llega armado del servidor (INC-001).
 */
export function TablaCancelacion({ v }: { v: VistaTabla }) {
    const ref = useRef<HTMLDialogElement>(null);
    const cerrar = () => ref.current?.close();
    return (
        <div data-cancelacion className="mt-2 text-sm leading-6 text-[#E3E9F7]">
            <p className="font-semibold text-white">{v.gratis}</p>
            <p>{v.despues}</p>
            <button type="button" onClick={() => ref.current?.showModal()} className="min-h-11 text-left text-white underline">{v.ver}</button>
            <dialog ref={ref} aria-label={v.titulo} onClick={(e) => { if (e.target === ref.current) cerrar(); }}
                className="m-auto mb-0 w-full max-w-full rounded-t-2xl border border-white/15 bg-[#121D45] p-6 text-[#DCE4F5] backdrop:bg-[#0A1330]/80 sm:mb-auto sm:w-[520px] sm:rounded-2xl">
                <div className="flex items-start justify-between gap-4">
                    <h2 className="font-display text-xl font-bold text-white">{v.titulo}</h2>
                    <button type="button" onClick={cerrar} aria-label={v.cerrar} className="-mr-2 -mt-2 h-11 w-11 shrink-0 text-2xl text-white">×</button>
                </div>
                {v.sub && <p className="mb-2 text-sm text-slate-300">{v.sub}</p>}
                <table data-tramos-cancelacion className="mt-2 w-full text-left text-[15px]">
                    <thead className="text-xs text-slate-300">
                        <tr><th scope="col" className="pb-1 font-normal">{v.cuando}</th><th scope="col" className="pb-1 text-right font-normal">{v.maximo}</th></tr>
                    </thead>
                    <tbody>
                        {v.filas.map((f) => (
                            <tr key={f.plazo} className="border-t border-white/15">
                                <th scope="row" className="py-3 pr-3 font-normal">{f.plazo}</th>
                                <td className="whitespace-nowrap py-3 text-right">
                                    {f.monto && <b className={f.pct ? 'text-white' : 'text-[#EAF54F]'}>{f.monto}</b>}
                                    {f.pct && <span className={f.monto ? 'inline-block w-12 text-xs text-slate-300' : 'font-semibold text-white'}>{f.pct}</span>}
                                    {f.monto && !f.pct && <span className="inline-block w-12" />}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <p className="mt-4 text-sm text-slate-100">{v.pie}</p>
            </dialog>
        </div>
    );
}
