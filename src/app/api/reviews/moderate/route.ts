import { NextRequest, NextResponse } from 'next/server';
import { moderateInputSchema } from '@/reviews/schemas/customer-review';
import { moderateReview } from '@/reviews/customer';
import { customerReviewDeps } from '@/reviews/customer-deps';
import { requireAdmin } from '@/trips/deps';
import { origenPropio } from '@/reviews/lib/origen';

/** POST /api/reviews/moderate — publicar u ocultar con el enlace firmado del correo, o desde el panel con sesión ADMIN (REQ-11021). */
export async function POST(request: NextRequest) {
  const parsed = moderateInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'datos inválidos' }, { status: 400 });
  const result = await moderateReview(parsed.data, customerReviewDeps(), { adminSession: origenPropio(request.headers.get('origin'), process.env.SITE_URL ?? 'https://travelpuzzle.com.mx') && await requireAdmin() }); // REQ-11021, REQ-11094
  const status = result === 'invalid' ? 403 : result === 'not_found' ? 404 : result === 'no_consent' ? 409 : 200;
  return NextResponse.json({ result }, { status });
}
