import type { GuiaPilar } from '@/blog/content/pilares';
import { headingId, tocFor } from '@/blog/lib/toc';
import type { Post } from '@/blog/lib/schema';
import { fotoDelBlog } from '@/blog/lib/pillar-guide';
import { BlogImageBlock } from './BlogImages';
import { Inline } from './Inline';

/** REQ-11761: texto propio del pilar: respuesta primero, «En esta página» y secciones. */
export function PillarGuide({ guia, toc, posts }: { guia: GuiaPilar; toc: string; posts: Post[] }) {
  const foto = (ref?: string) => {
    const f = ref && fotoDelBlog(ref, posts);
    return f ? <BlogImageBlock b={{ formato: 'columna', despues: 0, fotos: [f] }} /> : null;
  };
  const indice = tocFor(guia.sections.map((s) => s.h2));
  return (
    <article className="mx-auto max-w-5xl px-4 pb-12 pt-8 leading-relaxed text-white/90 [&>*]:max-w-3xl">
      {guia.apertura && <p className="mb-4 text-xl font-semibold text-white">{guia.apertura}</p>}
      <p className="text-lg text-white"><Inline text={guia.respuesta} /></p>
      {indice.length > 0 && (
        <nav aria-label={toc} className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="font-semibold text-white">{toc}</p>
          <ul className="mt-2">{indice.map((t) => <li key={t.id}><a href={`#${t.id}`} className="inline-flex min-h-11 items-center text-[#7CC4FF] hover:underline">{t.label}</a></li>)}</ul>
        </nav>
      )}
      {guia.sections.map((s) => (
        <section key={s.h2} className="mt-10">
          <h2 id={headingId(s.h2)} className="scroll-mt-24 font-display text-2xl font-bold text-white">{s.h2}</h2>
          <p className="mt-3"><Inline text={s.answer} /></p>
          {s.list && <ul className="mt-4 list-disc space-y-2 pl-6">{s.list.map((li) => <li key={li}><Inline text={li} /></li>)}</ul>}
          {foto(s.foto)}
        </section>
      ))}
    </article>
  );
}
