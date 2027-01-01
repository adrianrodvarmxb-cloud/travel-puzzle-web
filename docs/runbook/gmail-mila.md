# Runbook · Credencial de Gmail para que Mila lea los hilos de proveedores (REQ-11295, REQ-11299)

Mila lee, solo lectura, el buzón **travelpuzzlemexico@gmail.com** (ahí llegan adrianrodvar@, claulet@ y comercial@) para registrar los hilos con proveedores. Necesita un solo secreto, `GMAIL_TP_OAUTH`, **en GitHub Actions, no en Cloudflare**. Sin él, el workflow «Gmail de proveedores» termina en verde con el aviso `gmail sin credencial` y todo sigue como hoy. En el sitio también depende de `PROVEEDORES_MILA_ON`.

**Por qué en GitHub Actions (REQ-11299):** el Worker travel-puzzle-web ya tiene 128 variables entre texto y secretos, el máximo de Cloudflare («Variables per Worker (secrets + text) 128», error 10055); un secreto más no cabe. Por eso la lectura corre en `.github/workflows/gmail-proveedores.yml` (cada hora, de lunes a viernes de 8:00 a 19:00 CDMX, y a mano): el script `src/scripts/gmail-proveedores.ts` lee Gmail y le manda cada mensaje nuevo al sitio (`POST /api/proveedores/gmail`), que lo guarda igual que un correo de comercial@ y sube sus documentos a cPanel. El sitio acepta al script con `MILA_AVISOS_SECRET`, que ya está cargado en GitHub y en el Worker: no hay que cargar nada más.

Ningún valor real va en el chat, en el repo ni en este documento. Lo carga el PO.

## Puente de permiso (REQ-12536): el camino recomendado, sin token que renovar

Cambiar la contraseña de Google anula el refresh token (pasos 4 y 5). Con el puente no hay token guardado: un script dentro de la cuenta presta un permiso de solo lectura de una hora. Google dice que [el cambio de contraseña no revoca lo hecho con Apps Script](https://knowledge.workspace.google.com/admin/apps/automatic-oauth-20-token-revocation-upon-password-change); la página es de cuentas de empresa y para @gmail.com falta comprobarlo.

1. Con **travelpuzzlemexico@gmail.com**, entra a https://script.google.com y crea un «Proyecto nuevo».
2. Pega en `Código.gs` el contenido de `src/scripts/gmail-puente/Code.gs`. En «Configuración del proyecto» marca «Mostrar el archivo de manifiesto appsscript.json» y pega en él `src/scripts/gmail-puente/appsscript.json`. En «Servicios» confirma que aparezca **Gmail**.
3. En el editor elige la función `crearLlave`, dale «Ejecutar» y acepta el permiso («Configuración avanzada → Ir al proyecto»). La llave sale en el registro de ejecución.
4. «Implementar → Nueva implementación → Aplicación web», ejecutar como **yo**, acceso **cualquier persona**. Copia la dirección que termina en `/exec`.
5. En GitHub, en el secreto `GMAIL_TP_OAUTH`, pega en una línea `{"url":"…/exec","llave":"…"}`. La llave no va en el chat ni en el repo.
6. Actions → «Gmail de proveedores» → «Run workflow». Debe decir `estado: "leido"`.

Quien tenga la dirección y la llave puede leer el correo: si se sospecha, corre otra vez `crearLlave` y cambia el secreto. Si se cambia el script, hay que publicar una versión nueva de la implementación. Para regresar al token, sigue los pasos 1 a 6 de abajo; el lector acepta los dos formatos.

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

## 5. Cargar el secreto en GitHub Actions
El valor es un JSON en una sola línea:

```
{"client_id":"<ID de cliente>","client_secret":"<secreto del cliente>","refresh_token":"<refresh token>"}
```

1. GitHub → repositorio **travel-puzzle-web** → **Settings → Secrets and variables → Actions**.
2. Pestaña **Secrets** → **New repository secret**.
3. Nombre: `GMAIL_TP_OAUTH`. Valor: el JSON. → **Add secret**.

No va en Cloudflare ni en `wrangler.jsonc` (el Worker está en el tope de 128 variables). Un test falla si el nombre aparece en `wrangler.jsonc` o en el código del Worker.

## 6. Comprobar
- GitHub → **Actions → Gmail de proveedores → Run workflow** (o espera la siguiente hora en horario de oficina). El resumen de la corrida trae `{ estado: "leido", consultas, hilos, nuevos, registrados, historicos, documentos, errores }`.
- Si sale el aviso `gmail sin credencial`, el secreto no está en GitHub Actions o el JSON está incompleto.
- Si sale `sitio 401`, falta `MILA_AVISOS_SECRET` en GitHub o no coincide con el del Worker. Si el sitio contesta `proveedores_off`, `PROVEEDORES_MILA_ON` está apagado y no se lee nada.
- Si sale el error `gmail token 400: invalid_grant`, el refresh token caducó o se revocó: repite el paso 4 (y revisa que la app esté **En producción**).
- Los mensajes leídos de Gmail quedan en el historial del proveedor con «[gmail]» al inicio del resumen.

## Regreso
Borra el secreto `GMAIL_TP_OAUTH` en GitHub Actions (la lectura se apaga sola), desactiva el workflow «Gmail de proveedores» (Actions → … → Disable workflow) o revierte el PR. Para cortar el acceso desde Google: https://myaccount.google.com/permissions → quita la app.
