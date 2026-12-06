import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };

// REQ-11028 (auditoría 4-12, H28): dependencias sin uso fuera y las usadas, declaradas.
describe('REQ-11028: dependencias declaradas según su uso', () => {
  it('REQ-11028: @heroui/react, @heroui/system, framer-motion y zustand (sin ningún import) ya no se instalan', () => {
    for (const d of ['@heroui/react', '@heroui/system', 'framer-motion', 'zustand']) expect(pkg.dependencies[d], d).toBeUndefined();
  });
  it('REQ-11028: yaml (pruebas de workflows) y sharp (scripts de imágenes) quedan declaradas', () => {
    expect(pkg.devDependencies.yaml).toBeDefined();
    expect(pkg.devDependencies.sharp).toBeDefined();
  });
});
