import { requireAdmin } from '@/trips/deps';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { tutorMenor } from '@/agente/lib/cliente';
import { REQUEST_STATUSES, REQUEST_STATUS_LABEL, type RequestStatus } from '@/trips/lib/request';
import { formatMoney } from '@/trips/lib/money';
import { CambioFechaControl } from '@/components/admin/CambioFechaControl'; // REQ-12533
import { RequestStatusControl } from '@/components/admin/RequestStatusControl';
import { PaymentLinkControl, PaymentList, HoldControl } from '@/components/admin/PaymentLinkControl';
import { isHoldEnabled } from '@/payments/lib/hold';
import { stripeEnabled, listPayments } from '@/payments/deps';
import { formatMXN } from '@/payments/lib/email';
import { RefundControl } from '@/components/admin/RefundControl';
import { gestionEncendida } from '@/agente/lib/cliente';
import { getD1, getPrisma } from '@/lib/prisma';
import { reservasApiPorSolicitud } from '@/octo/estado-admin';
import type { TonoReserva } from '@/octo/lib/estado-admin';
import { TangolCancelControl } from '@/components/admin/TangolCancelControl';

// REQ-11329: color por tono de la reserva con el proveedor.
const TONO: Record<TonoReserva, string> = { ok: 'text-[#7EE2A8]', espera: 'text-[#EAF54F]', alerta: 'text-[#FF9C8A]', neutro: 'text-[#A9B6D6]' };

