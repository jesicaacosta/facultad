/* Sincronización con Google Drive.

   Cómo funciona, en corto:
   1) Google Identity Services (GIS) nos da un "token de acceso" temporal (dura cerca de
      1 hora) cuando aceptás darle permiso a la app. El permiso es "drive.file": la app
      SOLO puede ver los archivos que ella misma creó, nunca el resto de tu Drive.
   2) Con ese token hablamos con la API REST de Drive usando fetch (sin librerías).
   3) Guardamos TODO (materias, cursos, eventos y cuadernos) en un único archivo JSON
      llamado mi-facultad-datos.json, en "Mi unidad".
   4) Cada vez que cambia algo, la app espera unos segundos y sube el archivo. Al abrir la
      app (o al tocar "Sincronizar ahora") compara fechas y decide qué hacer.

   Reglas de sincronización (se guardan 3 datos en este navegador):
   - synced:     el valor de "updated" que tenían los datos en la última sincronización.
   - remoteTime: la fecha de modificación del archivo de Drive en esa misma sincronización.
   - fileId:     el id del archivo en Drive, para no buscarlo cada vez.
   Con eso: "local cambió" = S.updated != synced; "Drive cambió" = modifiedTime != remoteTime.
   Si cambió solo uno, gana ese. Si cambiaron los dos hay conflicto y te preguntamos. */
function lsGet(k) {
  try {
    return localStorage.getItem(k) || "";
  } catch (e) {
    return "";
  }
}
function lsSet(k, v) {
  try {
    localStorage.setItem(k, v);
  } catch (e) {}
}
var DRIVE = {
  clientId: typeof GOOGLE_CLIENT_ID === "string" ? GOOGLE_CLIENT_ID : "",
  fileName: "mi-facultad-datos.json",
  scope: "https://www.googleapis.com/auth/drive.file",
  api: "https://www.googleapis.com",
  token: null,
  expires: 0,
  client: null,
  fileId: lsGet("facu_drive_file"),
  remoteTime: lsGet("facu_drive_mt"),
  synced: lsGet("facu_drive_synced"),
  on: lsGet("facu_drive_on") === "1",
  needAuth: false,
  busy: false,
  again: false,
  timer: null,
  last: "",
};
function drivePersist() {
  lsSet("facu_drive_file", DRIVE.fileId || "");
  lsSet("facu_drive_mt", DRIVE.remoteTime || "");
  lsSet("facu_drive_synced", DRIVE.synced || "");
  lsSet("facu_drive_on", DRIVE.on ? "1" : "");
}
function driveConfigured() {
  return /\.apps\.googleusercontent\.com$/.test(DRIVE.clientId) && DRIVE.clientId.indexOf("TU_") !== 0;
}
function driveHasToken() {
  return !!DRIVE.token && Date.now() < DRIVE.expires - 60000;
}
function driveClock() {
  return new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
}
function driveStatus(t, clickable) {
  DRIVE.last = t;
  status(t);
  var s = $("st");
  if (s) {
    s.style.cursor = clickable ? "pointer" : "";
    s.onclick = clickable ? function () { driveConnect(); } : null;
  }
}
function driveUI() {
  /* Redibuja Ajustes (si está abierto) para que muestre el estado actual. */
  var inFull = typeof full !== "undefined" && full;
  if (typeof tab !== "undefined" && tab === "ajustes" && !inFull && typeof render === "function") render();
}

/* ---------- 1) Permiso (token) ---------- */
function driveAuth(interactive) {
  return new Promise(function (ok, no) {
    if (typeof google === "undefined" || !google.accounts || !google.accounts.oauth2) {
      return no(new Error("gis"));
    }
    if (!DRIVE.client) {
      DRIVE.client = google.accounts.oauth2.initTokenClient({
        client_id: DRIVE.clientId,
        scope: DRIVE.scope,
        callback: function (r) {
          if (!r || r.error) return DRIVE.reject(new Error("auth"));
          DRIVE.token = r.access_token;
          DRIVE.expires = Date.now() + (r.expires_in || 3600) * 1000;
          DRIVE.resolve(r.access_token);
        },
        error_callback: function () {
          DRIVE.reject(new Error("auth"));
        },
      });
    }
    DRIVE.resolve = ok;
    DRIVE.reject = no;
    /* prompt "none" = intentar en silencio (al abrir la app); "" = mostrar la ventanita. */
    DRIVE.client.requestAccessToken({ prompt: interactive ? "" : "none" });
  });
}
async function driveEnsureAuth(interactive) {
  if (!driveHasToken()) await driveAuth(interactive);
}

