# Plan: las fichas en 503 por memoria (REQ-12545, cita REQ-11399 e INC-035)

Estado: FIRMADO por el PO (1-1-2027 21:43 UTC, tarjeta «Sí, los 3 pasos»). Pasos 1 y 3 construidos; paso 2 pendiente.

## Causa medida (1-1-2027, copia local con 9,800 tours sintéticos)
El código del sitio, cargado en memoria, ocupa 85 MB de los 128 MB que Cloudflare da a cada proceso (tope igual en todos los planes). La foto de memoria completa suma 128 MB con el mismo arnés. Lo que sobra para datos (árbol de destinos, catálogo, fichas) no alcanza y el proceso muere. Son 44.5 M de caracteres y 1,317 de ellos (por ejemplo «–», «•», «€») obligan a guardar todo el archivo a 2 bytes por carácter.

| Paquete | Texto del código en memoria | Total de la foto |
|---|---|---|
| Como hoy | 84.9 MB | 128.3 MB |
| Con esos caracteres escritos como `\uXXXX` | 42.5 MB | 85.8 MB |
| Además compactado (minify) | 33.9 MB | 75.7 MB |

No comprobado: que producción guarde el código igual que la copia local; que el paquete armado a mano sirva las páginas (en local, con `--no-bundle`, daban 404 también sin cambios).

## Episodios
| Fecha | Dónde | Registro |
|---|---|---|
| 4-12-2026 | `/tours` | INC-032 |
| 11-12-2026 | `/` y `/en` | INC-034 |
| 13-12-2026 | `/tours` (dos publicaciones caídas) | INC-035 |
| 22-12-2026 | `/tours` | INC-035 |
| 31-12-2026 | tareas programadas (sin ruta) | registro del Worker |
| 1-1-2027 | tareas programadas y 7 fichas | INC-035 |

Los arreglos anteriores recortaron datos guardados; ninguno midió lo que ocupa el código.

## Arreglo, en tres pasos (un PR cada uno)
1. Empaquetar compacto y en un byte: `src/ops/lib/bundle-memoria.ts` (función pura) y `src/scripts/empaquetar-worker.ts`, que wrangler corre antes de cada empaquetado (`build.command`), más `"minify": true`. Sin cambios en los workflows. Medido el 1-1: código en memoria de 84.9 a 35.6 MB, foto total de 140.8 a 88.3 MB (mismo arnés), 0 caracteres de 2 bytes y 20 fichas en 200.
2. Sacar del código los textos grandes (blog 4 MB, guías 3.3 MB, visas 0.8 MB) y leerlos como archivos.
3. Candado (`src/scripts/revisar-paquete.ts`, en el humo del PR y en la publicación): falla si el paquete vuelve a tener caracteres de 2 bytes o pasa de 45 M.

Carpetas: no cambia la estructura; solo los archivos nuevos del paso 1 y su prueba.

Pruebas: `npx vitest run src/ops/lib/bundle-memoria.test.ts` (nueva, con REQ-12545), `tsc`, build, humo 390/1366 y foto de memoria antes y después. Verificación final: 48 h sin `exceededMemory` en el registro del Worker.

Regreso: revertir el PR. Sin migraciones, banderas ni costo.
