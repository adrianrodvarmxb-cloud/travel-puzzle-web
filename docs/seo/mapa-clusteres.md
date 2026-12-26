# Mapa de clústeres (topic cluster) · v2, 11 dic 2026 · REQ-11268

Plan: `docs/seo/plan-topic-cluster-2026-12-11.md`. Calendario vigente (v1, 60 IDs): `docs/blog/calendario.md` y `src/blog/content/calendario.ts`.
Este mapa **amplía** el v1; no lo reemplaza. Los IDs nuevos (`N`) entran a `calendario.ts` solo con el Gate A de REQ-11268 firmado.

**Evidencia de búsqueda:** sugerencias de Google (autocompletado, `hl=es`, `gl=mx`) consultadas el 11 dic 2026 desde la nube. Search Console no está conectado a esta sesión (ver Gate D). Cada término de abajo apareció tal cual, o como raíz, en esas sugerencias; los que no, se marcan *(catálogo)* porque salen del inventario publicado y no de la búsqueda.
**Inventario:** sitemaps del 10 dic 2026 (mx 14, pe 88, co 73, ec 41, uy 41, bo 6, cn 44, fr 134, in 13; ar, br y cl tienen sitemap propio, sin conteo por el corte de WebFetch).

Leyenda de estado: **✓** publicado · **C1** pendiente en el calendario v1 · **N** nuevo en este mapa.
Regla de orden (REQ-11218/11219): cada artículo destaca y enlaza primero experiencias con costo; free tours al final; nunca se nombra al proveedor.

---

## Pilares

| # | Pilar (slug) | Término del pilar | Hub del sitio (página comercial) | Estado | Evidencia |
|---|---|---|---|---|---|
| 1 | europa | viajar a europa desde mexico | /tours?search=Europa + /destinos/{pais} | activo | «requisitos», «barato», «cuánto sale», «seguro», «visa» |
| 2 | china | viajar a china desde mexico | /destinos/cn | activo | «visa», «cuánto cuesta», «documentos», «itinerario 10/15 días» |
| 3 | peru | viajar a peru desde mexico | /destinos/pe | activo | «requisitos siendo mexicano», «machu picchu desde cusco/lima» |
| 4 | colombia | viajar a colombia desde mexico | /destinos/co | activo | «requisitos», «presupuesto», «paquetes» |
| 5 | mexico | que hacer en la ciudad de mexico | /destinos/mx/ciudad-de-mexico | activo | «fin de semana», «con niños», «en diciembre» |
| 6 | argentina | viajar a argentina desde mexico | /destinos/ar | **N** | «requisitos 2026», «presupuesto», «excursiones desde buenos aires» |
| 7 | brasil | viajar a brasil desde mexico | /destinos/br | **N** | «requisitos», «vacunas», «presupuesto», «que hacer en rio» |
| 8 | chile | viajar a chile desde mexico | /destinos/cl | **N** | «requisitos», «excursiones desde santiago», «atacama» |
| 9 | ecuador | viajar a ecuador desde mexico | /destinos/ec | **N** | «requisitos 2026», «galapagos desde mexico», «excursiones desde quito» |
| 10 | caribe-mexicano | que hacer en cancun | /destinos/mx (Cancún, Tulum, Cozumel) | **N** | «tours en cancun», «chichen itza desde cancun», «cozumel» |
| — | free-tours | que es un free tour | /tours (visitas guiadas) y /la-primera-pieza | activo (REQ-12050, 23-12-2026) | «free tour ciudad de mexico/madrid/roma» |
| — | turquia, egipto, marruecos, japon, india, jordania | viajar a X desde mexico | — | **fase 2** | Hay búsqueda, pero el inventario con costo o el acuerdo no está listo: el copy solo promete lo que hay en producción |

Uruguay y Bolivia no llevan pilar propio (poca búsqueda, 41 y 6 fichas): sus artículos cuelgan del pilar del país vecino (Colonia → Argentina; Uyuni → Chile solo si hay ficha).

---