/** Panel de solicitudes de cotización (gate M). */
export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
    if (!(await requireAdmin())) redirect('/admin/entrar?callbackUrl=/admin/solicitudes'); // REQ-12231
    const q = await searchParams;
    const estado = (REQUEST_STATUSES as readonly string[]).includes(q.estado ?? '') ? (q.estado as RequestStatus) : null;
    const rows = await getPrisma().tripRequest.findMany({ where: estado ? { status: estado } : {}, orderBy: { createdAt: 'desc' }, take: 200 });
    // REQ-118: sin STRIPE_ENABLED no se consulta ni se pinta nada de pagos.
    const payOn = stripeEnabled();
    const payments = payOn ? await listPayments(rows.map((r) => r.id)) : [];
    // REQ-11329: estado y número de la reserva con Tangol o Big Bus (OctoBooking); si D1 falla, no se pinta la línea.
    const reservas = await reservasApiPorSolicitud(getD1() as unknown as Parameters<typeof reservasApiPorSolicitud>[0], rows.map((r) => r.id));
    return (
        <>
            <h1 className="font-display text-4xl font-bold text-white">Solicitudes</h1>
            <nav className="mt-6 flex flex-wrap gap-2">
                {[null, ...REQUEST_STATUSES].map((s) => (
                    <Link key={s ?? 'todas'} href={s ? `?estado=${s}` : '?'} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${s === estado ? 'border-[#EAF54F] bg-[#EAF54F] text-[#0A1330]' : 'border-white/20 text-white'}`}>
                        {s ? REQUEST_STATUS_LABEL[s] : 'Todas'}
                    </Link>
                ))}
            </nav>
            <ul className="mt-8 space-y-4">
                {rows.length === 0 && <li className="text-[#A9B6D6]">No hay solicitudes en esta vista.</li>}
                {rows.map((r) => {
                    const wa = `https://wa.me/${r.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hola ${r.firstName}, te escribimos de Travel Puzzle por tu solicitud ${r.ref} (${r.tripTitle}).`)}`;
                    return (
                        <li key={r.id} className="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-[#D5DCEE]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-data text-[11px] uppercase tracking-wider text-[#9AAEE0]">{r.ref} · {r.createdAt.toISOString().slice(0, 16).replace('T', ' ')} UTC</span>
                                <RequestStatusControl id={r.id} status={r.status} notes={r.notes} />
                            </div>
                            <p className="mt-2 font-semibold text-white">{r.tripTitle} <span className="font-data text-[11px] text-[#7F8DB0]">{r.tripCode}</span></p>
                            <p>{r.kind === 'personalizado' ? `Personalizado · ${r.date} → ${r.endDate} · ${r.serviceType === 'private' ? 'Privado' : 'En grupo'}` : `${r.date}${r.time ? ` · ${r.time}` : ''}${r.optionName ? ` · ${r.optionName}` : ''}`}</p>
                            <p>{r.adults} adultos{r.children ? ` · ${r.children} niños (${(r.childAges as number[]).join(', ')})` : ''}{r.infants ? ` · ${r.infants} infantes` : ''}{r.estimate !== null ? ` · Estimado ${formatMoney(r.estimate, r.currency as 'MXN', 'es')}` : ''}</p>
                            {(() => { const t = tutorMenor(r); return t ? <p data-tutor-menor={t.estado}>{t.estado === 'confirmado' ? `Tutor del menor: confirmado (${t.canal}, ${t.fecha.slice(0, 16).replace('T', ' ')} UTC)` : 'Tutor del menor: sin confirmar'}</p> : null; })()}{/* REQ-11411 */}
                            <p className="mt-1">{r.firstName} {r.lastName} · <a href={`mailto:${r.email}`} className="underline">{r.email}</a> · <a href={wa} target="_blank" rel="noopener" className="underline">{r.phone} (WhatsApp)</a></p>
                            {r.hotel && <p>Hotel: {r.hotel}</p>}
                            {r.comments && <p className="mt-1 whitespace-pre-line text-[#A9B6D6]">“{r.comments}”</p>}
                            {(() => {
                                const rv = reservas.get(r.id);
                                return rv ? (
                                    <>
                                    <p className="mt-2" data-testid="reserva-proveedor">
                                        Reserva con {rv.proveedor}: <span className={`font-semibold ${TONO[rv.tono]}`}>{rv.texto}</span>
                                        {rv.numero && <> · Nº <span className="font-data text-white">{rv.numero}</span></>}
                                        {rv.prueba && <span className="ml-2 rounded-full border border-white/20 px-2 py-0.5 text-[11px]">Prueba (ModoTest)</span>}
                                    </p>
                                    {/* REQ-11343: cancelar en Tangol desde el gestor (misma bandera que la reserva automática). */}
                                    {rv.cancelable && rv.numero && process.env.TANGOL_RESERVA_AUTO_ENABLED === 'true' && <TangolCancelControl id={r.id} numero={rv.numero} />}
                                    </>
                                ) : null;
                            })()}
                            {payOn && (() => {
                                const mine = payments.filter((p) => p.requestId === r.id);
                                return (
                                    <>
                                        <PaymentList items={mine.map((p) => ({ ...p, amountText: formatMXN(p.amountCentavos), paidAt: p.paidAt ? p.paidAt.toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : null }))} />
                                        {isHoldEnabled(process.env.STRIPE_HOLD_ENABLED) && mine.some((p) => p.status === 'held') && (
                                            <HoldControl id={r.id} amountText={formatMXN(mine.find((p) => p.status === 'held')!.amountCentavos)} />
                                        )}
                                        {/* REQ-11207 / REQ-11212: dinero del lado del proveedor y reembolso solo por lo que devolvió (también ya cancelada). */}
                                        {gestionEncendida(process.env as Record<string, string | undefined>) && mine.some((p) => p.status === 'paid' || p.status === 'refunded') && <RefundControl id={r.id} />}
                                        {r.status === 'paid' && <CambioFechaControl id={r.id} />}
                                        {r.status !== 'paid' && r.status !== 'closed' && (
                                            <PaymentLinkControl id={r.id} hasPending={mine.some((p) => p.status === 'pending')} defaultAmount={r.estimate} defaultCurrency={r.currency} />
                                        )}
                                    </>
                                );
                            })()}
                        </li>
                    );
                })}
            </ul>
        </>
    );
}
