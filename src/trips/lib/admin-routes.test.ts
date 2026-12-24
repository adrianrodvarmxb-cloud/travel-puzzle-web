import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { esRutaAdmin } from './admin-routes';

describe('REQ-12231: el gestor exige sesión en cada pantalla', () => {
    it('REQ-12231: toda ruta /admin es privada salvo la entrada y la contraseña', () => {
        for (const p of ['/admin', '/admin/tarifas', '/admin/borradores', '/admin/nueva-pantalla', '/dashboard']) expect(esRutaAdmin(p)).toBe(true);
        for (const p of ['/admin/entrar', '/admin/contrasena', '/', '/tours', '/administracion']) expect(esRutaAdmin(p)).toBe(false);
    });

    it('REQ-12231: cada page.tsx del gestor revisa la sesión en la propia página (el layout se puede saltar)', () => {
        const dir = join(process.cwd(), 'src/app/admin');
        const paginas = (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('page.tsx') && !/^(entrar|contrasena)\//.test(f));
        expect(paginas.length).toBeGreaterThanOrEqual(8);
        for (const f of paginas) expect(readFileSync(join(dir, f), 'utf8'), f).toContain('if (!(await requireAdmin())) redirect(');
    });
});