## 1. Europa (19 de pago en v1 + 8 nuevos = 27; los 7 FT-EU, 1 de cada 10 entradas (REQ-12100))
| ID | Término objetivo | Estado |
|---|---|---|
| EU-01 | requisitos para entrar a europa 2026 mexicanos | ✓ |
| EU-02 … EU-10 | Sevilla, Praga, Acrópolis, Lisboa, Toledo y Segovia, Budapest, París a pie, Barcelona, Londres | ✓ |
| EU-11 … EU-19 | excursiones desde Lisboa, Oporto, desde Atenas, Mezquita de Córdoba, Alhambra, Pompeya, Ámsterdam, Roma, Florencia | C1 |
| EU-20 | cuanto dinero llevar a europa por 15 dias | N |
| EU-21 | itinerario europa 15 dias | N |
| EU-22 | seguro de viaje para europa es obligatorio | N |
| EU-23 | etias para mexicanos | N (no choca con EU-01: EU-01 = lista de requisitos; EU-23 = solo el trámite ETIAS y su fecha) |
| EU-24 | eurail pass como funciona | N |
| EU-25 | viajar a europa desde mexico barato | N (intención de decidir) |
| EU-26 | tours en español en roma | N (no choca con EU-18 «tours guiados en roma»: aquí el ángulo es idioma) |
| EU-27 | tours en español en londres | N — **fusionar con EU-10** si Search Console muestra que comparten consultas |

## 2. China (10 en v1 + 7 nuevos = 17)
| ID | Término objetivo | Estado |
|---|---|---|
| CN-01 | visa china para mexicanos | borrador a mano (fuera del calendario) |
| CN-02 … CN-06 | Gran Muralla desde Pekín, Ciudad Prohibida, viaje de 8 días, cómo pagar, internet | ✓ |
| CN-07 … CN-10 | tren bala Pekín–Shanghái, cuándo viajar, Shanghái en español, Tíbet | C1 |
| CN-11 | cuanto cuesta viajar a china desde mexico | N (decidir) |
| CN-12 | itinerario china 15 dias | N (no choca con CN-04 «8 días»: duración distinta) |
| CN-13 | guerreros de terracota xian entradas | N |
| CN-14 | documentos para viajar a china desde mexico | N — **riesgo con CN-01**: CN-01 = visa; CN-14 = lista completa (pasaporte, seguro, apps). Se escribe después de CN-01 y lo enlaza |
| CN-15 | es caro viajar a china desde mexico | N — se **fusiona con CN-11** (misma intención); queda en reserva |
| CN-16 | tours en español en china | N |
| CN-17 | viajar a china barato desde mexico | N (reserva; misma familia que CN-11) |

## 3. Perú (8 en v1 + 9 nuevos = 17)
| ID | Término objetivo | Estado |
|---|---|---|
| PE-01 … PE-03 | excursiones desde Cusco, cómo llegar a Machu Picchu, Laguna Humantay | ✓ |
| PE-04 … PE-07 | mal de altura, visitas guiadas en Lima, Montaña de Colores, Valle Sagrado | C1 |
| PE-08 | requisitos para viajar a peru siendo mexicano | N |
| PE-09 | machu picchu desde lima | N (no choca con PE-02 «desde Cusco») |
| PE-10 | camino inca 4 dias | N (*catálogo*: solo si hay ficha; si no, queda en reserva) |
| PE-11 | que hacer en lima en 3 dias | N — distinto de PE-05 (guiadas) |
| PE-12 | cuanto cuesta viajar a peru desde mexico | N (decidir) |
| PE-13 | boletos para machu picchu | N |
| PE-14 | cuando viajar a peru | N |
| PE-15 | itinerario peru 7 dias | N |
| PE-16 | lago titicaca desde puno | N (*catálogo*) |

## 4. Colombia (8 en v1 + 9 nuevos = 17)
| ID | Término objetivo | Estado |
|---|---|---|
| CO-01 … CO-04 | excursiones desde Bogotá, Ciudad Amurallada, Medellín, requisitos de entrada | ✓ |
| CO-05 … CO-07 | Islas del Rosario, excursiones desde Medellín, cuándo viajar | C1 |
| CO-08 | presupuesto para viajar a colombia desde mexico | N |
| CO-09 | que hacer en cartagena en 3 dias | N |
| CO-10 | que hacer en bogota en 2 dias | N (no choca con CO-01 «excursiones desde»: dentro vs fuera de la ciudad) |
| CO-11 | eje cafetero tour | N (*catálogo*) |
| CO-12 | san andres colombia como llegar | N (solo si hay ficha) |
| CO-13 | guatape desde medellin | N (*catálogo*) — **riesgo con CO-06**: CO-06 = lista de excursiones; CO-13 = solo Guatapé |
| CO-14 | itinerario colombia 10 dias | N |
| CO-15 | conviene viajar a colombia desde mexico | N (decidir) |
| CO-16 | comuna 13 medellin tour | N (*catálogo*) |

