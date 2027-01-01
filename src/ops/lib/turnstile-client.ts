import { TURNSTILE_SITE_KEY } from './turnstile';

type Api = { render(el: HTMLElement, o: Record<string, unknown>): string; remove(id: string): void };
declare global { interface Window { turnstile?: Api } }

let carga: Promise<void> | null = null;
const cargar = () => (carga ??= new Promise<void>((ok, mal) => {
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  s.onload = () => ok();
  s.onerror = () => { carga = null; mal(new Error('turnstile')); };
  document.head.appendChild(s);
}));

// REQ-12472: un token por envío; el recuadro solo se ve si Cloudflare necesita que la persona haga algo.
export async function cabecerasTurnstile(): Promise<Record<string, string>> {
  if (!TURNSTILE_SITE_KEY) return {};
  const caja = document.createElement('div');
  caja.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:100';
  try {
    await cargar();
    document.body.appendChild(caja);
    let id = '';
    const token = await new Promise<string>((ok) => {
      const fin = (t: string) => ok(t);
      id = window.turnstile!.render(caja, { sitekey: TURNSTILE_SITE_KEY, appearance: 'interaction-only', callback: fin, 'error-callback': () => fin(''), 'timeout-callback': () => fin('') });
      setTimeout(() => fin(''), 60_000);
    });
    window.turnstile!.remove(id);
    return token ? { 'cf-turnstile-response': token } : {};
  } catch {
    return {}; // sin script (bloqueador): el servidor decide
  } finally {
    caja.remove();
  }
}
