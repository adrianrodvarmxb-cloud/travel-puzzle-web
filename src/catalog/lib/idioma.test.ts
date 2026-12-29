import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { idiomaCatalogo } from './idioma';

describe('REQ-12233: un idioma inventado no rearma el catálogo', () => {
    it('REQ-12233: solo pasan los seis idiomas', () => {
        for (const l of ['en', 'es', 'pt', 'de', 'fr', 'it']) expect(idiomaCatalogo(l)).toBe(l);
        for (const l of ['a1', 'ES', '', 'es&x=1', 'x'.repeat(500)]) expect(idiomaCatalogo(l)).toBe('en');
    });
    it('REQ-12233: las dos cargas del catálogo normalizan antes de armar la llave', () => {
        const src = readFileSync('src/catalog/snapshot.ts', 'utf8');
        expect(src.match(/language = idiomaCatalogo\(language\);/g)).toHaveLength(2);
    });
});