## 5. Ciudad de México (8 en v1 + 9 nuevos = 17)
| ID | Término objetivo | Estado |
|---|---|---|
| MX-01 … MX-03 | Centro Histórico a pie, autoguiados, fin de semana | ✓ |
| MX-04 … MX-06 | tour nocturno, museos con guía, cómo moverse | C1 |
| MX-07 | que hacer en la ciudad de mexico con niños | N |
| MX-08 | que hacer en la ciudad de mexico en diciembre | N (estacional; se publica en nov y se actualiza cada año) |
| MX-09 | tour a teotihuacan desde la cdmx | N (*catálogo*) |
| MX-10 | trajineras en xochimilco | N |
| MX-11 | que ver en coyoacan | N |
| MX-12 | free tour nocturno en la cdmx | N — free (FT-MX-03); encendido (REQ-12100) |
| MX-13 | lucha libre en la cdmx con tour | N (*catálogo*) |
| MX-14 | que hacer en la ciudad de mexico con adolescentes | N (reserva; se fusiona con MX-07 si comparten consultas) |
| MX-15 | 3 dias en la ciudad de mexico | N — **riesgo con MX-03** «fin de semana»: se escribe como itinerario día por día y enlaza a MX-03 |

## 6. Argentina (nuevo, 16)
| ID | Término objetivo |
|---|---|
| AR-01 | requisitos para viajar a argentina desde mexico 2026 |
| AR-02 | presupuesto para viajar a argentina desde mexico |
| AR-03 | excursiones desde buenos aires |
| AR-04 | que hacer en buenos aires en 3 dias |
| AR-05 | cataratas del iguazu desde buenos aires |
| AR-06 | perito moreno desde el calafate |
| AR-07 | bariloche que hacer |
| AR-08 | mendoza tour de bodegas |
| AR-09 | colonia del sacramento desde buenos aires (Uruguay) |
| AR-10 | tour de tango en buenos aires |
| AR-11 | patagonia argentina desde mexico |
| AR-12 | cuando viajar a argentina |
| AR-13 | como pagar en argentina siendo turista (tipo de cambio; con fuente oficial y fecha) |
| AR-14 | aerolineas para viajar a argentina desde mexico |
| AR-15 | ushuaia que hacer |
| AR-16 | montevideo desde buenos aires (Uruguay) |

## 7. Brasil (nuevo, 15)
BR-01 requisitos para viajar a brasil desde mexico · BR-02 vacunas para viajar a brasil desde mexico · BR-03 presupuesto para viajar a brasil desde mexico · BR-04 que hacer en rio de janeiro en 3 dias · BR-05 cristo redentor como llegar · BR-06 pan de azucar teleferico · BR-07 que hacer en sao paulo en 2 dias · BR-08 foz do iguacu lado brasileño · BR-09 rio de janeiro de noche · BR-10 favela tour rio de janeiro · BR-11 cuando viajar a brasil · BR-12 salvador de bahia que hacer · BR-13 como pagar en brasil siendo turista (Pix) · BR-14 que hacer en rio de janeiro con niños · BR-15 itinerario brasil 10 dias.
Canibalización: BR-08 vs AR-05 (Iguazú): AR-05 = desde Buenos Aires, lado argentino; BR-08 = lado brasileño; se enlazan entre sí.

## 8. Chile (nuevo, 15)
CL-01 requisitos para viajar a chile desde mexico · CL-02 es caro viajar a chile desde mexico · CL-03 que hacer en santiago de chile en 3 dias · CL-04 excursiones desde santiago de chile · CL-05 valparaiso desde santiago · CL-06 san pedro de atacama que hacer · CL-07 tour de vinos cerca de santiago · CL-08 torres del paine desde puerto natales · CL-09 cajon del maipo tour · CL-10 cuando viajar a chile · CL-11 desierto de atacama de noche (observación de estrellas) · CL-12 isla de pascua desde santiago · CL-13 vina del mar que hacer · CL-14 itinerario chile 10 dias · CL-15 salar de uyuni desde san pedro de atacama (Bolivia, solo con ficha).
Canibalización: CL-05 vs CL-04: CL-04 = lista; CL-05 = solo Valparaíso, enlazado desde CL-04.

## 9. Ecuador (nuevo, 15)
EC-01 requisitos para viajar a ecuador desde mexico 2026 · EC-02 cuanto sale viajar a ecuador desde mexico · EC-03 como llegar a galapagos desde mexico · EC-04 galapagos tours desde quito · EC-05 que hacer en quito en 3 dias · EC-06 excursiones de un dia desde quito · EC-07 mitad del mundo entradas · EC-08 mindo desde quito · EC-09 cotopaxi desde quito · EC-10 otavalo mercado desde quito · EC-11 baños de agua santa que hacer · EC-12 cuando viajar a galapagos · EC-13 cuenca ecuador que hacer · EC-14 mal de altura en quito · EC-15 itinerario ecuador 7 dias.
Canibalización: EC-14 vs PE-04 (mal de altura): ciudad distinta en el término; se enlazan.

