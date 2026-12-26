// REQ-11742: la ruta /api/mcp. npx vitest run src/app/api/mcp/route.test.ts
import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';

const buscarAgente = vi.fn(async () => ({ resultados: [], ms: 1 }));
vi.mock('@/agente/buscar', () => ({ buscarAgente }));
vi.mock('@/agente/catalogo', () => ({ catalogoDeps: async () => ({ agencias: async () => [{ id: 'sin-alta', name: 'X' }, { id: 'ag-fch', name: 'Y' }] }) }));
vi.mock('@/destinations/server', () => ({ getDestinations: async () => [] }));
const { POST } = await import('./route');
const pide = (body: string, headers: Record<string, string> = {}) => POST(new NextRequest('https://travelpuzzle.com.mx/api/mcp', { method: 'POST', body, headers }));

describe('REQ-11742: /api/mcp', () => {
    it('REQ-11742: busca solo en proveedores con alta, nunca en FREETOUR, y no se guarda en caché', async () => {
        process.env.TANGOL_ENABLED = 'true';
        const res = await pide(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'buscar_tours', arguments: { consulta: 'lima' } } }));
        expect(res.status).toBe(200);
        expect(res.headers.get('cache-control')).toBe('no-store');
        expect(buscarAgente).toHaveBeenCalledWith('lima', ['propios', 'agencia:ag-fch', 'tangol']);
        delete process.env.TANGOL_ENABLED;
    });
    it('REQ-11742: un cuerpo que se declara enorme se rechaza sin leerlo; la notificación recibe 202 vacío', async () => {
        const req = new NextRequest('https://travelpuzzle.com.mx/api/mcp', { method: 'POST', body: '{}', headers: { 'content-length': '90000000' } });
        const leer = vi.spyOn(req, 'text');
        expect((await POST(req)).status).toBe(413);
        expect(leer).not.toHaveBeenCalled();
        const n = await pide('{"jsonrpc":"2.0","method":"notifications/initialized"}');
        expect([n.status, await n.text()]).toEqual([202, '']);
    });
});
