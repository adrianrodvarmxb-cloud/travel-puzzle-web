import { NextResponse } from 'next/server';
import { borradoresEncendido, gmailDeps, proveedoresDeps, proveedoresEncendido } from '@/proveedores/deps';
import { leerGmail } from '@/proveedores/gmail'; // REQ-11295
import { enviarVencidos } from '@/proveedores/borradores';
import { REMITENTE } from '@/proveedores/lib/correo';
import { modoBorradores } from '@/proveedores/lib/borradores'; // REQ-10762
import { revisionDiaria } from '@/proveedores/diario';
import { mandarResumen } from '@/proveedores/resumen';
import { esHoraResumen } from '@/proveedores/lib/resumen';
import { tarifaDeps } from '@/proveedores/deps';
import { aplicarVigentes } from '@/proveedores/tarifa';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { correrEtapa } from '@/ops/lib/etapas';

export const dynamic = 'force-dynamic';

/** REQ-1293, REQ-1566: revisión de Mila con los proveedores. La llama el cron del Worker cada hora; cada proveedor, en su horario. */
export async function GET(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) // REQ-11024
    {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const env = process.env as Record<string, string | undefined>;
    if (!proveedoresEncendido(env)) return NextResponse.json({ success: true, skipped: 'proveedores_off' });
    const { repo, enviar, avisar, destinos, contacto, borrador, borradores, avisarPO, firma } = proveedoresDeps(env);
    const hoy = new Date().toISOString();
    // REQ-10693: sin `borrador` (bandeja apagada) la revisión no manda nada directo: lo reporta como detenido.
    // REQ-11054: cada etapa va aislada; si una lanza, las demás corren igual y el error sale en la respuesta.
    const errores: { etapa: string; error: string }[] = [];
    // REQ-11295: antes de la revisión, Mila lee en Gmail los hilos con proveedores (adrianrodvar@, claulet@, comercial@).
    // Sin GMAIL_TP_OAUTH no hace nada; si Gmail falla, la etapa queda en `errores` y la revisión corre igual.
    const gmail = await correrEtapa("gmail", () => leerGmail(gmailDeps(env, hoy)), errores);
    const reporte = await correrEtapa("revision", () => revisionDiaria({ repo, borrador, hoy, log: console.log, contacto, firma }) /* REQ-3430, REQ-11251 */, errores);
    // REQ-10693: lo que llegó a su hora sale ahora; lo cancelado por el PO no. REQ-10762: en modo manual el cron no manda nada.
    const salidas = borradoresEncendido(env) ? await correrEtapa("borradores", () => enviarVencidos({ repo: borradores, enviar, hoy, siteUrl: env.SITE_URL ?? "", avisarPO, log: console.log, modo: modoBorradores(env) }, REMITENTE), errores) : null;
    // REQ-1568: lunes 9:00 de México, el resumen semanal (solo con el puente de avisos configurado).
    const resumen = esHoraResumen(hoy) && env.MILA_AVISOS_URL ? await correrEtapa("resumen", () => mandarResumen({ repo, avisar, destinos, hoy }), errores) : null;
    // REQ-1672: los cambios de tarifa confirmados cuya fecha ya llegó pasan al precio de la página.
    const tarifas = await correrEtapa("tarifas", () => aplicarVigentes(tarifaDeps(env, hoy)), errores);
    return NextResponse.json({ success: errores.length === 0, ...(reporte ?? {}), gmail, salidas, resumen, tarifas, errores });
}