## 10. Caribe mexicano (nuevo, 15; inventario Tangol en Cancún, Tulum y Cozumel)
CM-01 que hacer en cancun en 4 dias · CM-02 tours en cancun precios · CM-03 tour a chichen itza desde cancun · CM-04 tulum tour cenotes · CM-05 cozumel tour desde cancun · CM-06 isla mujeres desde cancun · CM-07 que hacer en cancun con niños · CM-08 que hacer en cancun si llueve · CM-09 tours en cancun para adultos mayores · CM-10 cenotes cerca de tulum · CM-11 snorkel en cozumel · CM-12 que hacer en cancun de noche · CM-13 holbox desde cancun · CM-14 sargazo en cancun temporada (con fuente oficial y fecha) · CM-15 tours en cancun economicos.
Nunca se nombran parques ni marcas de terceros como si fueran de Travel Puzzle (p. ej. Xcaret): solo si hay ficha publicada que los incluya.

---

## Revisión de canibalización (resumen)
- Choques reales detectados y resueltos arriba: EU-23/EU-01, EU-26/EU-18, EU-27/EU-10, CN-14/CN-01, CN-15/CN-11, PE-09/PE-02, CO-10/CO-01, CO-13/CO-06, MX-15/MX-03, BR-08/AR-05, CL-05/CL-04, EC-14/PE-04.
- El validador del blog (REQ-970, Jaccard ≥ 0.75) se corre contra los 25 publicados y los 60 del v1 antes de cargar estos IDs a `calendario.ts`; lo que rechace se reescribe o queda en reserva.
- Pilar contra artículo: ningún término de spoke repite el término del pilar; los «cuánto cuesta» y «requisitos» son spokes, no el pilar.

## Carga al calendario v2 (11 dic 2026)
- Entraron 100 temas nuevos (76 de pago y 24 free) a `src/blog/content/calendario.ts`: filas 41 a 160, alternando pilares; las filas 1 a 40 del v1 no cambiaron y los 60 IDs del v1 siguen (lo prueba REQ-11268 en `calendario.test.ts`).
- Ajustes de término para no chocar con el pilar (Jaccard ≥ 0.75): CL-01 «requisitos de entrada a chile 2026», BR-01 «requisitos de entrada a brasil 2026», BR-02 «vacunas para brasil», CN-14 «documentos para viajar a china», CO-08 «presupuesto para un viaje a colombia», EU-25 «como viajar barato a europa», MX-07 «planes con niños en la cdmx», MX-08 «la cdmx en diciembre», CM-07 «cancun con niños», AR-02/CL-02/BR-03/EC-02 «cuanto cuesta un viaje a …».
- Nunca «gratis» (regla del PO): el free de la CDMX quedó como FT-MX-03 «free tour nocturno en la cdmx».
- En reserva (no entran todavía): EU-24, EU-25, EU-26, EU-27, CN-15, CN-17, PE-10, PE-16, CO-12, CO-15, MX-14, MX-15, AR-13, AR-14, AR-16, BR-09, BR-10, CL-15, EC-04, CM-13, CM-15.
- 22 dic 2026 (REQ-11752): 20 temas más (filas 161 a 180, 16 de pago y 4 free) para que los 10 pilares tengan 15 o más.

## Cómo se complementan las capas (REQ-11731, petición de Adri del 22-12-2026)

| Capa | Qué busca la persona | Adónde la manda |
|---|---|---|
| Atracción (`/destinos/{pais}/{ciudad}/{atraccion}`) | Comprar: «tours Torre Eiffel» | Sus tours, la guía de la ciudad, otras atracciones y el blog |
| Ciudad con guía (`/destinos/{pais}/{ciudad}`) | Planear: qué ver, cómo moverse | Sus atracciones, sus tours y el blog |
| Blog (`/blog/{pilar}/{slug}`) | Resolver una duda: «cuándo ir a Japón» | El destino, sus atracciones y sus tours |
| Tour | Decidir y reservar | Su atracción, su ciudad y tours parecidos |
| Redes | Conocer la marca | La página que corresponde a la publicación, no solo el inicio |

- Cada búsqueda tiene una sola página que la responde: un lugar con página de ciudad no tiene además página de atracción.
- Las redes no suben posiciones de forma directa. Se miden por visitas al sitio y por búsquedas de «Travel Puzzle» en Search Console.
