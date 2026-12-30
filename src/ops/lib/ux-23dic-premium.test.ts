import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const f = (p: string) => readFileSync(p, 'utf8');
const reservar = f('src/app/reservar/[slug]/page.tsx');

describe('auditoría premium 23 dic', () => {
  it('REQ-12284: /reservar tiene h1 y un paso directo sin fecha vuelve a elegir fecha', () => {
    // El h1 visible del resumen (REQ-11937) es el único: la página no agrega otro.
    expect(f('src/components/reserva/FlowStepper.tsx')).toMatch(/<h1[^>]*>\{s\.title\}<\/h1>/);
    expect(reservar).not.toContain('<h1');
    expect(reservar).toContain("(query.paso === 'people' || query.paso === 'details') && !query.fecha) redirect(base.steps[0].href)");
  });
  it('REQ-12285: el índice del blog no salta de h1 a h3', () => {
    expect(f('src/app/blog/page.tsx').match(/<PostCard [^>]*heading="h2"/g)).toHaveLength(2);
    expect(f('src/components/blog/PostCard.tsx')).toContain("heading: Heading = 'h3'");
  });
  it('REQ-12286: la página 404 tiene <main>', () => {
    expect(f('src/app/not-found.tsx')).toMatch(/<main[\s\S]*<h1[\s\S]*<\/main>/);
  });
});
