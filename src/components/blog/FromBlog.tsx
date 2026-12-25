import Link from '@/components/i18n/LocalizedLink';
import { PostCard, type PostCardModel } from './PostCard';

const COPY = {
  es: { title: 'Del blog', all: 'Ver todos los artículos' },
  en: { title: 'From the blog', all: 'See all articles' },
  // REQ-11520
  pt: { title: 'Do blog', all: 'Ver todos os artigos' },
  fr: { title: 'Du blog', all: 'Voir tous les articles' },
  de: { title: 'Aus dem Blog', all: 'Alle Artikel ansehen' },
  it: { title: 'Dal blog', all: 'Vedi tutti gli articoli' },
} as const;

/** REQ-11268: artículos del blog en el inicio, el país y la ciudad. Sin artículos no pinta nada. Sin hooks. Con varias guías ninguna va en azul: un solo botón principal por sección. */
export function FromBlog({ cards, guides, lang, className = 'mt-12' }: { cards: PostCardModel[]; guides: { href: string; label: string }[]; lang: string; className?: string }) {
  if (!cards.length && !guides.length) return null;
  const c = COPY[lang as keyof typeof COPY] ?? COPY.es;
  return (
    <section id="blog" aria-labelledby="del-blog" className={className}>
      <h2 id="del-blog" className="font-display text-2xl font-semibold text-white">{c.title}</h2>
      {cards.length > 0 && <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{cards.map((p) => <PostCard key={p.href} p={p} lazy />)}</div>}
      <div className="mt-5 flex flex-wrap gap-3">
        {guides.map((g) => <Link key={g.href} href={g.href} className={`inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white ${guides.length > 1 ? 'border border-white/20 hover:bg-white/10' : 'bg-tp-cta hover:bg-tp-cta-hover'}`}>{g.label}</Link>)}
        <Link href="/blog" className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white hover:bg-white/10">{c.all}</Link>
      </div>
    </section>
  );
}
