import type { NextRequest } from 'next/server';
import { handleClientErrorReport, CLIENT_ERROR_MAX_BYTES } from '@/ops/lib/clientError';
import { leerCuerpoConTope } from '@/ops/lib/body-cap';

/**
 * POST /api/client-error — REQ-221: registra errores del navegador con ruta y stack.
 * Se ven en Cloudflare → Workers → travel-puzzle-web → Logs (buscar "client-error").
 * REQ-11294: el cuerpo se lee con tope (también sin Content-Length); más grande → 413 sin leerlo entero.
 */
export async function POST(request: NextRequest) {
  const raw = await leerCuerpoConTope(request, CLIENT_ERROR_MAX_BYTES).catch(() => ''); // REQ-11294
  if (raw === null) return new Response(null, { status: 413 });
  const status = handleClientErrorReport(raw, request.headers.get('user-agent'), (line) => console.error(line));
  return new Response(null, { status });
}
