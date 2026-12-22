import Link from 'next/link';
import type { ConsejoPilar } from '@/blog/content/eeat';
import type { Author } from '@/blog/content/authors';

/** REQ-11508: experiencia propia del pilar, firmada por su autor (foto, nombre y cargo de /nosotros). */
export function PillarTip({ consejo, author, authorHref }: { consejo: ConsejoPilar; author: Author; authorHref: string | null }) {
  return (
    <aside aria-label="Consejo de Travel Puzzle" className="mx-auto mb-10 max-w-5xl px-4">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#7CC4FF]">Lo que vemos en nuestros viajeros</p>
        <p className="mt-2 text-base leading-relaxed text-white/90">{consejo.texto}</p>
        {consejo.enlace && (
          <p className="mt-2 text-sm text-white/70">
            Fuente: <a href={consejo.enlace.href} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">{consejo.enlace.label}</a>
          </p>
        )}
        <div className="mt-4 flex items-center gap-3">
          {author.photo && <img src={author.photo} alt={author.name} width={40} height={40} loading="lazy" className="h-10 w-10 rounded-full object-cover" />}
          <p className="text-sm text-white/80">{authorHref ? <Link href={authorHref} className="inline-flex min-h-11 items-center font-semibold text-white underline underline-offset-4">{author.name}</Link> : <span className="font-semibold text-white">{author.name}</span>}{author.jobTitle && <>, {author.jobTitle}</>}</p>
        </div>
      </div>
    </aside>
  );
}
