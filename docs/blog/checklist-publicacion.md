# Checklist de publicación del blog · REQ-11268

Aplica a todo artículo. Las entradas del agente diario cumplen los pasos 1 a 6 en automático (`blog-diario.yml`, gate del 6 nov 2026); los artículos y textos de pilar escritos a mano los cumplen a mano.

## Antes de publicar
1. Término objetivo único y pilar definidos (`docs/seo/mapa-clusteres.md`); el validador no reporta canibalización.
2. Respuesta en el primer párrafo; H2/H3 en pregunta; al menos una lista o tabla.
3. Enlace en el texto al pilar, a 1 o 2 hermanos y a la página comercial de la ciudad o país (lo verifica el build).
4. Cada cifra o afirmación con su fuente enlazada; cero datos inventados, cero «FREETOUR», cero vocabulario prohibido.
5. Experiencias con costo primero y free tours al final (REQ-11218/11219).
6. Suite (`npx vitest run`), `npx tsc --noEmit`, build y humo 390/1366 en verde.
7. Solo artículos y pilares escritos a mano: OK de Adri y Claudia en el PR, y revisión visual previa (skill `revision-visual-previa`).
8. Bloques E-E-A-T: solo con datos marcados «publicable» en la entrevista; si no hay, no se muestran.

## Después de publicar
9. IndexNow avisa solo (REQ-586). En Search Console: comprobar que el índice de sitemaps esté enviado y pedir indexación de las URL nuevas (TAREA-PO mientras no haya acceso desde la nube).
10. El artículo aparece en su pilar, en el home («Del blog») y en la página de su ciudad o país.
11. Publicación cruzada en LinkedIn con el resumen corto (`enBreve`), según el frente de LinkedIn (PR #1070).

## Cada 90 días (primera: 5 feb 2027)
12. Tráfico y prospectos por pilar y por artículo (GA4 `content_group` cuando exista; WhatsApp de Mila con origen blog). Decidir qué pilares escalar y cuáles de fase 2 abrir.
