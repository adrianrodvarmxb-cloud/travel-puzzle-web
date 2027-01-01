'use client';

import { ariaCopy } from '@/i18n/lib/aria-copy';
import Link from '@/components/i18n/LocalizedLink';
import { useEffect, useState } from 'react';
import { useLanguage } from '@/lib/language-context';
import { homeCopy, waLink } from '@/home/lib/copy';
import { LEGAL_PATHS, legalLabels } from '@/legal/lib/labels';
import { useFeatureFlags } from '@/components/providers/FeatureFlags';
import { footerColumns, type NavLink } from '@/layout/lib/nav-model';
import { PILLARS } from '@/blog/lib/pillars';
import { CredencialesAgencia } from '@/components/legal/CredencialesAgencia';
import { altoImpactoLinks, regionLinks } from '@/destinations/lib/regiones';

export interface FooterContact {
  whatsapp?: string;
  email?: string;
  socials: { name: string; url: string }[];
}

/** El logo animado ya trae el lema; el texto aparte lo repetía (decisión del PO, 3 nov 2026). */
const SHOW_FOOTER_SLOGAN = false;

/** REQ-1400: grupo del pie. Escritorio: siempre abierto. Móvil: acordeón (botón de 44 px, aria-expanded), cerrado al cargar. */
function FooterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (window.matchMedia('(max-width: 767px)').matches) setOpen(false);
  }, []);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center justify-between font-mono text-xs uppercase tracking-[0.3em] text-white/50 md:pointer-events-none md:min-h-0"
      >
        {title}
        <span aria-hidden className="md:hidden">{open ? '−' : '+'}</span>
      </button>
      <div className={`${open ? '' : 'hidden '}mb-3 mt-1 space-y-2 text-sm md:mb-0 md:mt-2 md:block`}>{children}</div>
    </div>
  );
}

const isExternal = (href: string) => href.startsWith('http') || href.startsWith('mailto:');

const ICON: Record<string, string> = { Instagram: 'instagram', Facebook: 'facebook', TikTok: 'tiktok', YouTube: 'youtube' };

/** `helpEnabled`: muestra el enlace a /ayuda (mismo interruptor que las reservas en línea). */
export function SiteFooter({ contact, helpEnabled = false }: { contact: FooterContact; helpEnabled?: boolean }) {
  const { language, t } = useLanguage();
  const c = homeCopy(language);
  const wa = waLink(contact.whatsapp, c.expertWa);
  const legal = legalLabels(language);
  // REQ-241: Nosotros, Contacto, Blog… solo con su bandera. D9: el año llega del servidor (INC-001).
  const { pages, year, primeraPieza, transfers, guideLinks } = useFeatureFlags();
  // REQ-11609 REQ-11610: regiones en «Explora» y «Destinos que sorprenden» en su propia columna.
  // REQ-1400: pie por columnas Explora · Empresa · Ayuda (reglas en src/layout/lib/nav-model.ts).
  const columns = footerColumns({
    lang: language,
    labels: { destinos: ariaCopy(language).destinos, tours: t('nav.tours'), transfers: t('nav.transfers'), blog: 'Blog' },
    transfers: !!transfers,
    primeraPieza: !!primeraPieza,
    blog: !!pages?.blog,
    pages,
    helpEnabled,
    whatsappUrl: wa ?? undefined,
    email: contact.email,
    regiones: regionLinks(language),
    sorprenden: altoImpactoLinks(language),
    // REQ-1400: pilares activos del blog (clúster temático, ver src/blog/lib/pillars.ts).
    pillars: PILLARS.filter((p) => p.status === 'activo').map((p) => ({ href: `/blog/${p.slug}`, label: p.name })),
    // REQ-3335 (gate A3): guías de ciudad del idioma; reemplazan a los pilares del blog en la columna «Guías».
    guides: guideLinks ? (guideLinks[language] ?? []) : undefined,
  });

  return (
    // REQ-11072 (pedido de ficha C6): en celular, sin huecos grandes entre grupos (acordeones pegados con una línea fina).
    <footer data-pie="compacto" className="bg-[#0A1330] px-4 pb-24 pt-8 text-white/80 md:pb-12 md:pt-12">
      <div className="h-1 w-full bg-[linear-gradient(90deg,#008DFF,#EAF54F,#C12909)]" />
      <div className="container mx-auto mt-6 grid max-w-6xl gap-0 divide-y divide-white/10 md:mt-10 md:grid-cols-4 md:gap-10 md:divide-y-0">
        <div className="pb-4 md:pb-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-animado-tp-oscuro.gif" alt="Travel Puzzle" width={120} height={96} loading="lazy" decoding="async" className="h-auto w-[120px]" /* REQ-1564 */ />
          {SHOW_FOOTER_SLOGAN && <p className="mt-3 font-mono text-xs uppercase tracking-[0.3em] text-[#EAF54F]">{c.footerSlogan}</p>}
        </div>
        {columns.map((col) => (
          <FooterGroup key={col.title} title={col.title}>
            {col.links.map((l: NavLink) => isExternal(l.href)
              ? <a key={l.href} href={l.href} target={l.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="block hover:text-white">{l.label}</a>
              : <Link key={l.href} href={l.href} className="block hover:text-white">{l.label}</Link>)}
          </FooterGroup>
        ))}
        {contact.socials.length > 0 && (
          <div className="pt-4 md:pt-0">
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-white/50">{c.footerFollow}</p>
            <div className="mt-3 flex gap-3">
              {contact.socials.map((s) => (
                <a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.name} className="transition-opacity hover:opacity-80">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/brand/social/${ICON[s.name] ?? 'instagram'}.png`} alt={s.name} width={36} height={36} loading="lazy" decoding="async" /* REQ-1564 */ />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
      <p className="container mx-auto mt-6 max-w-6xl border-t md:mt-10 border-white/10 pt-6 text-xs text-white/50">
        {c.footerRights(year ?? new Date().getFullYear())} · travelpuzzle.com.mx
        {' · '}<Link href={LEGAL_PATHS.terms} className="inline-block py-1.5 hover:text-white">{legal.terms}</Link>
        {' · '}<Link href={LEGAL_PATHS.privacy} className="inline-block py-1.5 hover:text-white">{legal.privacy}</Link>
        {/* REQ-12272: los dos enlaces legales miden 28 px. */}
        {/* REQ-11243: RNT y contrato Profeco en el pie de todas las páginas (fichas, reserva y pago incluidas), como los referentes. */}
        <CredencialesAgencia lang={language} className="mt-2 block" />
      </p>
    </footer>
  );
}
