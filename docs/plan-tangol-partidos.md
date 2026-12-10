# Plan — entradas a partidos de futbol de Tangol (REQ-3403, REQ-3404)

Decisión del PO (12 nov 2026 05:19, «A») ante «Tangol vende entradas a partidos; ¿lo levantamos como línea nueva?»: sí, con folio y gate propio.

**Estado (10-12-2026):** gates resueltos (abajo) y construido en REQ-11172 y REQ-11173, tras bandera apagada. Este documento venía en el PR #432 (sin fusionar); se trae aquí con los gates resueltos.

## Qué ofrece la API (verificado en el Swagger de Tangol el 12 nov 2026)
Siete rutas, todas bajo `/Tour/`, con el mismo token que los tours:

| Ruta | Método | Qué da |
|---|---|---|
| `GetEstadios` | GET | Estadios: nombre, descripción en 3 idiomas, domicilio, ciudad, país, foto, link de Google Maps |
| `GetEstadioUbicaciones` | GET (`estId`) | Ubicaciones del estadio: nombre, descripción, foto y **plano** |
| `GetEquipos` | GET | Equipos: nombre, país, ciudad, foto |
| `GetCompetencias` | GET | Competencias: nombre, descripción, foto, si es destacada |
| `GetWebPartidos` | POST (`LanguageCode`) | Partidos: local, visitante, competencia, estadio, fecha y horario, hora de llegada (`KickOffTime`), punto de recogida, horas de cancelación, y su disponibilidad anidada |
| `GetWebPartidosDispo` | POST (`PartidoId`, idioma, moneda) | Por partido y ubicación: **precio**, moneda, capacidad, qué incluye |
| `GetAvailableGamesAndTickets` | POST (idioma, moneda) | Todo lo anterior de una sola llamada |

Reserva: no hay ruta propia. Se usa el mismo `MakeBooking` de los tours, y el Swagger **no dice** cómo viaja el partido ni la ubicación en ese cuerpo (`TourBookingRequest` solo habla de tours). Hay que preguntárselo a Hernán.

## Lo que esto NO es
No es un tour con fecha: es un asiento en una ubicación de un estadio, para un partido con fecha fija, con capacidad y con horas de cancelación propias. Por eso tiene su propio proveedor en el catálogo (`tangol-partidos`), su propia bandera y su propia presencia; pero se muestra como un tipo más de experiencia (G2).

## Candado de datos (REQ-3404)
`GetWebPartidosDispo` devuelve `Neto` y `Comision` junto al `Precio`. Igual que con los tours (REQ-1543, REQ-1556): al cliente solo se le muestra el precio público; el neto, la comisión y el nombre del proveedor nunca salen del servidor. Debe haber una prueba que falle si alguno de esos campos llega al cliente.

## Gates (resueltos el 10-12-2026)

Regla del PO del 10-12-2026: «Ármalo de acuerdo a como lo hacen los referentes […] alinearnos a lo que define cada proveedor […] ahórrame preguntas».

| Gate | Resolución | Fuente |
|---|---|---|
| G1 alcance | Todas las competencias y países que publique Tangol | Regla del PO (lo que define el proveedor) |
| G2 dónde vive | Un tipo más dentro de /tours, mapa, buscador y filtros: formato «Boletos y entradas», tema «Deportes» (como los «sports tickets» de GetYourGuide y Viator) | Catálogo único REQ-1605 |
| G3 marcas | Permiso de Hernán (19-11-2026) y OK del PO (25-11-2026) | Expediente de Tangol, pendiente 7 |
| G4 reserva | Hernán (16-11): TourType.TICKET, partido en TourOption, ubicación en TourOptionCode. Mientras MakeBooking dé el error 07 (REQ-11161), se aparta con un asesor | Correo de Hernán; PR #1011 |
| G5 refresco | Con el sync diario de Tangol (al cierre de la corrida); pasado, inactivo o sin lugares se oculta sin borrar | Regla del PO |

## Cómo quedó construido
- Esquema real leído del Swagger el 10-12-2026 (`WebPartido` y `WebPartidoDispo`), en `src/tangol/lib/partidos.ts`.
- Pasarela: operación de lectura `getAvailableGamesAndTickets` (una llamada trae partidos y entradas).
- Sync: `src/tangol/partidos-sync.ts`, llamado por `src/scripts/tangol-sync.ts` al cerrar la corrida diaria si el var del repo `TANGOL_PARTIDOS_SYNC_ENABLED` es 'true', o a mano con la casilla «partidos» (en ensayo solo cuenta).
- Fila: un `Tour` por partido; título «Local vs Visitante»; precio «desde» = la ubicación más barata con lugares; una opción por ubicación; ciudad por nombre, prefiriendo donde Tangol ya tiene tours; sin neto, comisión ni enlace del proveedor (REQ-3404).
- Sitio: oculto mientras `TANGOL_PARTIDOS_ENABLED` (wrangler.jsonc) no sea "true". Ficha: plantilla de Tangol con asesor (REQ-11173).

## Cómo se enciende (un paso por PR, con aviso al PO)
1. Var del repo `TANGOL_PARTIDOS_SYNC_ENABLED` = 'true' y una corrida a mano con «partidos» y «escribir»: los partidos entran a D1, ocultos al público.
2. PR con `TANGOL_PARTIDOS_ENABLED` = "true": preview con datos, humo 390/1366 y OK visual del PO antes de fusionar.

## Regreso
`TANGOL_PARTIDOS_ENABLED` = "false" (no toca datos); para dejar de cargar, el var del repo en 'false'.

## Gates originales (texto del 12-11-2026)
- **G1 — alcance:** ¿todos los partidos que publique Tangol, o solo ciertas competencias y países?
- **G2 — dónde vive:** ¿sección propia (p. ej. `/partidos`), dentro de /tours como un tipo más, o solo como complemento en «Arma tu viaje» cuando el cliente ya tiene una experiencia en esa ciudad?
- **G3 — marcas de terceros:** los nombres, escudos y fotos de equipos, competencias y estadios son marcas registradas de terceros. Antes de publicar cualquiera de esas imágenes o nombres hace falta revisión legal, igual que se hizo con los proveedores. Sin eso, no se publica.
- **G4 — reserva:** confirmar con Tangol cómo se reserva un partido por `MakeBooking` (qué campo lleva `PartidoId` y `DispoId`), y probar en `ModoTest` antes de cobrar.
- **G5 — precio y capacidad:** la capacidad cambia rápido; definir cada cuánto se refresca y qué se muestra cuando ya no hay lugar.

## Preguntas abiertas para Hernán (Tangol)
1. ¿Cómo se reserva un partido con `MakeBooking`? ¿Qué campos llevan el partido y la ubicación?
2. ¿Hay permiso por escrito para usar nombres, escudos y fotos de equipos, competencias y estadios en el sitio de Travel Puzzle?
3. ¿La comisión del 20 % aplica igual a entradas que a tours?
4. ¿Cada cuánto cambia la disponibilidad y hay algún aviso cuando un partido se reprograma?
