# Runbook · Credencial de Gmail para que Mila lea los hilos de proveedores (REQ-11295)

Mila lee, solo lectura, el buzón **travelpuzzlemexico@gmail.com** (ahí llegan adrianrodvar@, claulet@ y comercial@) para registrar los hilos con proveedores. Necesita un solo secreto del Worker, `GMAIL_TP_OAUTH`. Sin él, la lectura queda apagada sola (log `gmail sin credencial`) y todo sigue como hoy. También depende de `PROVEEDORES_MILA_ON`.

Ningún valor real va en el chat, en el repo ni en este documento. Lo carga el PO.

## 1. Proyecto de Google Cloud
1. Entra a https://console.cloud.google.com con la cuenta **travelpuzzlemexico@gmail.com**.
2. Crea un proyecto (por ejemplo «travel-puzzle-mila»).
3. En «APIs y servicios → Biblioteca», busca **Gmail API** y dale **Habilitar**.

## 2. Pantalla de consentimiento (que el refresh token no caduque)
1. «APIs y servicios → Pantalla de consentimiento de OAuth» (en la consola nueva: «Google Auth Platform → Público»).
2. Tipo de usuario: con una cuenta @gmail.com solo se puede **Externo**. (Con Google Workspace se elegiría **Interno**.)
3. Llena nombre de la app, correo de soporte y correo de contacto (travelpuzzlemexico@gmail.com).
4. En «Permisos / Scopes» agrega solo: `https://www.googleapis.com/auth/gmail.readonly`.
5. **Importante:** en «Público», cambia el estado de publicación de **Prueba** a **En producción** («Publicar app»). En modo «Prueba», Google invalida el refresh token a los **7 días**. En producción, una app sin verificar con un scope restringido muestra la pantalla «Google no verificó esta app»: como la usa solo el dueño del buzón, se acepta con «Configuración avanzada → Ir a la app». No hace falta mandar la app a verificación.

## 3. Cliente OAuth
1. «APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth».
2. Tipo: **Aplicación web**.
3. En «URI de redireccionamiento autorizados» agrega: `https://developers.google.com/oauthplayground`
4. Guarda el **ID de cliente** y el **Secreto del cliente** (no los pegues en ningún chat).

## 4. Sacar el refresh token con OAuth Playground
1. Abre https://developers.google.com/oauthplayground
2. Engrane (arriba a la derecha) → marca **Use your own OAuth credentials** y pega tu ID de cliente y tu secreto.
3. En «Step 1», en el cuadro «Input your own scopes», escribe `https://www.googleapis.com/auth/gmail.readonly` y dale **Authorize APIs**.
4. Entra con **travelpuzzlemexico@gmail.com** y acepta (solo pide leer el correo).
5. En «Step 2» dale **Exchange authorization code for tokens** y copia el **Refresh token**.
6. Opcional: en el engrane, quita las credenciales del Playground al terminar.

## 5. Cargar el secreto en Cloudflare
El valor es un JSON en una sola línea:

```
{"client_id":"<ID de cliente>","client_secret":"<secreto del cliente>","refresh_token":"<refresh token>"}
```

- **Con wrangler** (en la carpeta del repo): `npx wrangler secret put GMAIL_TP_OAUTH` y pega el JSON cuando lo pida.
- **Desde el panel:** Cloudflare → Workers y Pages → el Worker del sitio → Configuración → Variables y secretos → Agregar → tipo **Secreto**, nombre `GMAIL_TP_OAUTH`, valor el JSON → Implementar.

No se agrega nada a `wrangler.jsonc` (el Worker está en el tope de 128 variables): es un secreto.

## 6. Comprobar
- En la siguiente corrida del cron de proveedores (cada hora), la respuesta trae `gmail: { estado: "leido", hilos, nuevos, registrados, documentos, errores }`.
- Si dice `sin_credencial`, el secreto no está o el JSON está incompleto.
- Si sale el error `gmail token 400: invalid_grant`, el refresh token caducó o se revocó: repite el paso 4 (y revisa que la app esté **En producción**).
- Los mensajes leídos de Gmail quedan en el historial del proveedor con «[gmail]» al inicio del resumen.

## Regreso
Borra el secreto `GMAIL_TP_OAUTH` en Cloudflare (la lectura se apaga sola) o revierte el PR. Para cortar el acceso desde Google: https://myaccount.google.com/permissions → quita la app.
