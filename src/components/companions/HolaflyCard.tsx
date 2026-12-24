/** REQ-12289: la eSIM de Holafly como tarjeta (ficha y Mi reserva). Sin datos no pinta nada. */
export function HolaflyCard({ esim }: { esim: { title: string; url: string; nota: string } | null }) {
    if (!esim) return null;
    return (
        <a href={esim.url} target="_blank" rel="noopener noreferrer sponsored" data-holafly className="block rounded-xl border border-white/10 bg-white/5 p-4 text-white hover:border-white/30">
            <span className="block font-semibold">{esim.title}</span>
            <span className="block text-sm text-white/70">{esim.nota}</span>
        </a>
    );
}
