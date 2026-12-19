import { describe, it, expect } from 'vitest';
import { googleSignInConfigured, googleOffered } from './google-signin';

describe('Entrar con Google solo si está configurado', () => {
  it('REQ-11677: sin GOOGLE_CLIENT_ID o sin GOOGLE_CLIENT_SECRET no se registra Google', () => {
    expect(googleSignInConfigured({})).toBe(false);
    expect(googleSignInConfigured({ GOOGLE_CLIENT_ID: 'x' })).toBe(false);
    expect(googleSignInConfigured({ GOOGLE_CLIENT_SECRET: 'y' })).toBe(false);
    expect(googleSignInConfigured({ GOOGLE_CLIENT_ID: '  ', GOOGLE_CLIENT_SECRET: 'y' })).toBe(false);
    expect(googleSignInConfigured({ GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'y' })).toBe(true);
  });

  it('REQ-11677: el botón sale solo si el servidor ofrece el proveedor google', () => {
    expect(googleOffered(null)).toBe(false);
    expect(googleOffered({ enlace: {} })).toBe(false);
    expect(googleOffered({ google: {}, enlace: {} })).toBe(true);
  });
});
