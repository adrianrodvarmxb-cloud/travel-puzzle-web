'use client';
import Link from '@/components/i18n/LocalizedLink';
import { useOptionalLanguage } from '@/lib/language-context';
import { ariaMenores } from '@/i18n/lib/aria-menores-copy';

/** REQ-100: migas visibles (acompañan al BreadcrumbList del JSON-LD). Cliente: el nombre del `nav` va en el idioma del sitio (REQ-12364).
 *  REQ-10933: cada liga mide 44 px de toque (relleno con margen negativo: no mueve el diseño). */
export function Breadcrumbs({ items }: { items: { name: string; href: string }[] }) {
    const lang = useOptionalLanguage()?.language ?? 'es';
    return (
        <nav aria-label={ariaMenores(lang).migas} className="text-sm text-[#A9B6D6]">
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {items.map((c, i) => (
                    <li key={c.href} className="flex min-w-0 items-center gap-2">
                        {i > 0 && <span aria-hidden className="text-[#5E6E96]">›</span>}
                        {i === items.length - 1 ? (
                            <span aria-current="page" className="truncate text-[#E3E9F7]">{c.name}</span>
                        ) : (
                            <Link href={c.href} className="-mx-2 -my-3 px-2 py-3 inline-block hover:text-white hover:underline">{c.name}</Link>
                        )}
                    </li>
                ))}
            </ol>
        </nav>
    );
}
