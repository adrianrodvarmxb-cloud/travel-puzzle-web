import Link from 'next/link';

/** REQ-11913 (guía UX-103): texto propio de la ciudad, en su sección aparte bajo «Descripción»; nunca dentro de la del proveedor. */
export function GuiaCiudadNota({ heading, summary, href, linkText }: { heading: string; summary: string; href: string; linkText: string }) {
    return (
        <section data-bloque="guia-ciudad" className="mb-10 rounded-2xl border border-white/10 p-4">
            <h2 className="mb-2 font-display text-xl font-bold text-white">{heading}</h2>
            <p className="max-w-[70ch] text-base leading-[1.6] text-[#E3E9F7]">{summary}</p>
            <Link href={href} className="mt-2 inline-flex min-h-12 items-center font-semibold text-white underline">{linkText}</Link>
        </section>
    );
}
