import type { Metadata } from 'next';
import { pageOpenGraph } from '@/seo/lib/meta';
import Link from '@/components/i18n/LocalizedLink';
import { notFound } from 'next/navigation';
import { BlogShell } from '@/components/blog/BlogShell';
import { PostCard } from '@/components/blog/PostCard';
import { PageHeader } from '@/components/site/PageHeader';
import { JsonLd } from '@/components/destinations/JsonLd';
import { blogLanguage, blogState } from '@/blog/server';
import { blogLabels, pilarLangs, pillarIn, postsIn } from '@/blog/lib/i18n';
import { localeAlternates } from '@/i18n/lib/alternates';
import { cardModel } from '@/blog/lib/view';
import { pillarBySlug, commercialHref } from '@/blog/lib/pillars';
import { pillarPath, postsDelPilar } from '@/blog/lib/registry';
import { crumbsBreadcrumb } from '@/seo/lib/listing-ld';
import { consejoDelPilar } from '@/blog/lib/eeat';
import { AUTHORS } from '@/blog/content/authors';
import { PillarTip } from '@/components/blog/PillarTip';
import { PillarGuide } from '@/components/blog/PillarGuide';
import { BlogHero } from '@/components/blog/BlogImages';
import { fotoDelBlog, guiaDelPilar, guiasDelPilar } from '@/blog/lib/pillar-guide';
import { guidesIndexFor } from '@/destinations/guias';
import { regionDePilar, regionH1, regionPath } from '@/destinations/lib/regiones';

export const dynamic = 'force-dynamic';

type Params = Promise<{ pilar: string }>;

// REQ-3450: el pilar y sus entradas en el idioma de la página; sin entradas en ese idioma, 404.
async function load(slug: string) {
  const s = blogState();
  const l = await blogLanguage();
  const base = pillarBySlug(slug);
  if (!s.flags.enabled || !l || !base || base.status !== 'activo') return null;
  const mine = postsDelPilar(base.slug, s.visible);
  const posts = postsIn(mine, l.lang);
  const guia = guiaDelPilar(base.slug, l.lang, s.flags.showDrafts); // REQ-11761; REQ-12050: con guía hay página aunque falten artículos
  return posts.length || guia ? { ...s, guia, pillar: pillarIn(base, l.lang), posts, lang: l.lang, hreflang: l.hreflang, langs: pilarLangs(mine) } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const d = await load((await params).pilar);
  if (!d) return {};
  const a = localeAlternates({ siteUrl: d.siteUrl, path: pillarPath(d.pillar.slug), lang: d.lang, langs: d.langs });
  const canonical = d.lang === 'es' ? pillarPath(d.pillar.slug) : a.canonical;
  const title = blogLabels(d.lang).pillarTitle(d.pillar.h1);
  const description = d.pillar.intro.slice(0, 155);
  return {
    title,
    description,
    alternates: { canonical, ...(d.hreflang && a.languages ? { languages: a.languages } : {}) },
    openGraph: pageOpenGraph({ title, description, url: canonical, lang: d.lang }), // REQ-11280
    ...(d.posts.every((p) => p.draft) && !d.guia?.aprobado ? { robots: { index: false, follow: true } } : {}),
  };
}

/** REQ-259: página pilar. Sin artículos visibles del pilar, o pilar bloqueado = 404. Resúmenes desde el registro. */
export default async function PillarPage({ params }: { params: Params }) {
  const d = await load((await params).pilar);
  if (!d) notFound();
  const L = blogLabels(d.lang);
  const href = pillarPath(d.pillar.slug);
  const crumbs = [{ name: L.home, href: '/' }, { name: 'Blog', href: '/blog' }, { name: d.pillar.name, href }]; // REQ-11274
  const consejo = consejoDelPilar(d.pillar.slug, d.lang); // REQ-11508
  const { guia } = d;
  const portada = guia && fotoDelBlog(guia.portada, d.visible);
  const ciudades = guiasDelPilar(d.pillar, guidesIndexFor(d.lang)); // REQ-11761
  const region = d.flags.primeraPieza ? regionDePilar(d.pillar.slug) : null; // REQ-11955
  return (
    <BlogShell>
      {/* REQ-11274: un solo arreglo para las migas visibles y el BreadcrumbList */}
      <JsonLd data={[crumbsBreadcrumb(d.siteUrl, crumbs)]} />
      <PageHeader crumbs={crumbs} eyebrow={d.pillar.name} title={d.pillar.h1} lead={d.pillar.intro}>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={commercialHref(d.pillar, d.flags.primeraPieza)} className="inline-flex min-h-11 items-center rounded-full bg-[#008DFF] px-5 text-sm font-semibold text-white hover:bg-[#2EA0FF]">{d.pillar.commercial.label} →</Link>
          {region && <Link href={regionPath(region)} className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white hover:bg-white/10">{regionH1(region, d.lang)}</Link>}
        </div>
      </PageHeader>
      {portada && <BlogHero img={portada} />}
      {guia && <PillarGuide guia={guia} toc={L.toc} posts={d.visible} />}
      {consejo && <PillarTip consejo={consejo} author={AUTHORS[consejo.autor]} authorHref={d.nosotros ? '/nosotros#equipo' : null} />}
      {d.posts.length > 0 && <section className="mx-auto max-w-5xl px-4 pb-16">
        <h2 className="font-display text-2xl font-bold text-white">{L.pillarPosts}</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{d.posts.map((p) => <PostCard key={p.slug} p={cardModel(p, d.lang)} />)}</div>
      </section>}
      {ciudades.length > 0 && (
        <section className="mx-auto max-w-5xl px-4 pb-16">
          <h2 className="font-display text-2xl font-bold text-white">{L.cityGuides}</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {ciudades.map((c) => <li key={c.href}><Link href={c.href} className="inline-flex min-h-11 items-center rounded-full border border-white/15 px-4 text-sm text-white hover:border-[#2EA0FF]">{c.nombre}</Link></li>)}
          </ul>
        </section>
      )}
    </BlogShell>
  );
}
