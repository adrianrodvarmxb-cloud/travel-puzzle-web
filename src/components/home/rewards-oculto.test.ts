import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p.replace(/\\/g, '/')]; });

// REQ-11044 (auditoría 4-12, H44): «Puzzle Rewards» choca con B4 de FREETOUR si se monta; queda oculto, sin borrar.
describe('REQ-11044: los componentes Rewards quedan ocultos (no exportados ni importados)', () => {
  it('REQ-11044: el índice de home ya no exporta RewardsBanner', () => {
    expect(readFileSync('src/components/home/index.ts', 'utf8')).not.toMatch(/export[^\n]*RewardsBanner/);
  });

  it('REQ-11044: nadie fuera de su carpeta importa componentes Rewards', () => {
    const users = walk('src').filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes('/RewardsBanner/') && !f.endsWith('.test.ts')
      && /from ['"][^'"]*RewardsBanner/.test(readFileSync(f, 'utf8')));
    expect(users).toEqual([]);
  });
});
