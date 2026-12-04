import type { TipGuide } from '@/tours/lib/tip-guide';

/**
 * REQ-10921 · Guía de propina del free tour en el panel de la ficha única (paridad con `tours/one/FreeTourGuide`,
 * REQ-10911): cómo funciona, sugerido del destino (si hay referencia) y consejos. Recibe solo su vista (ISP); null no
 * pinta nada. Sin precio y sin nombrar al proveedor; nunca «N/D».
 */
export function TipGuideNote({ view }: { view: TipGuide | null }) {
    if (!view) return null;
    return (
        <div data-propina className="rounded-lg border border-[#008DFF]/30 bg-[#008DFF]/10 p-3 text-sm">
            <p className="font-semibold text-white">{view.title}</p>
            <p className="mt-1 text-[#E3E9F7]">{view.intro}</p>
            {view.amount && (
                <p className="mt-2 text-[#E3E9F7]">
                    <span>{view.amountLabel}: </span>
                    <span className="font-semibold text-white">{view.amount}</span>
                </p>
            )}
            <ul className="mt-2 space-y-1 text-[#E3E9F7]">
                {view.tips.map((tip) => <li key={tip}>• {tip}</li>)}
            </ul>
        </div>
    );
}
