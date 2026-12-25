import { FUENTES_PRACTICOS, practicosMx } from '@/ficha/lib/practicos-mx';

/** REQ-11944 (UX-103): sección propia bajo «Descripción». */
export function PracticosMxNota({ heading, datos, fuente }: NonNullable<ReturnType<typeof practicosMx>>) {
    return (
        <section data-bloque="practicos-mx" className="mb-10 rounded-2xl border border-white/10 p-4">
            <h2 className="mb-2 font-display text-xl font-bold text-white">{heading}</h2>
            <dl className="max-w-[70ch] leading-[1.6] text-[#E3E9F7]">
                {datos.map((d) => <div key={d.etiqueta} className="mb-2"><dt className="inline font-semibold text-white">{d.etiqueta}: </dt><dd className="inline">{d.valor}</dd></div>)}
            </dl>
            <p className="text-sm text-[#AEB8D0]">{fuente}: {FUENTES_PRACTICOS.map((f, i) => <span key={f.url}>{i > 0 && '; '}<a href={f.url} rel="noopener noreferrer" target="_blank" className="underline">{f.nombre}</a></span>)}.</p>
        </section>
    );
}
