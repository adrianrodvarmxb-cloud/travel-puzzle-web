# Dictamen Consulta Legal: opt-in de WhatsApp (REQ-11710) y cláusula 3.5.2 de Tiqets (REQ-11711)

21 dic 2026. Método Consulta Legal: cada punto cierra con texto resuelto o motivo explícito. **Puntos abiertos sin propuesta: 0.** Nada se envió a terceros; nada se aplica sin la tarjeta de Adri (público/legal).

## Qué se había hecho antes (revisado)
- **Opt-in de WhatsApp:** decisión D1 de Adri (19-20 dic, `docs/auditorias/momentos-y-canales-complementos-2026-12-19.md` §6): «Casilla + abogado», antes de encenderla pasa por Consulta Legal (REPEP y LFPDPPP). **La consulta no se había hecho**; no hay dictamen en `legal/consulta-legal/dictamenes/` (solo venta fuera de México y guardar tarjetas).
- **Tiqets 3.5.2:** se dejó como pendiente en el mismo documento (§6) y en el informe «Tiqets Go City Klook a fondo» (repo privado, R11). **La consulta no se había hecho.** Guardar tarjetas sí: dictamen del 20 dic, PR #1585 (no se repite).
- Lo que ya existe en código: `src/marketing/lib/consent.ts` (REQ-11202/11203/11204: casilla de correo sin marcar, versión `CONSENT_VERSION`, método, baja en un clic) y `src/legal/lib/marketing-consent.ts` (REQ-084, borrador). **No hay casilla de WhatsApp.**

---
## PARTE 1. Opt-in de WhatsApp
**Referente que pidió Adri:** formulario de registro de WTM (Reed Exhibitions), según su descripción: casillas separadas y sin marcar por canal y por empresa, una casilla aparte para compartir datos con afiliados, enlace para revocar y enlace a la política de privacidad. (La imagen no estaba disponible para esta sesión; se aplicó la descripción. Si difiere, se ajusta.)

### Fuentes
- **Meta, Política de mensajería de WhatsApp Business** (`whatsappbusiness.com/policy`, leída 21-12-2026): solo se puede contactar a quien (a) dio su número y (b) «you have received opt-in permission from the recipient confirming that they wish to receive subsequent messages»; el negocio decide el método y es responsable de que cumpla la ley aplicable; hay que respetar todo pedido de bloqueo o de dejar de recibir mensajes.
- **LFPDPPP 2025** (art. 7 consentimiento expreso por medios electrónicos con «signos inequívocos»; art. 15 fr. III finalidades que requieren consentimiento; art. 2 fr. XX encargado vs. transferencia; art. 35 transferencias a terceros). Citas ya verificadas en el dictamen del 20 dic.
- **LFPC arts. 17, 18 y 18 Bis** (derecho a no recibir publicidad, REPEP, prohibición de usar datos con fines publicitarios de quien lo pidió). Cotejar el texto vigente del DOF antes de publicar (no se pudo abrir el DOF en esta sesión).

### 1. ¿Casilla aparte y sin marcar basta como opt-in? **Sí.**
Cumple Meta (permiso confirmado y por escrito electrónico) y el consentimiento expreso de LFPDPPP art. 7. No basta: casilla premarcada, aceptar los Términos, ni haber escrito a Mila una vez (eso habilita **responder** dentro de la ventana de 24 h, no mandar ofertas después).

### 2. Dos permisos distintos, no uno
| Permiso | Qué habilita | Casilla |
|---|---|---|
| **A. Avisos de tu viaje por WhatsApp** (utilidad: confirmación, recordatorio, punto de encuentro, plan del día) | Plantillas de utilidad, sin oferta | Sin marcar, aparte, **opcional**; no condiciona la compra |
| **B. Recomendaciones y ofertas de complementos por WhatsApp** (marketing) | Plantillas de marketing y ligas de afiliado | Sin marcar, **aparte de A**, opcional |
| **C. Compartir tus datos con empresas aliadas** (afiliados) | Nada hoy | **No se pone casilla hasta que exista el flujo**; ver punto 5 |
El correo mantiene su casilla actual (REQ-11202). Cada casilla se guarda por separado: canal, finalidad, fecha, versión del texto, método, folio e IP (evidencia, como en guardar tarjetas).

### 3. Textos (6 idiomas; aquí es/en; pt/fr/de/it se traducen en el PR)
- **A (es):** «Quiero recibir por WhatsApp avisos de mi viaje (confirmación, recordatorios y punto de encuentro) al número que registré.» Ayuda: «Es opcional y no afecta tu reserva. Puedes dejar de recibirlos respondiendo BAJA o desde Mi cuenta.»
- **B (es):** «Quiero recibir por WhatsApp recomendaciones y ofertas de experiencias y complementos de Travel Puzzle.» Ayuda: «Es opcional y no afecta tu reserva. Puedes dejar de recibirlos respondiendo BAJA o desde Mi cuenta.»
- **A (en):** «I want to receive WhatsApp updates about my trip (confirmation, reminders and meeting point) at the number I provided.» **B (en):** «I want to receive WhatsApp recommendations and offers for experiences and add-ons from Travel Puzzle.»
- Junto a las casillas, una línea con dos enlaces: «Aviso de privacidad» y «Cómo darte de baja». El aviso cita a Meta como proveedor del canal.

