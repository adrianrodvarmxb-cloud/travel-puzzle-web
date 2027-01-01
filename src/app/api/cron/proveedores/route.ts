import { NextResponse } from 'next/server';
import { borradoresEncendido, proveedoresDeps, proveedoresEncendido } from '@/proveedores/deps';
import { enviarVencidos } from '@/proveedores/borradores';
import { REMITENTE } from '@/proveedores/lib/correo';
import { modoBorradores } from '@/proveedores/lib/borradores'; // REQ-10762
import { revisionDiaria } from '@/proveedores/diario';
import { mandarResumen } from '@/proveedores/resumen';
import { esHoraResumen } from '@/proveedores/lib/resumen';
import { mandarResumenDiario } from '@/proveedores/resumen-diario';
import { esHoraResumenDiario, esLlamadaResumenDiario } from '@/proveedores/lib/resumen-diario';
import { tarifaDeps } from '@/proveedores/deps';
import { aplicarVigentes } from '@/proveedores/tarifa';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { correrEtapa } from '@/ops/lib/etapas';
import { falloTotal } from '@/ops/lib/fallo-total';

export const dynamic = 'force-dynamic';

/** REQ-1293, REQ-1566: revisión de Mila con los proveedores. La llama el cron del Worker cada hora; cada proveedor, en su horario. */
export async function GET(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) // REQ-11024
    {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const env = process.env as Record<string, string | undefined>;
    if (!proveedoresEncendido(env)) return NextResponse.json({ success: true, skipped: 'proveedores_off' });
    const { repo, enviar, avisar, destinos, contacto, borrador, borradores, avisarPO, firma, expedientes, recordatorios, guardarHilo, consultas, traducir, correoPO } = proveedoresDeps(env); // REQ-11296, REQ-11291, REQ-11286
    const hoy = new Date().toISOString();
    // REQ-10670: la llamada aislada de las 8:05 CDMX solo manda el resumen diario (la revisión corre en la hora en punto).
    if (esLlamadaResumenDiario(request.url)) {
        const errores: { etapa: string; error: string }[] = [];
        const resumenDiario = esHoraResumenDiario(hoy) && env.MILA_AVISOS_URL ? await correrEtapa("resumen-diario", () => mandarResumenDiario({ repo, borradores, consultas, avisar, destinos, hoy, traducir, correo: correoPO /* REQ-10677 */ }), errores) : null;
        // REQ-11996: si ningún envío salió, la llamada no termina en verde (sin números de teléfono en la respuesta).
        if (resumenDiario && falloTotal(resumenDiario.enviados, resumenDiario.errores)) errores.push({ etapa: "resumen-diario", error: "no salió a ningún destino" });
        return NextResponse.json({ success: errores.length === 0, resumenDiario, errores });
    }
    // REQ-10693: sin `borrador` (bandeja apagada) la revisión no manda nada directo: lo reporta como detenido.
    // REQ-11054: cada etapa va aislada; si una lanza, las demás corren igual y el error sale en la respuesta.
    const errores: { etapa: string; error: string }[] = [];
    // REQ-11299: la lectura de Gmail de proveedores (REQ-11295) ya no corre aquí: corre en GitHub Actions
    // (.github/workflows/gmail-proveedores.yml) y entra por /api/proveedores/gmail, porque el Worker está en el tope de 128 variables.
    const reporte = await correrEtapa("revision", () => revisionDiaria({ repo, borrador, hoy, log: console.log, contacto, firma, expedientes, recordatorios, avisarPO }) /* REQ-3430, REQ-11251, REQ-11296, REQ-11286, REQ-11287 */, errores);
    // REQ-10693: lo que llegó a su hora sale ahora; lo cancelado por el PO no. REQ-10762: en modo manual el cron no manda nada.
    const salidas = borradoresEncendido(env) ? await correrEtapa("borradores", () => enviarVencidos({ repo: borradores, enviar, hoy, siteUrl: env.SITE_URL ?? "", avisarPO, log: console.log, modo: modoBorradores(env), anotar: expedientes?.anotar /* REQ-11296 */, guardarHilo /* REQ-11291 */ }, REMITENTE), errores) : null;
    // REQ-1568: lunes 9:00 de México, el resumen semanal (solo con el puente de avisos configurado).
    const resumen = esHoraResumen(hoy) && env.MILA_AVISOS_URL ? await correrEtapa("resumen", () => mandarResumen({ repo, avisar, destinos, hoy, traducir }), errores) : null;
    // REQ-10670 (PO 17-12-2026): todos los días a las 8:00 de México, el resumen diario por WhatsApp a Adri y Claudia.
    // (Desde el 18-12 el resumen diario corre en su propia llamada a las 8:05 CDMX; ver arriba.)
    const resumenDiario = null;
    // REQ-1672: los cambios de tarifa confirmados cuya fecha ya llegó pasan al precio de la página.
    const tarifas = await correrEtapa("tarifas", () => aplicarVigentes(tarifaDeps(env, hoy)), errores);
    return NextResponse.json({ success: errores.length === 0, ...(reporte ?? {}), salidas, resumen, resumenDiario, tarifas, errores });
}
