import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = readFileSync('src/components/home/v2/WhatsAppBubble.tsx', 'utf8');

describe('burbuja de WhatsApp y aviso de cookies', () => {
  it('REQ-12451: en escritorio la burbuja se oculta mientras el aviso de cookies está abierto', () => {
    expect(src).toContain('md:[body:has([data-aviso=cookies])_&]:hidden');
  });
});