/* ---------- 2) API de Drive ---------- */
async function driveApi(path, opts) {
  opts = opts || {};
  var headers = Object.assign({ Authorization: "Bearer " + DRIVE.token }, opts.headers || {});
  var r = await fetch(DRIVE.api + path, Object.assign({}, opts, { headers: headers }));
  if (r.status === 401) {
    DRIVE.token = null;
    throw new Error("auth");
  }
  if (!r.ok) {
    var e = new Error("drive " + r.status);
    e.status = r.status;
    throw e;
  }
  return r;
}
async function driveFind() {
  var q = encodeURIComponent("name='" + DRIVE.fileName + "' and trashed=false");
  var r = await driveApi("/drive/v3/files?q=" + q + "&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id,modifiedTime)");
  return (await r.json()).files[0] || null;
}
async function driveMeta(id) {
  var r = await driveApi("/drive/v3/files/" + id + "?fields=id,modifiedTime,trashed");
  var m = await r.json();
  return m.trashed ? null : m;
}
/* Devuelve los metadatos del archivo (o null si todavía no existe) y recuerda su id. */
async function driveLocate() {
  var meta = null;
  if (DRIVE.fileId) {
    try {
      meta = await driveMeta(DRIVE.fileId);
    } catch (e) {
      if (e.status !== 404) throw e;
    }
  }
  if (!meta) {
    meta = await driveFind();
    DRIVE.fileId = meta ? meta.id : "";
    drivePersist();
  }
  return meta;
}
async function driveDownload() {
  var r = await driveApi("/drive/v3/files/" + DRIVE.fileId + "?alt=media");
  var d = await r.json();
  if (!d || d.app !== "mi-facultad" || !Array.isArray(d.subs)) throw new Error("El archivo de Drive no es una copia de Mi Facultad.");
  return d;
}
function driveJson() {
  return JSON.stringify({
    app: "mi-facultad",
    version: 2,
    updated: S.updated || "",
    savedAt: new Date().toISOString(),
    subs: S.subs,
    courses: S.courses || [],
    events: S.events || [],
  });
}
/* Sube el estado actual. Crea el archivo la primera vez y lo pisa las siguientes. */
async function driveUpload() {
  var snap = S.updated || "",
    text = driveJson(),
    r;
  if (DRIVE.fileId) {
    r = await driveApi("/upload/drive/v3/files/" + DRIVE.fileId + "?uploadType=media&fields=id,modifiedTime", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: text,
    });
  } else {
    var b = "facultad" + Date.now(),
      meta = JSON.stringify({ name: DRIVE.fileName, mimeType: "application/json" }),
      body =
        "--" + b + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + meta +
        "\r\n--" + b + "\r\nContent-Type: application/json\r\n\r\n" + text + "\r\n--" + b + "--";
    r = await driveApi("/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime", {
      method: "POST",
      headers: { "Content-Type": "multipart/related; boundary=" + b },
      body: body,
    });
  }
  var j = await r.json();
  DRIVE.fileId = j.id;
  DRIVE.remoteTime = j.modifiedTime;
  DRIVE.synced = snap;
  drivePersist();
  if ((S.updated || "") === snap && typeof markBackupSaved === "function") markBackupSaved();
  driveStatus("☁️ Drive: guardado " + driveClock());
}
/* Reemplaza los datos locales por los de Drive. */
function applyRemote(d, meta) {
  resetS({ subs: d.subs || [], courses: d.courses || [], events: d.events || [], updated: d.updated || "" });
  lsSet(KEY, JSON.stringify(S));
  DRIVE.remoteTime = meta.modifiedTime;
  DRIVE.synced = S.updated || "";
  drivePersist();
  if (typeof markBackupSaved === "function") markBackupSaved();
  render();
  driveStatus("☁️ Drive: datos traídos " + driveClock());
}
function hasData() {
  return !!(S.subs.length || (S.courses || []).length || (S.events || []).length);
}

/* ---------- 3) La decisión: ¿subir, bajar o preguntar? ---------- */
async function driveSyncCore(interactive) {
  await driveEnsureAuth(interactive);
  var meta = await driveLocate();
  if (!meta) {
    await driveUpload(); /* no hay archivo en Drive: lo creamos con lo de acá */
    return;
  }
  var remoteChanged = meta.modifiedTime !== DRIVE.remoteTime,
    localChanged = (S.updated || "") !== (DRIVE.synced || "");
  if (!remoteChanged && !localChanged) {
    driveStatus("☁️ Drive al día " + driveClock());
    return;
  }
  if (!remoteChanged) {
    await driveUpload(); /* solo cambió lo local */
    return;
  }
  var d = await driveDownload();
  if (!localChanged || !hasData()) {
    applyRemote(d, meta); /* solo cambió Drive (por ejemplo, editaste desde otro dispositivo) */
    return;
  }
  if ((d.updated || "") === (S.updated || "")) {
    DRIVE.remoteTime = meta.modifiedTime;
    DRIVE.synced = S.updated || "";
    drivePersist();
    driveStatus("☁️ Drive al día " + driveClock());
    return;
  }
  /* Cambiaron los dos lados: preguntamos. Si cancelás no se toca nada. */
  driveStatus("Drive: hay dos versiones distintas", true);
  ask(
    "Hay dos versiones distintas.<br>En Drive: <b>" + fd(d.updated) + "</b><br>En este dispositivo: <b>" + fd(S.updated) +
      "</b><br><br>Si elegís la de Drive, se reemplaza lo que tenés acá. Si cancelás no se toca nada y podés decidir desde Importar.",
    function () {
      applyRemote(d, meta);
    },
    "Usar la de Drive",
  );
}
/* Envoltorio: evita dos sincronizaciones a la vez y traduce los errores a mensajes. */
async function driveRun(fn) {
  if (DRIVE.busy) {
    DRIVE.again = true;
    return;
  }
  DRIVE.busy = true;
  try {
    await fn();
    DRIVE.needAuth = false;
  } catch (e) {
    var m = (e && e.message) || String(e);
    if (m === "auth") {
      DRIVE.token = null;
      DRIVE.needAuth = true;
      driveStatus("☁️ Drive: tocá acá para reconectar", true);
    } else if (m === "gis") driveStatus("Drive: no cargó Google (¿sin internet?)");
    else if (e instanceof TypeError) driveStatus("Drive sin conexión; se reintenta luego");
    else driveStatus("Drive: " + m);
  } finally {
    DRIVE.busy = false;
    driveUI();
    if (DRIVE.again) {
      DRIVE.again = false;
      driveSchedule();
    }
  }
}

