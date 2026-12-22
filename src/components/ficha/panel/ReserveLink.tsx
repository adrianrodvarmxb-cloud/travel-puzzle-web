import type { ReserveLink as ReserveLinkView } from '@/ficha/lib/reserve-link';

/**
 * REQ-11326 · Control `request-form` de la ficha de Tangol: botón que lleva al paso de reserva único (`/reservar/<slug>`),
 * donde se eligen fecha, horario y personas con tarifas en vivo y se paga. Recibe solo su vista (ISP).
 */
export function ReserveLink({ view }: { view: ReserveLinkView }) {
    return (
        <>
            <a
                data-reservar={view.href}
                href={view.href}
                className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#C12909] px-5 py-3 font-semibold text-white transition-colors hover:bg-[#A32207]"
            >
                {view.label}
            </a>
            <p className="mt-2 text-center text-sm text-[#C9D6F5]">{view.sigue}</p>
        </>
    );
}
