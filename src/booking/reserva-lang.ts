import { cookies, headers } from 'next/headers';
import { routeLanguageState } from '@/i18n/server';
import { reservaLangFrom, type ReservaLang } from './lib/reserva-extras';

/** REQ-10604: idioma de «Mi reserva» y su voucher (I/O; la regla vive en `lib/reserva-extras.ts`). */
// REQ-10604
export async function reservaLanguage(): Promise<ReservaLang> {
    try {
        const st = await routeLanguageState();
        const hasCookie = !!(await cookies()).get('preferredLanguage')?.value;
        const accept: string | null = (await headers()).get('accept-language');
        return reservaLangFrom({ routeLang: st.lang, fromCookieOrUrl: st.locked || hasCookie, acceptLanguage: accept });
    } catch {
        return 'es';
    }
}
