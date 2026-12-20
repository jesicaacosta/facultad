/* Configuración pública de Google.
   OJO: esto se carga como <script> común (no como módulo), así que NO usamos "export".
   El resto de la app son scripts comunes que comparten variables globales. */

// Object.freeze: nadie puede modificar estos valores por accidente mientras corre la app.
var APP_CONFIG = Object.freeze({
  // ID público que te da Google Cloud (no es una contraseña ni un secreto).
  // Pegalo entre las comillas. Termina en ".apps.googleusercontent.com".
  googleClientId: "",
  // Permiso mínimo: solo tocar los archivos que crea esta misma app (no el resto de tu Drive).
  driveScope: "https://www.googleapis.com/auth/drive.file",
  // Nombre del archivo donde se guardan tus materias, notas y cuadernos.
  driveFileName: "mi-facultad-datos.json",
});

// drive.js lee esta variable global para saber qué Client ID usar.
var GOOGLE_CLIENT_ID = APP_CONFIG.googleClientId.trim(); // trim() quita espacios sobrantes
