/**
 * REQ-10816 · Bloque 6 «En breve» de la ficha única. Recibe el texto ya decidido (`briefText`: null en FREETOUR o si
 * nombra al operador) y su título en el idioma (ISP). Sin texto no pinta nada. Sin hooks: sirve en servidor (DIP).
 * REQ-11070 (pedido de ficha C2): con `rest`, a la vista solo la primera parte (`briefParts`) y el resto en un «Ver más»
 * nativo (`details`, sin JavaScript); el texto completo sigue en el HTML.
 * REQ-10933: el «Ver más» mide 44 px de toque.
 */
export function EnBreveBlock({ text, heading, rest = null, moreLabel }: { text: string | null; heading: string; rest?: string | null; moreLabel?: string }) {
    if (!text) return null;
    return (
        <section data-bloque="en-breve" className="mb-8 max-w-3xl rounded-2xl border border-white/10 bg-[#121D45] p-4 md:p-5">
            <h2 className="font-data text-[11px] uppercase tracking-[0.2em] text-[#A9B6D6]">{heading}</h2>
            <p className="mt-2 text-base leading-[1.6] text-[#E3E9F7]">{text}</p>
            {rest && (
                <details data-ver-mas className="group mt-2">
                    <summary className="-my-3 py-3 cursor-pointer list-none text-sm font-semibold text-[#7CC4FF] group-open:hidden">{moreLabel ?? 'Ver más'}</summary>
                    <p className="text-base leading-[1.6] text-[#E3E9F7]">{rest}</p>
                </details>
            )}
        </section>
    );
}
