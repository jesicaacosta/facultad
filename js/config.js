// Guardamos datos fijos de configuración en un objeto que no se puede editar por accidente.
export const APP_CONFIG = Object.freeze({
  // Acá va el ID público que te da Google Cloud (no es una contraseña secreta).
  googleClientId: "",
  // Permiso mínimo: solo tocar archivos creados por esta app.
  driveScope: "https://www.googleapis.com/auth/drive.file",
  // Nombre del archivo donde se guardan tus materias y notas.
  driveFileName: "mi-facultad-datos.json",
});

// Revisa antes de intentar conectar que hayas pegado un Client ID con formato válido.
export function checkClientId() {
  const id = APP_CONFIG.googleClientId.trim(); // Quitamos espacios al principio y al final.
  if (!id.endsWith(".apps.googleusercontent.com")) { // Validamos que tenga el formato correcto.
    throw new Error("Falta configurar un Client ID válido en js/config.js"); // Lanzamos un error si no es válido. 
  }
}