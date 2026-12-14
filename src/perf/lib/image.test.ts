import { describe, it, expect } from 'vitest';
import { imgLoading, transformedSrc, transformedSrcSet, heroSlidesToMount, IMAGE_TRANSFORMS_ENABLED, TRANSFORM_ZONE, TANGOL_IMAGE_ORIGIN, TANGOL_IMAGE_TRANSFORMS_ENABLED, remoteOrigins } from './image';
import { PROVIDER_IMAGE_ORIGIN } from '@/freetour/lib/image-origin';

describe('REQ-1564: carga de imágenes (lógica pura)', () => {
  it('REQ-1564: lo de arriba del pliegue va eager con prioridad alta; lo demás, lazy y asíncrono', () => {
    expect(imgLoading(true)).toEqual({ loading: 'eager', decoding: 'async', fetchPriority: 'high' });
    expect(imgLoading(false)).toEqual({ loading: 'lazy', decoding: 'async' });
  });

  it('REQ-1564: el hero monta solo la foto visible y la que se está pidiendo; al inicio, solo la primera', () => {
    expect(heroSlidesToMount(5, 0, 0)).toEqual([0]);
    expect(heroSlidesToMount(5, 0, 1)).toEqual([0, 1]);
    expect(heroSlidesToMount(5, 4, 0)).toEqual([0, 4]);
    expect(heroSlidesToMount(1, 0, 0)).toEqual([0]);
  });
});

describe('REQ-1563: fotos redimensionadas con Cloudflare Image Transformations (gate B, tras bandera)', () => {
  it('REQ-1563: con la bandera apagada la URL no cambia', () => {
    expect(transformedSrc('/api/viajes/foto/trips/1-a.jpg', 640, false)).toBe('/api/viajes/foto/trips/1-a.jpg');
  });

  it('REQ-1563: con la bandera encendida pide ancho, calidad y formato automático (WebP/AVIF)', () => {
    expect(transformedSrc('/api/viajes/foto/trips/1-a.jpg', 640, true)).toBe(`${TRANSFORM_ZONE}/cdn-cgi/image/width=640,quality=75,format=auto,fit=scale-down/api/viajes/foto/trips/1-a.jpg`);
    expect(transformedSrc(`${PROVIDER_IMAGE_ORIGIN}images/tours/1/x.jpg`, 480, true)).toBe(`${TRANSFORM_ZONE}/cdn-cgi/image/width=480,quality=75,format=auto,fit=scale-down/${PROVIDER_IMAGE_ORIGIN}images/tours/1/x.jpg`);
  });

  it('REQ-1563: no transforma GIF/SVG, data: ni orígenes no permitidos', () => {
    for (const s of ['/brand/logo.gif', '/x.svg', 'data:image/png;base64,AA', 'https://evil.example/x.jpg', '']) expect(transformedSrc(s, 640, true)).toBe(s);
  });
});

describe('REQ-1563: Image Transformations encendido (gate B; zona habilitada el 11 nov 2026)', () => {
  it('REQ-1563: la bandera está encendida y apunta a la zona de producción (también sirve en preview y local)', () => {
    expect(IMAGE_TRANSFORMS_ENABLED).toBe(true);
    expect(TRANSFORM_ZONE).toBe('https://travelpuzzle.com.mx');
    expect(transformedSrc('/api/viajes/foto/trips/1-a.jpg', 640)).toMatch(/^https:\/\/travelpuzzle\.com\.mx\/cdn-cgi\/image\/width=640,/);
  });
});

describe('REQ-1563: imágenes responsivas (srcset) con Transformations', () => {
  it('REQ-1563: arma un srcset con un ancho por candidato, en orden, con descriptor w', () => {
    const s = transformedSrcSet('/api/viajes/foto/trips/1-a.jpg', [320, 640], true);
    expect(s).toBe(`${TRANSFORM_ZONE}/cdn-cgi/image/width=320,quality=75,format=auto,fit=scale-down/api/viajes/foto/trips/1-a.jpg 320w, ${TRANSFORM_ZONE}/cdn-cgi/image/width=640,quality=75,format=auto,fit=scale-down/api/viajes/foto/trips/1-a.jpg 640w`);
  });
  it('REQ-1563: sin bandera, o si la imagen no se puede transformar, no hay srcset (el navegador usa src)', () => {
    expect(transformedSrcSet('/api/viajes/foto/trips/1-a.jpg', [320, 640], false)).toBeUndefined();
    expect(transformedSrcSet('/brand/logo.gif', [320, 640], true)).toBeUndefined();
    expect(transformedSrcSet('https://evil.example/x.jpg', [320], true)).toBeUndefined();
  });
});

