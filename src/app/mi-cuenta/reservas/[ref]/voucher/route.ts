import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { accountVoucherDeps } from '@/accounts/deps';
import { loadAccountVoucher } from '@/accounts/voucher';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/** REQ-11365: el titular vuelve a ver su voucher (Tangol) o su boleto (Big Bus). Solo con sesión y su propio correo. */
export async function GET(request: Request, ctx: { params: Promise<{ ref: string }> }) {
    const session = await auth().catch(() => null);
    const email = session?.user?.email;
    if (!email) return NextResponse.redirect(new URL('/mi-cuenta/entrar', request.url));
    const { ref } = await ctx.params;
    const v = await loadAccountVoucher(decodeURIComponent(ref).slice(0, 60), email, accountVoucherDeps()).catch((e) => {
        console.error('[mi-cuenta] voucher:', (e as Error)?.message ?? e);
        return null;
    });
    if (!v) return new NextResponse('No encontramos un voucher para esta reserva en tu cuenta.', { status: 404, headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' } });
    return new NextResponse(v.html, { status: 200, headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8' } });
}
