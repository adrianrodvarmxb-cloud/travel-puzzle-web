# Proveedores (parte movida al repo privado)

REQ-11706 (Adri, 21-12-2026): los borradores de presentación y las plantillas de correo a proveedores viven en el repo privado `travel-puzzle-privado`, carpeta `proveedores-publico-retirado/`. No se vuelven a subir aquí: el repo es público.

Se quedan por ahora:
- `correos/`: el workflow «correo-mila-proveedor» lee de ahí; sus correos no llevan netos ni acuerdos.
- `borrador-directorio-2026-11-07.md`: lo lee `src/proveedores/lib/directorio.test.ts`; sale cuando el directorio pase a D1 (bloque 3 del plan del PR #1600).
