import { lineaAceptacion } from '@/legal/lib/aceptacion';

/** REQ-11363: línea de aceptación antes de pagar (sin casilla), con Términos, contrato Profeco y aviso de privacidad. */
export function AceptaTerminos({ lang, className = 'text-xs text-white/80' }: { lang: string; className?: string }) {
  const l = lineaAceptacion(lang);
  return (
    <p data-acepta-terminos="" className={className}>
      {l.partes.map((p, i) =>
        'href' in p ? (
          <a key={i} href={p.href} target="_blank" rel="noopener" className="underline underline-offset-2">{p.texto}</a>
        ) : (
          <span key={i}>{p.texto}</span>
        ),
      )}
    </p>
  );
}