/* ---------- 4) Funciones que usa el resto de la app ---------- */
/* La llama save() cada vez que cambia algo: espera 3 s de calma y sincroniza. */
function driveSchedule() {
  if (!DRIVE.on || !driveConfigured()) return;
  clearTimeout(DRIVE.timer);
  driveStatus("☁️ Drive: cambios pendientes…");
  DRIVE.timer = setTimeout(function () {
    if (!driveHasToken()) {
      DRIVE.needAuth = true;
      driveStatus("☁️ Drive: tocá acá para reconectar", true);
      driveUI();
      return;
    }
    driveRun(function () { return driveSyncCore(false); });
  }, 3000);
}
function driveConnect() {
  DRIVE.on = true;
  drivePersist();
  return driveRun(function () { return driveSyncCore(true); });
}
function driveSyncNow() {
  return driveRun(function () { return driveSyncCore(true); });
}
function driveDisconnect() {
  try {
    if (DRIVE.token && typeof google !== "undefined") google.accounts.oauth2.revoke(DRIVE.token, function () {});
  } catch (e) {}
  DRIVE.on = false;
  DRIVE.token = null;
  DRIVE.needAuth = false;
  DRIVE.fileId = "";
  DRIVE.remoteTime = "";
  DRIVE.synced = "";
  drivePersist();
  driveStatus("modo local");
  driveUI();
}
function driveForcePull() {
  ask("Esto reemplaza lo que tenés en este dispositivo por lo que hay en Drive. ¿Seguimos?", function () {
    driveRun(async function () {
      await driveEnsureAuth(true);
      var meta = await driveLocate();
      if (!meta) return msg("No encontré el archivo en Drive.");
      applyRemote(await driveDownload(), meta);
    });
  }, "Traer de Drive");
}
function driveForcePush() {
  ask("Esto reemplaza lo que hay en Drive por lo de este dispositivo. ¿Seguimos?", function () {
    driveRun(async function () {
      await driveEnsureAuth(true);
      await driveLocate();
      await driveUpload();
    });
  }, "Subir a Drive");
}
/* Al abrir la app: si ya estabas conectada, intenta reconectar en silencio. */
function driveBoot(tries) {
  if (!driveConfigured() || !DRIVE.on) return;
  tries = tries || 0;
  if (typeof google === "undefined" || !google.accounts) {
    if (tries < 50) return void setTimeout(function () { driveBoot(tries + 1); }, 200);
    return driveStatus("Drive: no cargó Google (¿sin internet?)");
  }
  driveRun(function () { return driveSyncCore(false); });
}
/* HTML de la sección "Google Drive" de Ajustes. */
function driveSection() {
  var h = "<h2>Google Drive</h2>";
  if (!driveConfigured())
    return h + '<p class="mu">Falta pegar tu Client ID de Google en <b>js/config.js</b>. Seguí la guía, Paso 4.</p>';
  if (!DRIVE.on)
    return (
      h +
      '<p class="mu">Conectá tu cuenta para guardar y sincronizar tus datos en un archivo de tu Drive (<b>mi-facultad-datos.json</b>). La app solo puede ver ese archivo, nada más de tu Drive.</p><div class="row"><button class="btn" onclick="driveConnect()">Conectar con Google Drive</button></div>'
    );
  return (
    h +
    '<p class="mu">Conectado. ' + (DRIVE.needAuth ? "<b>Tocá Reconectar</b> para seguir sincronizando." : "Estado: " + esc(DRIVE.last || "listo")) +
    '</p><div class="row">' +
    (DRIVE.needAuth ? '<button class="btn" onclick="driveConnect()">Reconectar</button>' : '<button class="btn" onclick="driveSyncNow()">Sincronizar ahora</button>') +
    '<button class="btn g" onclick="driveForcePull()">Traer lo de Drive</button><button class="btn g" onclick="driveForcePush()">Subir lo de este dispositivo</button><button class="btn g" onclick="driveDisconnect()">Desconectar</button></div>'
  );
}
