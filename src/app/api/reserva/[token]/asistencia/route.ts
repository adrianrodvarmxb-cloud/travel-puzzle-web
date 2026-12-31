import { NextResponse } from 'next/server';
import { registrarAsistencia } from '@/booking/asistencia';
import { manageDeps } from '@/booking/manage-deps';
import { getTourSummary } from '@/booking/tour-summary';
import { avisarPO, canalesAvisoPODesdeEntorno } from '@/notifications/aviso-po';
import { sendEmail } from '@/notifications/resend';
import { baseDeD1, enviarComoMila } from '@/notifications/mila-envio';
import { MILA_CORREO, MILA_REMITENTE } from '@/notifications/lib/remitente-mila';
import { getD1, getPrisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const STATUS = { ok: 200, already: 200, invalid: 400, not_due: 409, not_found: 404 } as const;

// REQ-12446: el enlace privado es la prueba de que contesta el cliente.
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    const body = await request.json().catch(() => null);
    const prisma = getPrisma();
    const result = await registrarAsistencia(token, body, {
        ahora: new Date(),
        reserva: (t) => manageDeps().findByToken(t),
        duracion: async (id) => (id ? (await getTourSummary(prisma, id, 'es'))?.duration ?? null : null),
        guardar: async (refNumber, r) => {
            try {
                await prisma.asistenciaTour.create({ data: { refNumber, ...r } });
                return true;
            } catch (e) {
                if ((e as { code?: string }).code === 'P2002') return false;
                throw e;
            }
        },
        cuenta: async () => ({ noFue: await prisma.asistenciaTour.count({ where: { asistio: false } }), total: await prisma.asistenciaTour.count() }),
        avisarPO: (a) => avisarPO(a, canalesAvisoPODesdeEntorno(process.env, { fetch, sendEmail, log: console.log })),
        // INC-039: con la firma, la presentación y las copias de Mila.
        correo: (to, subject, text, idioma) =>
            enviarComoMila({ to: [to], subject, text }, { db: baseDeD1(getD1() as never), ahora: new Date().toISOString(), idioma,
                enviar: (m) => sendEmail({ apiKey: process.env.RESEND_API_KEY ?? '', fetch }, { ...m, to: m.to[0], html: `<p>${m.text.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\n/g, '<br>')}</p>`, from: MILA_REMITENTE, replyTo: MILA_CORREO }) }),
    });
    return NextResponse.json({ result }, { status: STATUS[result] });
}
