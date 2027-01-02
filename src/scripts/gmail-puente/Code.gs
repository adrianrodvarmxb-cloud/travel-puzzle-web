// REQ-12536: puente de permiso. Vive en script.google.com dentro de travelpuzzlemexico@gmail.com (pasos en
// docs/runbook/gmail-mila.md) y le presta al lector de GitHub un permiso de solo lectura que dura una hora.

// Córrelo una vez desde el editor: crea la llave y la muestra en el registro para pegarla en GitHub.
// Volver a correrlo cambia la llave (la anterior deja de servir).
function crearLlave() {
  var llave = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
  PropertiesService.getScriptProperties().setProperty("LLAVE", llave);
  Logger.log(llave);
}

function doPost(e) {
  var llave = PropertiesService.getScriptProperties().getProperty("LLAVE");
  var dada = null;
  try { dada = JSON.parse(e.postData.contents).llave; } catch (x) {}
  var r = llave && dada === llave ? { access_token: ScriptApp.getOAuthToken() } : { error: "no_autorizado" };
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}
