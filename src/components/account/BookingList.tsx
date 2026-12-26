import Link from 'next/link';
import type { AccountBooking } from '@/accounts/lib/bookings';

/** REQ-1593, REQ-11365, REQ-11398: lista de «Mis reservas» (tours, solicitudes y reservas con proveedor). Solo pinta. */
export function BookingList({ items }: { items: AccountBooking[] }) {
    return (
        <ul className="mt-8 space-y-3">
            {items.map((b) => {
                const card = (
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-data text-[11px] uppercase tracking-wider text-[#9AAEE0]">{b.kind === 'request' ? 'Solicitud de viaje' : 'Reserva'} · {b.ref}</span>
                            <span className={`text-xs font-semibold ${b.upcoming ? 'text-[#7CE3A1]' : 'text-[#9AAEE0]'}`}>{b.statusLabel}</span>
                        </div>
                        <p className="mt-1 text-base font-semibold text-white">{b.title}</p>
                        {b.date && <p className="mt-1 text-sm text-[#A9B6D6]">{b.date.slice(0, 10)}{b.date.length >= 16 ? ` · ${b.date.slice(11, 16)} h` : b.time ? ` · ${b.time} h` : ''}</p>}
                        {b.meetingPoint && <p className="mt-1 text-sm text-[#A9B6D6]">Punto de encuentro o recogida: {b.meetingPoint}</p>}
                        {b.href && <p className="mt-2 text-sm text-[#008DFF]">Ver o gestionar →</p>}
                        {(b.voucherHref || b.helpHref || b.cancelHref || b.datosHref) && (
                            <div className="mt-3 flex flex-wrap gap-2 text-sm">
                                {b.voucherHref && <a href={b.voucherHref} target="_blank" rel="noopener" className="rounded-full border border-[#008DFF] px-3 py-1.5 font-semibold text-[#008DFF]">Ver voucher</a>}
                                {b.tickets?.map((t) => <a key={t.url} href={t.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/20 px-3 py-1.5 text-[#D5DCEE]">{t.label}</a>)}
                                {b.helpHref && <a href={b.helpHref} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/20 px-3 py-1.5 text-[#D5DCEE]">Pedir cambio o cancelación</a>}
                                {/* REQ-11667 */}
                                {b.datosHref && <a href={b.datosHref} className="rounded-full bg-tp-blue-primary px-3 py-1.5 font-semibold text-white">Completar datos para el operador</a>}
                                {/* REQ-11398 */}
                                {b.cancelHref && <a href={b.cancelHref} className="rounded-full border border-white/20 px-3 py-1.5 text-[#D5DCEE]">Cancelar mi reserva</a>}
                            </div>
                        )}
                    </div>
                );
                return <li key={`${b.kind}-${b.ref}`} id={b.ref} className="scroll-mt-24">{/* REQ-12398: «Ver mi reserva» del carrito */}{b.href ? <Link href={b.href}>{card}</Link> : card}</li>;
            })}
        </ul>
    );
}
