import type React from 'react';
import { FocoAlPaso } from './FocoAlPaso';
import type { FichaLang } from '@/ficha/lib/model';
import type { FlowStep } from '@/booking/lib/flow';
import type { FlowPageModel, FlowStepView } from '@/booking/lib/flow-page';

/** REQ-10958 · Interfaz común del cuerpo de cada paso (LSP): recibe el modelo de la página y el idioma. */
export interface FlowStepBodyProps { page: FlowPageModel; lang: FichaLang }
export type FlowStepBodies = Partial<Record<FlowStep, React.ComponentType<FlowStepBodyProps>>>;

const PASO: Record<FichaLang, [string, string, string]> = {
    es: ['Paso', 'de', 'Sigue'], en: ['Step', 'of', 'Next'], pt: ['Passo', 'de', 'Depois'],
    fr: ['Étape', 'sur', 'Ensuite'], de: ['Schritt', 'von', 'Danach'], it: ['Passo', 'di', 'Poi'],
};

/** REQ-10958 · Barra de pasos: estado por paso; los hechos enlazan, el actual se marca, los pendientes no enlazan. */
export function FlowSteps({ steps, lang = 'es' }: { steps: FlowStepView[]; lang?: FichaLang }) {
    const i = steps.findIndex((s) => s.state === 'current');
    const [paso, de, sigue] = PASO[lang];
    return (
        <>
        <ol data-pasos={steps.length} className="flex flex-wrap items-center text-sm sm:gap-x-2">
            {steps.map((s, k) => {
                // REQ-11749: en celular solo se lee el nombre del paso actual (los demás quedan para lector de pantalla) y todo cabe en una línea.
                const contenido = (
                    <>
                        <span aria-hidden="true" className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${s.state === 'current' ? 'bg-[#C12909] text-white' : s.state === 'done' ? 'bg-white/80 text-[#1A1A1A]' : 'bg-white/20 text-white/70'}`}>{k + 1}</span>
                        <span className={s.state === 'current' ? 'font-semibold text-white' : `max-sm:sr-only ${s.state === 'done' ? 'text-white' : 'text-white/70'}`}>{s.label}</span>
                    </>
                );
                const clase = 'inline-flex min-h-11 min-w-10 items-center justify-center gap-2 sm:min-w-0';
                return (
                    <li key={s.id} data-paso={s.id} data-estado={s.state} aria-current={s.state === 'current' ? 'step' : undefined}>
                        {s.state === 'done' ? <a href={s.href} className={`${clase} underline-offset-2 hover:underline`}>{contenido}</a> : <span className={clase}>{contenido}</span>}
                    </li>
                );
            })}
        </ol>
        {/* REQ-11943: en celular los demás pasos son solo números; aquí se dice en cuál va y cuál sigue. */}
        {i >= 0 && <p data-paso-texto className="text-sm text-white/80 sm:hidden">{`${paso} ${i + 1} ${de} ${steps.length}`}{steps[i + 1] && ` · ${sigue}: ${steps[i + 1].label}`}</p>}
        </>
    );
}

/** REQ-10958 · Resumen del producto: lo mismo que dice la ficha (núcleo común); sin dato, la línea no sale. */
export function FlowSummaryCard({ page, backLabel }: { page: FlowPageModel; backLabel: string }) {
    const s = page.summary;
    return (
        <aside data-resumen className="rounded-2xl bg-white/10 p-5 text-white">
            <h1 className="font-display text-lg font-bold">{s.title}</h1>
            <p className="text-white/80">{s.place}</p>
            {s.duration && <p className="mt-2 text-sm text-white/80">{s.duration}</p>}
            {s.priceText && <p className="mt-2 text-sm font-semibold">{s.priceText}</p>}
            {s.priceText && s.priceNote && <p data-equivale className="text-xs text-white/70">{s.priceNote}</p> /* REQ-11458 */}
            {s.cancellation && <p className="mt-2 text-sm text-white/80">{s.cancellation}</p>}
            <a href={s.fichaPath} className="mt-4 inline-block text-sm text-white underline-offset-2 hover:underline">{backLabel}</a>
        </aside>
    );
}

/**
 * REQ-10958 · Monta el cuerpo del paso actual. Los cuerpos llegan registrados por props (OCP, DIP): este componente no
 * conoce calendarios ni cobros. Un paso sin cuerpo registrado (calendario de Tangol = PR 3, cobro con Stripe = PR 4)
 * cae al `fallback` (el asesor), nunca a un cuerpo de otro proveedor ni a un cobro.
 * REQ-11747, REQ-11760: `help` (Mila) acompaña a cada paso con cuerpo; en celular va arriba, entre los pasos y el cuerpo.
 */
export function FlowStepper({ page, lang, bodies, fallback, help, backLabel }: { page: FlowPageModel; lang: FichaLang; bodies: FlowStepBodies; fallback: React.ReactNode; help?: React.ReactNode; backLabel: string }) {
    const Body = page.current === 'advisor' ? undefined : bodies[page.current];
    return (
        <section data-flujo={page.unified ? 'unico' : 'hoy'} data-canal={page.channel} data-cobro={page.payment} className="mx-auto grid max-w-5xl gap-4 px-4 md:gap-6 md:grid-cols-[1fr_320px] md:grid-rows-[auto_auto_1fr]">
            <div className="md:col-span-2"><FlowSteps steps={page.steps} lang={lang} /></div>
            <FocoAlPaso />
            {Body && help && <div className="md:col-start-2 md:row-start-2">{help}</div>}
            <div data-cuerpo={Body ? page.current : 'advisor'} tabIndex={-1} className="focus:outline-none min-w-0 md:col-start-1 md:row-span-2 md:row-start-2">
                {Body ? <Body page={page} lang={lang} /> : fallback}
            </div>
            <div className="md:col-start-2"><FlowSummaryCard page={page} backLabel={backLabel} /></div>
        </section>
    );
}
