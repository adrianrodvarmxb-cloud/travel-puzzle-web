import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const f = (p: string) => readFileSync(p, 'utf8');
/** Líneas de import estático con código (sin `import type`): lo que viaja en el chunk de la ruta. */
const importsEstaticos = (p: string) => f(p).split('\n').filter((l) => /^\s*import\s/.test(l) && !/^\s*import\s+type\s/.test(l)).join('\n');
const FICHA = 'src/app/destinos/[pais]/[ciudad]/[slug]/page.tsx';

// REQ-11396: el LCP móvil lo frena el JS que baja junto con la foto LCP (Lantern). En App Router todos los componentes de
// cliente que importa una ruta bajan en cada visita, se usen o no; aquí se fija que lo que no se pinta al abrir se pida
// después o no se pida.
describe('REQ-11396: menos JS en la primera carga de la ficha', () => {
  it('REQ-11396: «Agregar a mi viaje» no trae zod al abrir la ficha (la validación de la ruta se pide al enviar)', () => {
    const imp = importsEstaticos('src/components/ficha/panel/AddToTripForm.tsx');
    expect(imp).not.toMatch(/cart\/lib\/add-request["']/);
    expect(imp).toMatch(/cart\/lib\/add-form["']/);
    expect(f('src/components/ficha/panel/AddToTripForm.tsx')).toMatch(/await import\(['"]@\/cart\/lib\/add-request['"]\)/);
    expect(importsEstaticos('src/cart/lib/add-form.ts')).not.toMatch(/from ["']zod["']|priced-piece|server-store/); // `import type` no viaja
  });
  it('REQ-11396: add-request.ts conserva su API (mismos textos y mismos avisos de add-form.ts)', async () => {
    const a = await import('@/cart/lib/add-request');
    const b = await import('@/cart/lib/add-form');
    expect(a.addFormCopy).toBe(b.addFormCopy);
    expect(a.addResultMessage).toBe(b.addResultMessage);
    const loc = { source: 'tour' as const, slug: 'lago-escondido', lang: 'es' as const };
    const form = { date: '2027-01-15', adults: '2', children: '1' };
    expect(a.addRequestBody(loc, 'TANGOL-1', form)).toEqual(b.addRequestDraft(loc, 'TANGOL-1', form));
    expect(b.addRequestDraft(loc, 'x', { ...form, date: '' })).toEqual({ ok: false, error: 'Elige la fecha.' });
  });
  it('REQ-11396: la ficha vieja de tours (TourDetailClient) se pide solo cuando esa plantilla se pinta', () => {
    const imp = importsEstaticos(FICHA);
    expect(imp).not.toMatch(/import \{[^}]*\bTourDetailClient\b[^}]*\} from ['"]@\/components\/tours\/one['"]/);
    expect(imp).toMatch(/TourDetailClientLazy/);
    expect(f('src/components/tours/one/TourDetailClientLazy.tsx')).toMatch(/dynamic\(\s*\(\)\s*=>\s*import\(['"]\.\/TourDetailClient['"]\)/);
    expect(f('src/components/tours/one/TourDetailClientLazy.tsx')).not.toMatch(/ssr:\s*false/); // el HTML del servidor sigue igual
  });
});

describe('REQ-11396: menos JS en la primera carga del inicio', () => {
  it('REQ-11396: «Excursiones de un día» no trae los textos de la ficha de viajes en 6 idiomas, solo el «Desde»', () => {
    const imp = importsEstaticos('src/components/home/v2/DayTripsCarousel.tsx');
    expect(imp).not.toMatch(/trips\/lib\/copy["']/);
    expect(imp).toMatch(/trips\/lib\/copy-desde["']/);
  });
  it('REQ-11396: el «Desde» es el mismo de tripCopy en los 6 idiomas y en uno desconocido (cae al inglés)', async () => {
    const { tripCopy } = await import('@/trips/lib/copy');
    const { tripFromLabel } = await import('@/trips/lib/copy-desde');
    for (const l of ['es', 'en', 'pt', 'de', 'fr', 'it', 'xx']) expect(tripFromLabel(l), l).toBe(tripCopy(l).from);
  });
});
