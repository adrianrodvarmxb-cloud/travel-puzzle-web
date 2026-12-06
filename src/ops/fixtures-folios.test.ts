import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// REQ-11041 (auditoría 4-12, H41): las pruebas de la guarda de requisitos ya no escriben folios ficticios literales.
describe('REQ-11041: sin folios ficticios literales en las pruebas de requisitos', () => {
  it('REQ-11041: requisitos-evidencia y folios no citan los folios ficticios de antes', () => {
    const fake = new RegExp(['REQ', '-(90[0-7]|12)\b'].join(''));
    for (const f of ['src/ops/requisitos-evidencia.test.ts', 'src/ops/lib/folios.test.ts']) expect(readFileSync(f, 'utf8'), f).not.toMatch(fake);
  });
});
