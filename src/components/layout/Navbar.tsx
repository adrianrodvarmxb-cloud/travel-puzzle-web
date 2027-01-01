'use client';
import { ariaCopy } from '@/i18n/lib/aria-copy';
import { useFeatureFlags } from '@/components/providers/FeatureFlags';
import { headerLinks, mobileSectionLinks, sessionNavLinks, adminPanelLinks, ACCOUNT_PAGES_READY, LEGACY_DASHBOARD_LINKS, ACCOUNT_ROUTES } from '@/layout/lib/nav-model';
import { PASSWORD_SIGNUP_ENABLED } from '@/accounts/lib/password';

import React, { useEffect, useRef, useState } from 'react';
import Link from '@/components/i18n/LocalizedLink';
import { usePathname, useRouter } from 'next/navigation';
import { splitLocale } from '@/i18n/lib/path';
import { useLocalizedHref } from '@/components/i18n/useLocalizedHref';
import { useSession, signOut } from 'next-auth/react';
import { useLanguage } from '@/lib/language-context';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { SLOGAN } from '@/home/lib/slogan';
import { PlatformTextLogo } from '@/components/layout/PlatformTextLogo';
import { Button } from '@/components/ui/Button';
import { Dropdown } from '@/components/ui/Dropdown';
import { ACCOUNTS_ENABLED } from '@/lib/features';
import { isActiveLink } from '@/home/lib/sections';
import { regionLinks } from '@/destinations/lib/regiones'; // REQ-11609
import { cartCopy } from '@/cart/lib/copy';
import {
  MenuIcon,
  CloseIcon,
} from '@/assets/svg';

// REQ-11772: `overHero` = transparente sobre la portada (inicio) hasta que se baja.
const SKIP: Record<string, string> = { es: 'Saltar al contenido', en: 'Skip to content', pt: 'Ir para o conteúdo', fr: 'Aller au contenu', de: 'Zum Inhalt springen', it: 'Vai al contenuto' };