### 4. Revocar, baja y REPEP
- **Baja en un solo paso:** responder BAJA/STOP/ALTO (Mila ya lo trata, regla K1/K2 de zoefel-mila) o «Mi cuenta → Preferencias». Surte efecto de inmediato, se registra y se respeta aunque la persona siga siendo cliente (quita ofertas, no avisos de utilidad si dejó A marcada). Lo exige Meta y LFPC art. 17.
- **REPEP:** no limpia el opt-in (quien marcó la casilla B dio permiso expreso posterior), pero la baja y el REPEP mandan sobre cualquier ola de marketing. Antes de cada envío de marketing se excluye a quien esté en baja.
- **Cada mensaje de marketing** nombra a Travel Puzzle, y trae la forma de darse de baja (LFPC art. 17).

### 5. Compartir con afiliados (casilla C)
- Hoy **no se comparten datos personales con Tiqets, Go City ni Klook**: la liga lleva un sub-ID propio y la compra la hace el cliente en su sitio. Sin transferencia, no hay casilla C ni cláusula (LFPDPPP art. 35 solo aplica si comunicamos datos a un tercero distinto del encargado).
- Si algún día se comparten datos, se agrega casilla C separada y sin marcar, con nombre del tercero y finalidad, y vuelve a esta consulta. El aviso de privacidad ya dice que hay tratamiento fuera de México.

### 6. Aviso de privacidad (integral y simplificado, 6 idiomas)
Agregar finalidad no necesaria con consentimiento: «Si usted lo elige, le enviaremos por WhatsApp avisos de su viaje y, si lo elige aparte, recomendaciones y ofertas. Puede retirar cada permiso cuando quiera respondiendo BAJA o desde Mi cuenta; su negativa no afecta sus reservas.» Datos: número de WhatsApp. Encargado: Meta Platforms (canal de mensajería), sin transferencia. `privacidad.ts` dice «No editar sin OK del PO»: va con tarjeta.

### 7. Condiciones para encender (todas con prueba REQ-11710)
1. Casillas sin marcar y separadas, a 390 y 1366 px.
2. Migración con registro por canal/finalidad/versión/fecha/método (candado: OK de Adri en el momento).
3. «Mi cuenta → Preferencias» con revocar, y BAJA por Mila, **en producción antes** de publicar el aviso.
4. Ningún envío de marketing a quien no tenga B, ni a quien esté en baja.
5. Plantillas de Meta en categoría correcta (utilidad sin oferta: regla D2).

---
## PARTE 2. Tiqets, cláusula 3.5.2 (no competencia)
### Texto y fuente
Términos de afiliado de Tiqets (PDF sin fecha ni versión, `s3.eu-west-1.amazonaws.com/tiqets-cdn/partners/affiliate_terms/09fc8b55…pdf`): **3.5.2** «The Partner agrees to not offer any products or services and/or Suppliers on its websites that are available as Solution on the Tiqets website for the duration of the Agreement» (hasta 5 años); **3.5.1** prohíbe contactar a los proveedores conectados a Tiqets; **3.5.3** exige comparaciones de precio transparentes y correctas. No se pudo confirmar que el PDF sea el vigente ni si aplica por Travelpayouts (programa 89).

### 1. ¿Choca con Travel Puzzle? **Sí, leída al pie de la letra, si firmáramos directo.**
Vendemos tours propios y de FREETOUR que también pueden estar en Tiqets; «products or services … available on the Tiqets website» no distingue entradas de tours y obligaría a retirar esos productos de nuestro sitio. Además choca con la regla «un producto publicado sale en el catálogo único» (REQ-1605) y con el candado de proveedores.

### 2. Decisión
- **No se firma contrato directo con Tiqets** ni se usa su Booking/Distributor API **sin** renegociar 3.5.2. Queda como estaba (informe, R11).
- **Por Travelpayouts (fase 1):** se sigue con liga de afiliado con sub-ID, **si Travelpayouts confirma por escrito** que 3.5.2 no aplica a la red. Sin esa respuesta, Mila no manda ligas de Tiqets (condición del informe). Es correo a proveedor: candado M8 (hilo completo, Consulta Legal desde la v1 —esta parte—, horario de oficina, Mila con copia a Adri y Claudia) y **OK de Adri en el momento**.
- **Si se quiere contrato directo, contrapropuesta mínima a 3.5.2:** (a) limitar a «entradas y pases de las atracciones listadas en Tiqets», sin tours guiados ni experiencias de operadores; (b) excluir expresamente productos propios y de proveedores con acuerdo previo (FREETOUR y los demás); (c) vigencia ≤ 12 meses y salida con 30 días de aviso; (d) sin exclusividad sobre canales fuera del sitio (Mila, correo). Si rechazan (a)–(b), no se firma.
- 3.5.1: no contactamos proveedores por su listado en Tiqets; nuestros acuerdos nacen de la relación propia (ya documentada en los expedientes). 3.5.3: cualquier comparación de precios en el sitio con Tiqets se hace con precio verificado o no se hace.

### Texto del correo a Travelpayouts (borrador, NO enviado)
«Hello, before activating the Tiqets (89), Go City (62) and Klook (137) programs: (1) Do Tiqets' direct partner terms, in particular clause 3.5.2 (non-compete), apply to publishers who join through Travelpayouts? (2) Are one-to-one WhatsApp Business messages (with prior opt-in), email and chatbot links allowed as traffic sources? (3) Which sources does Klook prohibit? Please answer in writing.»

## Qué queda y quién
1. REQ-11710 (código y textos del opt-in, tras tarjeta de Adri): frente de Duet/Constructora, migración con OK de Adri.
2. REQ-11711: correo a Travelpayouts por Mila (M8) con OK de Adri; mientras tanto, Tiqets queda sin ligas por Mila.
