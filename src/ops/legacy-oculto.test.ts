import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

// REQ-11028 (auditoría 4-12, H28): los archivos sin importador se ocultan de forma reversible en src/_legacy/ (sin borrar).
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? (['node_modules', '.next'].includes(n) ? [] : walk(p)) : [p.replace(/\\/g, '/')];
});
const code = (f: string) => /\.(tsx?|jsx?|mjs)$/.test(f);
const src = walk('src').filter(code);
const vivos = src.filter((f) => !f.startsWith('src/_legacy/'));

/** Resuelve `@/x` o `./x` a un archivo del repo (o null si es de un paquete). */
function resolver(desde: string, spec: string, todos: Set<string>): string | null {
  const base = spec.startsWith('@/') ? join('src', spec.slice(2)) : spec.startsWith('.') ? join(dirname(desde), spec) : null;
  if (!base) return null;
  const b = normalize(base).replace(/\\/g, '/');
  for (const c of [b, `${b}.ts`, `${b}.tsx`, `${b}.js`, `${b}.mjs`, `${b}/index.ts`, `${b}/index.tsx`]) if (todos.has(c)) return c;
  return null;
}
const IMPORT = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|vi\.mock\(\s*['"]([^'"]+)['"]/g;

const MOVIDOS = [
  'components/admin/trips/BasicsSection.tsx', 'components/admin/trips/ContentSection.tsx', 'components/admin/trips/DatesSection.tsx',
  'components/admin/trips/MeetingSection.tsx', 'components/affiliates/AffiliateDisclosure.tsx', 'components/events/EventBookingPayment.tsx',
  'components/events/index.ts', 'components/home/RewardsBanner/RewardsBanner.tsx', 'components/home/RewardsBanner/RewardsChallengeCard.tsx',
  'components/home/RewardsBanner/RewardsChallengesSection.tsx', 'components/home/RewardsBanner/RewardsMetricsCards.tsx',
  'components/tours/index.ts', 'components/ui/Badge.tsx', 'components/ui/IconElement.tsx', 'components/ui/index.ts',
  'lib/db/seed/location-data.ts', 'lib/design-tokens.ts', 'lib/mock-data.ts', 'lib/queries/query-client.ts', 'lib/services/tours-service.ts',
];

describe('REQ-11028: código sin importador oculto en src/_legacy (reversible, sin borrar)', () => {
  it('REQ-11028: los 20 archivos sin importador siguen existiendo, ahora bajo src/_legacy/ con su misma ruta', () => {
    for (const f of MOVIDOS) {
      expect(existsSync(`src/_legacy/${f}`), f).toBe(true);
      expect(existsSync(`src/${f}`), `src/${f} debió moverse`).toBe(false);
    }
  });

  it('REQ-11028: nada del sitio importa de src/_legacy (sigue oculto); para volver, se mueve de regreso a su ruta', () => {
    const todos = new Set(src);
    const usan = vivos.filter((f) => {
      const s = readFileSync(f, 'utf8');
      for (const m of s.matchAll(IMPORT)) {
        const r = resolver(f, m[1] ?? m[2] ?? m[3], todos);
        if (r?.startsWith('src/_legacy/')) return true;
      }
      return /['"]@\/_legacy\//.test(s);
    });
    expect(usan).toEqual([]);
  });

  it('REQ-11028: lo de src/_legacy compila contra el sitio vivo (sus imports resuelven)', () => {
    const todos = new Set(src);
    const rotos: string[] = [];
    for (const f of src.filter((x) => x.startsWith('src/_legacy/'))) {
      for (const m of readFileSync(f, 'utf8').matchAll(IMPORT)) {
        const spec = m[1] ?? m[2] ?? m[3];
        if ((spec.startsWith('.') || spec.startsWith('@/')) && !resolver(f, spec, todos)) rotos.push(`${f} → ${spec}`);
      }
    }
    expect(rotos).toEqual([]);
  });

  it('REQ-11028: fuera de _legacy no queda ningún componente o librería sin importador (scripts de CLI, rutas de Next y pruebas son entradas)', () => {
    const todos = new Set(src);
    const importados = new Set<string>();
    for (const f of vivos) for (const m of readFileSync(f, 'utf8').matchAll(IMPORT)) {
      const r = resolver(f, m[1] ?? m[2] ?? m[3], todos);
      if (r && r !== f) importados.add(r);
    }
    const externos = ['worker.ts', 'package.json', 'wrangler.jsonc', ...readdirSync('.github/workflows').map((w) => `.github/workflows/${w}`)]
      .filter(existsSync).map((f) => readFileSync(f, 'utf8')).join('\n');
    for (const f of vivos) for (const m of readFileSync(f, 'utf8').matchAll(/['"`](src\/[^'"`\s]+\.(?:tsx?|jsx?|mjs))['"`]/g)) importados.add(m[1]);
    const entrada = (f: string) => /\.(test|spec)\.|\.d\.ts$/.test(f) || f.startsWith('src/scripts/')
      || (f.startsWith('src/app/') && /\/(page|layout|route|error|not-found|loading|global-error|template|default|sitemap|robots|opengraph-image|twitter-image|icon|apple-icon|manifest)\.(tsx?|jsx?)$/.test(f))
      || f === 'src/middleware.ts' || f === 'src/instrumentation.ts';
    const huerfanos = vivos.filter((f) => !entrada(f) && !importados.has(f) && !externos.includes(f) && !externos.includes(f.replace(/^src\//, '')));
    expect(huerfanos).toEqual([]);
  });
});
