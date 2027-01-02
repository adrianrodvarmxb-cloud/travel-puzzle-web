import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import qrcode from 'qrcode-generator';
import { loginUrlFor } from '@/accounts/lib/booking-identity';
import { Navbar } from '@/components/layout/Navbar';
import { ItinerarioView } from '@/itinerario/ItinerarioView';
import { Documentos } from '@/itinerario/documentos/Documentos'; // REQ-12504
import { DOCUMENTOS_ON } from '@/itinerario/documentos/lib/acceso';
import { Video } from '@/itinerario/video/Video'; // REQ-12508
import { guionDeVideo, VIDEO_ON } from '@/itinerario/video/lib/guion';
import { ITINERARIO_ON, enlaceValido, tokenAcompanante, venceAcompanante } from '@/itinerario/lib/link';
import { ultimaFecha } from '@/itinerario/lib/acompanante';
import { cargarItinerario, duenoDeFolio, esDueno } from '@/itinerario/load';
import { auth } from '@/lib/auth';
import { linkSecret } from '@/ops/lib/purpose-key';

// REQ-12281: enlace privado, firmado y fuera de buscadores; apagado mientras ITINERARIO_ON sea false.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tu itinerario', robots: { index: false, follow: false }, referrer: 'no-referrer', manifest: '/itinerario.webmanifest' };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

// REQ-12282: aviso en el idioma de la compra.
const OTRO: Record<string, [string, string]> = { es: ['Este itinerario es de otro correo.', 'Entrar con el correo de la compra'], en: ['This itinerary belongs to another email.', 'Sign in with the purchase email'], pt: ['Este roteiro é de outro e-mail.', 'Entrar com o e-mail da compra'], fr: ['Cet itinéraire appartient à une autre adresse.', 'Se connecter avec l’adresse de l’achat'], de: ['Dieser Reiseplan gehört zu einer anderen E-Mail.', 'Mit der Kauf-E-Mail anmelden'], it: ['Questo itinerario è di un’altra email.', 'Accedi con l’email dell’acquisto'] };
function OtroCorreo({ idioma }: { idioma: string }) {
    const [texto, liga] = OTRO[idioma.slice(0, 2)] ?? OTRO.es;
    return <div style={{ padding: 32 }} lang={idioma}><p>{texto}</p><a href="/mi-cuenta" style={{ display: 'inline-block', padding: '12px 0', textDecoration: 'underline' }}>{liga}</a></div>;
}

export default async function Page({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    if (!ITINERARIO_ON) notFound();
    const [{ ref }, q] = await Promise.all([params, searchParams]);
    const env = process.env as Record<string, string | undefined>;
    const now = new Date();
    if (!(await enlaceValido(ref, Number(one(q.e)), one(q.s), linkSecret(env, 'itinerary-link'), now))) notFound();
    // REQ-12282: el enlace solo no basta; hay que entrar con el correo de la compra (antes no se muestra ningún dato).
    const dueno = await duenoDeFolio(ref);
    if (!dueno) notFound();
    const sesion = (await auth().catch(() => null))?.user?.email;
    const aqui = `/itinerario/${encodeURIComponent(ref)}?e=${one(q.e)}&s=${one(q.s)}`;
    if (!sesion) redirect(loginUrlFor(aqui));
    if (!esDueno(sesion, dueno.email)) return <><Navbar /><OtroCorreo idioma={dueno.language} /></>;
    const data = await cargarItinerario(ref, env, now);
    if (!data) notFound();
    // REQ-12288: el comprador comparte la vista de acompañante.
    const fin = ultimaFecha(data.dias);
    const site = (env.SITE_URL ?? 'https://travelpuzzle.com.mx').replace(/\/+$/, '');
    const compartir = fin && linkSecret(env, 'itinerary-link') ? { url: `${site}/itinerario/compartido?t=${await tokenAcompanante(ref, venceAcompanante(fin), linkSecret(env, 'itinerary-link'))}`, vence: venceAcompanante(fin) } : null;
    // REQ-12530: QR de este mismo enlace (pide la misma sesión) para abrirlo en el celular.
    const codigo = qrcode(0, 'M');
    codigo.addData(`${site}${aqui}`);
    codigo.make();
    return <><Navbar /><ItinerarioView data={data} whatsapp={env.WHATSAPP_NUMBER ?? null} compartir={compartir} herramientas qr={codigo.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}>{DOCUMENTOS_ON && <Documentos folio={ref} lang={data.lang} />}{VIDEO_ON && <Video escenas={guionDeVideo(data.dias, data.lang)} lang={data.lang} />}</ItinerarioView></>;
}
