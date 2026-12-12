import { credencialesView } from '@/legal/lib/credenciales-vista'; // REQ-11308: sin el texto de /terminos

/**
 * REQ-11243 / REQ-11242 · RNT y contrato de adhesión Profeco de la agencia. Solo presenta (la vista sale de
 * `credenciales.ts`). `caja`: recuadro con el PDF (en /terminos y en la página del contrato); `linea`: una línea discreta.
 */
export function CredencialesAgencia({ lang, variant = 'linea', className = '' }: { lang: string; variant?: 'linea' | 'caja'; className?: string }) {
  const v = credencialesView(lang);
  if (!v.rnt && !v.contrato) return null;
  if (variant === 'caja') {
    return (
      <div data-credenciales="caja" className={`mt-6 rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-[#D5DCEE] ${className}`}>
        {v.contrato && <p className="font-semibold text-white">{v.contrato.label}</p>}
        {v.rnt && <p className="mt-1">{lang === 'es' ? 'Registro Nacional de Turismo' : 'National Tourism Registry'}: {v.rnt.replace(/^RNT /, '')}</p>}
        {v.pdf && (
          <a href={v.pdf.href} target="_blank" rel="noopener" download className="mt-3 inline-block rounded-full bg-[#008DFF] px-4 py-2 text-sm font-bold text-white hover:bg-[#0077D9]">
            {v.pdf.label}
          </a>
        )}
      </div>
    );
  }
  return (
    <span data-credenciales="linea" className={className}>
      {v.rnt}
      {v.rnt && v.contrato && ' · '}
      {v.contrato && <a href={v.contrato.href} className="underline hover:text-white">{v.contrato.label}</a>}
    </span>
  );
}