export const Navbar = ({ overHero = false }: { overHero?: boolean } = {}) => {
  const { data: session } = useSession();
  const user = session?.user;
  const { t, language } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const localize = useLocalizedHref();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  // REQ-11935: Escape cierra el menú y devuelve el foco a su botón.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const cerrar = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMobileMenuOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", cerrar);
    return () => document.removeEventListener("keydown", cerrar);
  }, [mobileMenuOpen]);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!overHero) return;
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [overHero]);
  const clear = overHero && !scrolled && !mobileMenuOpen;

  // REQ-068; REQ-655: se compara sin el prefijo de idioma.
  // REQ-11609: en una región se marca la región, no también «Destinos».
  const isActive = (path: string) => {
    const rest = splitLocale(pathname ?? '').rest;
    if (path === '/destinos' && regionLinks('es').some((r) => isActiveLink(rest, r.href))) return false;
    return isActiveLink(rest, path);
  };

  const handleSignOut = async () => {
    await signOut({ redirect: false });
    router.push(localize('/'));
    router.refresh();
  };

  // Navigation links based on auth state
  const { transfers, primeraPieza, dayTrips, pages, armaTuViaje } = useFeatureFlags();
  // REQ-093: Destinos solo con PRIMERA_PIEZA_ENABLED; apagada, el menú queda igual que hoy.
  // REQ-600: «La Primera Pieza» fuera del menú (MENU_PRIMERA_PIEZA en src/tours/lib/menu.ts).
  // REQ-1400 (PO, 7 nov 2026): header = Destinos · Experiencias · Traslados · Blog (Blog solo con artículos visibles).
  const publicLinks = headerLinks({
    labels: { destinos: ariaCopy(language).destinos, tours: t('nav.tours'), transfers: t('nav.transfers'), blog: 'Blog' },
    transfers: !!transfers,
    primeraPieza: !!primeraPieza,
    blog: !!pages?.blog,
    regiones: regionLinks(language), // REQ-11609
    armaTuViaje: armaTuViaje ? cartCopy(language).eyebrow : undefined,
  });

  // REQ-1531: enlaces del Panel viejo (/dashboard/*) ocultos tras LEGACY_DASHBOARD_LINKS; esas páginas no existen.
  const legacyDashboardLinks = [
    { href: '/dashboard', label: t('nav.dashboard.overview'), icon: '📊' },
    { href: '/dashboard/tours', label: t('nav.dashboard.manageTours'), icon: '🏷️' },
    { href: '/dashboard/bookings', label: t('nav.dashboard.manageBookings'), icon: '📋' },
    { href: '/dashboard/users', label: t('nav.dashboard.manageUsers'), icon: '👥' },
    { href: '/dashboard/api-config', label: t('nav.dashboard.apiConfig'), icon: '⚙️' },
  ];
  const dashboardLinks = LEGACY_DASHBOARD_LINKS ? legacyDashboardLinks : adminPanelLinks(language);

  // REQ-1530: con o sin sesión, el mismo header público; «Mis Reservas» solo cuando exista la página.
  const navLinks = sessionNavLinks(publicLinks, { loggedIn: !!user, accountPagesReady: ACCOUNT_PAGES_READY, myBookingsLabel: t('nav.myBookings') });

  return (
    <>
    <nav className="sticky top-0 z-50 shadow-[0_1px_0] shadow-white/10 bg-[#070D24]/95 backdrop-blur-xl transition-colors data-[clear=true]:shadow-white/30 data-[clear=true]:bg-[#070D24]/50 data-[clear=true]:backdrop-blur-none" data-clear={clear} onBlur={(e) => { if (mobileMenuOpen && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setMobileMenuOpen(false); }} /* REQ-11978 */>{/* REQ-11603: menú de cristal */}
      {/* REQ-11977 */}
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-[#0A1330]">{SKIP[language] ?? SKIP.es}</a>
      {/* REQ-11142: 64 px en celular (sin el py-2); escritorio igual. */}
      <div className="container mx-auto px-4 md:py-2">
        <div className="flex items-center justify-between h-16">

          {/* Left: Logo + Brand */}
          <div className="flex items-center gap-2">
            <Link href="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
              {/* REQ-12534: una sola marca (globo + nombre + eslogan); el logo redondo traía el nombre dibujado y lo repetía. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/icono-tp-320.webp" alt="" width={56} height={56} className="h-12 w-auto md:h-14" />
              <span className="flex flex-col leading-none">
                <PlatformTextLogo size="md" color="text-white" layout="brand" onPhoto={clear} className="max-sm:text-lg" />
                <span className="font-slogan mt-1 whitespace-nowrap text-sm text-[#EAF54F] md:text-base">{SLOGAN[language] ?? SLOGAN.es}</span>
              </span>
            </Link>
          </div>

          {/* Center: Nav Links (Desktop) */}
          <div className="hidden md:flex items-center gap-5 xl:gap-6">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`${'lgOnly' in link && link.lgOnly ? 'hidden lg:inline ' : ''}whitespace-nowrap text-sm font-medium transition-colors ${isActive(link.href)
                  ? 'text-white border-b-2 border-white'
                  : 'text-white border-b-2 border-transparent hover:border-white/60'
                  }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Right: Auth Buttons / User Menu + Language Switcher */}
          <div className="flex items-center gap-3">
            {/* Language Switcher */}
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>

            {!user ? (
              // Public: Login + Sign Up (solo con cuentas activas)
              // REQ-1595: un solo «Entrar» (enlace al correo o Google); el registro con contraseña queda oculto (REQ-1592).
              ACCOUNTS_ENABLED && <>
                <Link href={ACCOUNT_ROUTES.signIn} className="hidden md:inline-flex items-center rounded-md h-9 px-4 text-sm font-medium text-white hover:bg-white/10">{t('nav.signin')}</Link>
                {PASSWORD_SIGNUP_ENABLED && <Link href="/signup" className="hidden md:block">
                  <Button variant="primary" size="sm">
                    {t('nav.signup')}
                  </Button>
                </Link>}
              </>
            ) : (
              // Authenticated: Dashboard Dropdown (Admin) + User Dropdown
              <>
                {/* Dashboard Dropdown (Admin Only) */}
                {user.role === 'ADMIN' && (
                  <Dropdown
                    classNameWrapper="hidden md:block"
                    dropdownClassName="w-56"
                    buttonContent={
                      <>
                        <span>🎛️</span>
                        <span className="text-white">{t('nav.dashboard.label')}</span>
                      </>
                    }
                  >
                    {dashboardLinks.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-muted transition-colors"
                      >
                        <span className="text-lg">{link.icon}</span>
                        {link.label}
                      </Link>
                    ))}
                  </Dropdown>
                )}

                {/* User Dropdown */}
                <Dropdown
                  classNameWrapper="hidden md:block py-6"
                  dropdownClassName="w-48"
                  buttonContent={
                    <>
                      <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-white font-semibold backdrop-blur-sm">
                        {user.name?.charAt(0).toUpperCase() || ''}
                      </div>
                      <span className="hidden lg:block text-white">{user.name}</span>
                    </>
                  }
                >
                  {/* REQ-1530: Perfil solo cuando exista la página */}
                  {ACCOUNT_PAGES_READY && <Link
                    href={ACCOUNT_ROUTES.account}
                    className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-muted transition-colors"
                  >
                    <span>⚙️</span>
                    {t('nav.account')}
                  </Link>}
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
                  >
                    <span>🚪</span>
                    {t('nav.user.logout')}
                  </button>
                </Dropdown>
              </>
            )}

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden -my-0.5 -ml-0.5 p-2.5 text-white hover:bg-white/10 rounded-md transition-colors" // REQ-10933: 44 px · REQ-12440: sin margen derecho, desbordaba 2 px
              ref={menuButton}
              aria-label={t('nav.menu')}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div data-menu-open="" /* REQ-11939 */ className="md:hidden py-4 border-t border-tp-blue-dark">
            {/* Mobile Nav Links */}
            <div className="flex flex-col gap-2 mb-4">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${isActive(link.href)
                    ? 'bg-white/20 text-white'
                    : 'text-white hover:bg-white/10'
                    }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {/* Secciones del inicio (decisión del PO, 3 nov 2026); REQ-068: se derivan de la lista única */}
            <div className="mb-4 border-t border-white/15 pt-3">
              {mobileSectionLinks(language, dayTrips).map((s) => (
                <Link
                  key={s.id}
                  href={s.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-baseline gap-3 rounded-md px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10"
                >
                  <span className="font-mono text-xs text-[#EAF54F]">{s.number}</span>
                  {s.label}
                </Link>
              ))}
            </div>

            {/* Mobile Language Switcher */}
            <div className="px-4 py-2 mb-4">
              <LanguageSwitcher />
            </div>

            {/* Mobile Auth Buttons or User Menu */}
            {!user ? (
              ACCOUNTS_ENABLED && <div className="flex flex-col gap-2 px-4">
                <Link href={ACCOUNT_ROUTES.signIn} onClick={() => setMobileMenuOpen(false)} className="inline-flex items-center justify-center rounded-md font-medium text-white hover:bg-white/10 h-9 px-4 text-sm w-full">{t('nav.signin')}</Link>
                {PASSWORD_SIGNUP_ENABLED && <Link href="/signup" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="primary" size="sm" className="w-full">
                    {t('nav.signup')}
                  </Button>
                </Link>}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {/* Mobile Dashboard Links (Admin Only) */}
                {user.role === 'ADMIN' && (
                  <div className="px-4 mb-2">
                    <p className="text-xs font-semibold text-white uppercase mb-2">
                      {t('nav.dashboard.label')}
                    </p>
                    {dashboardLinks.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-white hover:bg-white/10 rounded-md transition-colors"
                      >
                        <span>{link.icon}</span>
                        {link.label}
                      </Link>
                    ))}
                  </div>
                )}

                {/* Mobile User Links */}
                <div className="px-4">
                  <p className="text-xs font-semibold text-white uppercase mb-2">
                    {user.name}
                  </p>
                  {ACCOUNT_PAGES_READY && <Link
                    href={ACCOUNT_ROUTES.account}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-white hover:bg-white/10 rounded-md transition-colors"
                  >
                    <span>⚙️</span>
                    {t('nav.account')}
                  </Link>}
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleSignOut();
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2 text-sm text-white hover:bg-tp-red rounded-md transition-colors"
                  >
                    <span>🚪</span>
                    {t('nav.user.logout')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
    <span id="contenido" tabIndex={-1} />
    </>
  );
};

