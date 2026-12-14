# Limpieza de boletines de proveedores registrados como respuesta (REQ-11421)

**No se ejecuta solo.** Lo aplica el coordinador en D1 de producción (base `travel-puzzle`) **con el OK del PO**, después de
fusionar el PR de REQ-11421 (si se aplica antes, la siguiente corrida de Gmail no cambia nada: los mensajes ya están
registrados y se saltan como duplicados).

## Qué pasó

Desde el 12-12-2026 el workflow «Gmail de proveedores» registró como «respuesta» 10 boletines de HubSpot de Destino Colombia
(5 campañas × 2 copias, una por destinatario, cada una con su propio Message-ID `@bf04x.hubspotemail.net`). Cada uno movió la
etapa a «respondió», dejó su asunto como `ultimoAsunto`, su Message-ID como `hiloId` (el hilo al que Mila respondería) y mandó
un aviso «Respondió Destino Colombia: preguntas de alta» por WhatsApp a cada número del PO y por correo (Adri + copia a Claudia).

Los 3 boletines de Mailchimp de Eurorutas (`@…rsgsv.net`) quedaron como «sospechoso» (SPF/DKIM de Mailchimp no alinean): no
cambiaron etapa ni avisaron, pero también son boletines.

Lectura en D1 (13-12-2026, solo lectura): `ProveedorMensaje` con resumen `[gmail]…` de entrada:

| Proveedor | Tipo hoy | Boletines | Fechas del correo |
|---|---|---|---|
| destino-colombia | respuesta | 10 | 2026-11-23 a 2026-12-10 |
| eurorutas | sospechoso | 3 | 2026-12-09 a 2026-12-11 |
| extime-travel | automatica | 0 (1 fuera de oficina, bien clasificado) | 2026-12-10 |

Destino Colombia no tiene ningún otro mensaje registrado (ni nuestro ni suyo) ni borradores; `ultimoNuestro` es NULL. Su
estado anterior era el de la semilla (`por_contactar`, sin `ultimoSuyo`, `ultimoAsunto` ni `hiloId`). Eurorutas no cambió.

Bitácora R2: la ruta `/api/proveedores/gmail` no pasa `anotar`, así que estos 13 correos **no** escribieron en
`proveedores/expedientes/destino-colombia.bitacora.md` ni en `proveedores/expedientes/eurorutas.bitacora.md`. Revisar esos dos
archivos y, si hubiera líneas «Correo recibido: «🚨✈️ ¡3ra Noche GRATIS!…»», «¡25% OFF…», «¡El Festival Vallenato…», «Colombia
2027: conoce nuestros circuitos», «¡Lleva tus grupos…», «Triángulo Europeo…», «Entre dos continentes…» o «Descubre Europa de
punta a punta…», quitarlas (también con OK del PO).

## SQL (aplicar)

```sql
-- 1. Reclasificar los 13 boletines (no borra nada).
UPDATE "ProveedorMensaje" SET "tipo"='boletin' WHERE "id" IN (
  '<1795450097606.4443801e-eba5-4923-890b-1c7aead4562f@bf04x.hubspotemail.net>',
  '<1795450496000.0d6264a6-0c31-4460-a142-9014df950262@bf04x.hubspotemail.net>',
  '<1795618580948.f22aad87-3250-45c2-9419-96e336441081@bf04x.hubspotemail.net>',
  '<1795618582777.6a418d46-369b-4aa2-867b-0fe4123d6768@bf04x.hubspotemail.net>',
  '<1796139207024.14c4926a-8e9f-405d-b8e0-e28daa6c4632@bf04x.hubspotemail.net>',
  '<1796139214049.168ba825-51e7-416b-876c-b5e319aba47d@bf04x.hubspotemail.net>',
  '<1796312241462.7e6b9c55-481a-4fe9-a289-956854bbb93a@bf04x.hubspotemail.net>',
  '<1796312245872.269714f1-0a67-40a6-ac46-03610c1062e6@bf04x.hubspotemail.net>',
  '<1796914720955.b85d1df2-b59c-4449-8f35-7333d91c30b3@bf04x.hubspotemail.net>',
  '<1796914721987.781f8dc3-d16e-404d-8d7b-a00236f52460@bf04x.hubspotemail.net>',
  '<1bc0a1c87ddaabfc03d2e00cb.a98c9cee1e.20261209135946.0157a91e23.4afa2a4e@mail172.sea101.rsgsv.net>',
  '<1bc0a1c87ddaabfc03d2e00cb.a98c9cee1e.20261210140003.71c90805ec.c5c8442c@mail172.sea101.rsgsv.net>',
  '<1bc0a1c87ddaabfc03d2e00cb.a98c9cee1e.20261211135945.1e7c490433.acecfee1@mail32.atl301.rsgsv.net>'
) AND "tipo" IN ('respuesta','sospechoso');
-- Esperado: 13 filas.

-- 2. Restaurar el estado de Destino Colombia (solo si sigue como lo dejó el último boletín).
UPDATE "Proveedor" SET "etapa"='por_contactar', "ultimoSuyo"=NULL, "ultimoAsunto"=NULL, "hiloId"=NULL, "updatedAt"=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE "id"='destino-colombia' AND "etapa"='respondio' AND "ultimoNuestro" IS NULL
  AND "hiloId"='<1796914721987.781f8dc3-d16e-404d-8d7b-a00236f52460@bf04x.hubspotemail.net>';
-- Esperado: 1 fila. 0 filas = alguien ya lo movió (un correo real o el PO): no forzar, revisar a mano.
```

Decisión para el PO antes del paso 2: si Destino Colombia ya había contestado fuera del sistema (WhatsApp o un correo que no está
en D1), la etapa correcta puede ser «respondió» o «en alta» en lugar de «por contactar»; en ese caso, solo se limpian
`ultimoSuyo`, `ultimoAsunto` y `hiloId`.

## Regreso

```sql
-- Con la misma lista de 13 Message-ID del paso 1 (los 10 de destino-colombia y los 3 de eurorutas):
UPDATE "ProveedorMensaje" SET "tipo"='respuesta' WHERE "proveedorId"='destino-colombia' AND "tipo"='boletin' AND "id" IN (/* los 10 @bf04x.hubspotemail.net del paso 1 */);
UPDATE "ProveedorMensaje" SET "tipo"='sospechoso' WHERE "proveedorId"='eurorutas' AND "tipo"='boletin' AND "id" IN (/* los 3 rsgsv.net del paso 1 */);
UPDATE "Proveedor" SET "etapa"='respondio', "ultimoSuyo"='2026-12-10T14:58:50.000Z',
  "ultimoAsunto"='🚨✈️ ¡3ra Noche GRATIS! AHORA MEJOR PRECIO, Medellín en súper oferta',
  "hiloId"='<1796914721987.781f8dc3-d16e-404d-8d7b-a00236f52460@bf04x.hubspotemail.net>', "updatedAt"='2026-12-12T18:05:59.656Z'
WHERE "id"='destino-colombia';
```
