'use client';

import { useLanguage } from '@/lib/language-context';

// REQ-11927: aviso de fallo al pedir las fechas, con «Reintentar» (UX-26).
export function CalendarError({ onRetry }: { onRetry: () => void }) {
    const { t } = useLanguage();
    return (
        <div role="alert" className="space-y-3 py-6 text-center">
            <p className="text-muted-foreground">{t('tours.availabilityError')}</p>
            <button type="button" onClick={onRetry} className="min-h-11 rounded-lg border border-current px-4 font-semibold">{t('tours.retry')}</button>
        </div>
    );
}
