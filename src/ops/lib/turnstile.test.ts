import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { bloqueoTurnstile, RUTAS_TURNSTILE } from './turnstile';
import { SECURITY_HEADERS } from './security-headers';

const post = (path: string, token?: string) =>
  new Request(`https://travelpuzzle.com.mx${path}`, { method: 'POST', headers: { 'cf-connecting-ip': '1.2.3.4', ...(token ? { 'cf-turnstile-response': token } : {}) } });
const dice = (success: boolean) => vi.fn(async () => Response.json({ success }));
const on = { secret: 's', siteKey: 'k' };

describe('REQ-12472: Turnstile invisible en los formularios', () => {
  it('REQ-12472: sin las dos llaves no se pide nada', async () => {
    for (const cfg of [{ secret: undefined, siteKey: 'k' }, { secret: 's', siteKey: '' }]) {
      expect(await bloqueoTurnstile(post('/api/contacto'), cfg, dice(false))).toBeNull();
    }
  });
  it('REQ-12472: encendido, sin token o con token malo responde 403; con token bueno sigue', async () => {
    for (const ruta of RUTAS_TURNSTILE) {
      expect((await bloqueoTurnstile(post(ruta), on, dice(true)))?.status).toBe(403);
      expect((await bloqueoTurnstile(post(ruta, 'malo'), on, dice(false)))?.status).toBe(403);
      expect(await bloqueoTurnstile(post(ruta, 'bueno'), on, dice(true))).toBeNull();
    }
  });
  it('REQ-12472: otras rutas y GET no se tocan; si Cloudflare no contesta, el cliente sigue', async () => {
    expect(await bloqueoTurnstile(post('/api/encuesta'), on, dice(false))).toBeNull();
    expect(await bloqueoTurnstile(new Request('https://x/api/contacto'), on, dice(false))).toBeNull();
    const caido = vi.fn(async () => { throw new Error('red'); });
    expect(await bloqueoTurnstile(post('/api/contacto', 't'), on, caido)).toBeNull();
  });
  it('REQ-12472: los cuatro formularios mandan el token y la CSP permite el script', () => {
    for (const f of ['contact/ContactForm', 'advisors/AdvisorForm', 'waitlist/WaitlistForm', 'account/AccountSignIn', 'cart/AutorizarViaje']) {
      expect(readFileSync(`src/components/${f}.tsx`, 'utf8')).toContain('await cabecerasTurnstile()');
    }
    expect(SECURITY_HEADERS.find((h) => h.key.startsWith('Content-Security'))!.value).toContain('https://challenges.cloudflare.com');
    expect(readFileSync('worker.ts', 'utf8')).toContain('bloqueoTurnstile(request');
  });
});
