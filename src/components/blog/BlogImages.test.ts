// REQ-11797: Google tomaba las rutas de las fotos sin extensión (las `key` de React) como enlaces: 60 de sus 404.
import { readFileSync } from 'node:fs';
import { isValidElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { loadPosts } from '@/blog/load';
import { BlogImageBlock } from './BlogImages';

const llaves = (n: ReactNode): string[] =>
  Array.isArray(n) ? n.flatMap(llaves)
  : isValidElement<{ children?: ReactNode }>(n) ? [...(n.key ? [n.key] : []), ...llaves(n.props.children)] : [];

describe('REQ-11797: las fotos del blog no dejan rutas falsas en el HTML', () => {
  it('REQ-11797: ninguna key de un bloque de fotos es una ruta', () => {
    const bloques = loadPosts().flatMap((p) => p.imagenes ?? []);
    expect(bloques.length).toBeGreaterThan(0);
    for (const b of bloques) {
      const k = llaves(BlogImageBlock({ b }));
      expect(k.length).toBeGreaterThan(0);
      expect(k.join(' ')).not.toContain('/');
    }
  });
  it('REQ-11797: el artículo tampoco usa la ruta de la foto como key', () => {
    expect(readFileSync('src/components/blog/ArticleView.tsx', 'utf8')).not.toMatch(/key=\{[^}]*\.src\}/);
  });
});
