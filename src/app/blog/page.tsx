import type { Metadata } from 'next';
import { pageOpenGraph } from '@/seo/lib/meta';
import Link from '@/components/i18n/LocalizedLink';
import { notFound } from 'next/navigation';
import { BlogShell } from '@/components/blog/BlogShell';
import { PostCard } from '@/components/blog/PostCard';
import { PageHeader } from '@/components/site/PageHeader';
import { JsonLd } from '@/components/destinations/JsonLd';
import { blogLanguage, blogState } from '@/blog/server';
import { blogLabels, blogLangs, postsIn } from '@/blog/lib/i18n';
import { localeAlternates } from '@/i18n/lib/alternates';
import { cardModel } from '@/blog/lib/view';
import { pillarsWithPosts, pillarPath } from '@/blog/lib/registry';
import { pillarIn } from '@/blog/lib/i18n';
import { crumbsBreadcrumb } from '@/seo/lib/listing-ld';
import { blogIndexJsonLd } from '@/blog/lib/seo';
import { postPath } from '@/blog/lib/registry';
import { localizedUrl } from '@/i18n/lib/alternates';

export const dynamic = 'force-dynamic';

const TITLE: Record<string, string> = { es: 'Blog de viajes desde México', en: 'Travel blog', pt: 'Blog de viagens', fr: 'Blog voyage', de: 'Reiseblog', it: 'Blog di viaggi' };

export async function generateMetadata(): Promise<Metadata> {
  const { visible, siteUrl } = blogState();
  const l = await blogLanguage();
  if (!l) return {};
  const posts = postsIn(visible, l.lang);
  // REQ-3450: canonical por idioma y hreflang es/en cuando hay entradas en inglés.
  const a = localeAlternates({ siteUrl, path: '/blog', lang: l.lang, langs: blogLangs(visible) });
  const canonical = l.lang === 'es' ? '/blog' : a.canonical;
  const description = blogLabels(l.lang).indexDescription;
  const title = TITLE[l.lang] ?? TITLE.en; // REQ-11758, REQ-11932
  return {
    title,
    description,
    alternates: { canonical, ...(l.hreflang && a.languages ? { languages: a.languages } : {}) },
    openGraph: pageOpenGraph({ title, description, url: canonical, lang: l.lang }), // REQ-11280
    ...(posts.every((p) => p.draft) ? { robots: { index: false, follow: true } } : {}),
  };
}

/** REQ-253…263: índice del blog. Apagado o sin artículos visibles = 404 (no se enlaza una sección vacía). */
export default async function BlogIndex() {
  const { flags, visible: all, siteUrl } = blogState();
  const l = await blogLanguage();
  // REQ-3450: en inglés solo las entradas con versión en inglés; sin ninguna, 404.
  const visible = l ? postsIn(all, l.lang) : [];
  if (!flags.enabled || !l || !visible.length) notFound();
  const L = blogLabels(l.lang);
  const [first, ...rest] = visible.map((p) => cardModel(p, l.lang));
  const pillars = pillarsWithPosts(visible, l.lang).map((p) => pillarIn(p, l.lang));
  const crumbs = [{ name: L.home, href: '/' }, { name: 'Blog', href: '/blog' }]; // REQ-11274
  return (
    <BlogShell>
      {/* REQ-11274: un solo arreglo para las migas visibles y el BreadcrumbList */}
      <JsonLd data={[crumbsBreadcrumb(siteUrl, crumbs), blogIndexJsonLd({ siteUrl, url: localizedUrl(siteUrl, '/blog', l.lang), lang: l.lang, posts: visible.map((p) => ({ title: p.title, path: postPath(p), publishedAt: p.publishedAt, draft: p.draft })) }) /* REQ-11283 */]} />
      <PageHeader crumbs={crumbs} eyebrow="Blog" title="Blog" lead={L.indexLead}>
        {pillars.length > 1 && (
          <nav aria-label={L.filter} className="mt-6 flex flex-wrap gap-2">
            {pillars.map((p) => <Link key={p.slug} href={pillarPath(p.slug)} className="inline-flex min-h-9 items-center rounded-full border border-white/20 px-4 text-sm text-white hover:bg-white/10">{p.name}</Link>)}
          </nav>
        )}
      </PageHeader>
      <section className="mx-auto max-w-5xl space-y-6 px-4 pb-16">
        <h2 className="sr-only">{L.all.replace("← ", "")}</h2>{/* REQ-11920: las tarjetas son h3; sin h2 el orden saltaba */}
        <PostCard p={first} featured heading="h2" />
        {rest.length > 0 && <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{rest.map((p) => <PostCard key={p.href} p={p} heading="h2" />)}</div>}
      </section>
    </BlogShell>
  );
}