describe('REQ-11012: rotador de fotos del inicio monta solo anterior, visible y siguiente', () => {
  it('REQ-11012: de 10 fotos monta 3 (la anterior termina su desvanecido)', async () => {
    const { rotatorSlidesToMount } = await import('./image');
    expect(rotatorSlidesToMount(10, 0)).toEqual([0, 1, 9]);
    expect(rotatorSlidesToMount(10, 4)).toEqual([3, 4, 5]);
    expect(rotatorSlidesToMount(2, 1)).toEqual([0, 1]);
    expect(rotatorSlidesToMount(1, 0)).toEqual([0]);
    expect(rotatorSlidesToMount(0, 0)).toEqual([]);
  });

  it('REQ-11012: el componente usa la lista y foto transformada a 640 px', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/components/home/v2/ImageRotator.tsx', 'utf8');
    expect(src).toContain('rotatorSlidesToMount(');
    expect(src).toContain('transformedSrc(');
  });
});

describe('REQ-11167: fotos de Tangol por Cloudflare Image Transformations (tras bandera)', () => {
  const foto = `${TANGOL_IMAGE_ORIGIN}parque-de-la-costa_432_202011120741210.JPG`;

  it('REQ-11167: el origen de Tangol es www.tangol.com/Fotos/', () => {
    expect(TANGOL_IMAGE_ORIGIN).toBe('https://www.tangol.com/Fotos/');
  });

  it('REQ-11167: con la bandera de Tangol apagada, la foto de Tangol no se toca (Cloudflare la rechazaría con 9401)', () => {
    expect(remoteOrigins(false)).not.toContain(TANGOL_IMAGE_ORIGIN);
    expect(transformedSrc(foto, 640, true, false)).toBe(foto);
  });

  it('REQ-11167: con la bandera encendida, la foto de Tangol pasa por /cdn-cgi/image/', () => {
    expect(remoteOrigins(true)).toContain(TANGOL_IMAGE_ORIGIN);
    expect(transformedSrc(foto, 480, true, true)).toBe(`${TRANSFORM_ZONE}/cdn-cgi/image/width=480,quality=75,format=auto,fit=scale-down/${foto}`);
    expect(transformedSrcSet(foto, [320, 640], true, true)).toContain('/cdn-cgi/image/width=320');
  });

  it('REQ-11167: la bandera está encendida (Cloudflare acepta *.tangol.com desde el 10-12-2026)', () => {
    expect(TANGOL_IMAGE_TRANSFORMS_ENABLED).toBe(true);
    expect(transformedSrc(foto, 640)).toContain('/cdn-cgi/image/width=640');
  });

  it('REQ-11167: otras rutas de tangol.com no se transforman', () => {
    for (const s of ['https://www.tangol.com/otra/x.jpg', 'https://tangol.com/Fotos/x.jpg']) expect(transformedSrc(s, 640, true, true)).toBe(s);
  });
});

describe('REQ-11306: fotos propias con URL absoluta de la zona también pasan por Transformations', () => {
  const foto = 'https://travelpuzzle.com.mx/api/viajes/foto/trips/1762500000-tasbor011.jpg';
  it('REQ-11306: la foto de la ficha con el dominio de la zona se pide redimensionada (antes bajaba el JPEG original de 549 KB)', () => {
    expect(transformedSrc(foto, 640, true)).toBe('https://travelpuzzle.com.mx/cdn-cgi/image/width=640,quality=75,format=auto,fit=scale-down/api/viajes/foto/trips/1762500000-tasbor011.jpg');
    expect(transformedSrc('https://www.travelpuzzle.com.mx/home/hero/tokio.webp', 480, true)).toBe('https://travelpuzzle.com.mx/cdn-cgi/image/width=480,quality=75,format=auto,fit=scale-down/home/hero/tokio.webp');
  });
  it('REQ-11306: también arma su srcset', () => {
    expect(transformedSrcSet(foto, [640, 960], true)).toContain('/cdn-cgi/image/width=960,');
  });
  it('REQ-11306: otro dominio que solo empieza igual no se toma como de la zona', () => {
    expect(transformedSrc('https://travelpuzzle.com.mx.evil.com/a.jpg', 640, true)).toBe('https://travelpuzzle.com.mx.evil.com/a.jpg');
  });
  it('REQ-11306: con la bandera apagada la URL no cambia', () => {
    expect(transformedSrc(foto, 640, false)).toBe(foto);
  });
});
