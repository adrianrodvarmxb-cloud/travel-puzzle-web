'use client';
import { useEffect } from 'react';
import { reportClientError } from '@/ops/reportClientError';
import { reloadOnChunkError } from '@/ops/lib/chunk-reload';
import { LOGO_POSTER, LOGO_VIDEO } from '@/perf/lib/logo';
/* eslint-disable @next/next/no-img-element */
/** INC-003 (regla 7): último respaldo de toda la app; nunca pantalla en blanco. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportClientError(error, 'global', error.digest), [error]); // REQ-221
  useEffect(() => reloadOnChunkError(error), [error]); // REQ-11934
  return (
    <html lang="es">
      <body style={{ fontFamily: 'system-ui, sans-serif', background: '#0b1630', color: '#fff', margin: 0 }}>
        {/* REQ-062: sin proveedores aquí no cabe el Navbar; al menos el logo animado del home */}
        <header style={{ background: '#2563eb', padding: '8px 16px' }}>
          {/* REQ-11060: el mismo video ligero del header (32 KB, antes WebP de 183 KB); el póster es el cuadro fijo de 2 KB */}
          <a href="/"><video src={LOGO_VIDEO} poster={LOGO_POSTER} autoPlay muted loop playsInline aria-label="Travel Puzzle" width={64} height={64} style={{ display: 'block', borderRadius: 9999, background: '#fff', objectFit: 'cover' }} /></a>
        </header>
        <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 16, textAlign: 'center' }}>
          <h1 style={{ fontSize: 24 }}>Algo no cargó bien</h1>
          <p style={{ opacity: 0.8 }}>Vuelve a intentarlo en unos segundos.</p>
          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={() => reset()} style={{ padding: '12px 20px', borderRadius: 12, border: 0, background: '#c2410c', color: '#fff', fontWeight: 600 }}>Reintentar</button>
            <a href="/" style={{ padding: '12px 20px', borderRadius: 12, border: '1px solid #fff', color: '#fff', textDecoration: 'none' }}>Ir al inicio</a>
          </div>
        </main>
      </body>
    </html>
  );
}
