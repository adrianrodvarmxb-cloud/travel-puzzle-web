import type { TeArmamosView } from '@/cart/lib/te-armamos';
import Link from '@/components/i18n/LocalizedLink';

/** REQ-11649 · «Te armamos tu viaje»: los pasos del recorrido. Solo pinta la vista de `teArmamos`. */
export function TeArmamosTuViaje({ view }: { view: TeArmamosView }) {
    return (
        <div data-te-armamos className="mt-10 rounded-2xl border border-sky-400/30 bg-sky-400/5 p-5 md:p-6">
            <h2 className="text-xl font-bold text-white">{view.title}</h2>
            <p className="mt-1 text-sm text-slate-300">{view.lead}</p>
            <ol className="mt-4 grid gap-4 md:grid-cols-3">
                {view.steps.map((s, i) => (
                    <li key={s.n} data-paso={s.n} className="flex gap-3">
                        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EAF54F] text-sm font-bold text-[#0A1330]">{i + 1}</span>
                        <div>
                            <p className="font-semibold text-white">{s.title}</p>
                            <p className="text-sm text-slate-300">{s.text}</p>
                            {s.n === 1 && <Link href="/#mapa" data-ver-mapa className="inline-flex min-h-11 items-center text-sm font-semibold text-[#7CC4FF] hover:underline">{view.mapLink} →</Link>}{/* REQ-12364 */}
                        </div>
                    </li>
                ))}
            </ol>
        </div>
    );
}
