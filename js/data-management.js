/* Importación, copias de seguridad, eventos académicos y reloj de la página. */
function fd(iso) {
  if (!iso) return "sin datos";
  var d = new Date(iso);
  return (
    d.toLocaleDateString("es-AR") +
    " " +
    d.toLocaleTimeString("es-AR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
  );
}
function msg(t) {
  var e = $("bm");
  if (e) e.textContent = t;
  status(t);
}
function ask(m, ok, label) {
  var d = document.createElement("div");
  d.id = "cf";
  d.innerHTML =
    '<div class="sheet cfb"><p>' +
    m +
    '</p><div class="row" style="justify-content:flex-end"><button class="btn g" id="cfn">Cancelar</button><button class="btn" id="cfy">' +
    (label || "Aceptar") +
    "</button></div></div>";
  document.body.appendChild(d);
  $("cfn").onclick = function () {
    d.remove();
  };
  $("cfy").onclick = function () {
    d.remove();
    ok();
  };
}
/* Exige confirmación y genera una copia antes de borrar los datos. */
function wipe() {
  ask(
    "⚠️ Vas a borrar <b>TODO</b>: materias, notas, parciales, cursos, cuadernos y eventos. No se puede deshacer.<br><br>Antes te voy a descargar una copia de seguridad.",
    function () {
      setTimeout(function () {
        askText(
          "Para confirmar, escribí <b>BORRAR</b> en mayúsculas:",
          function (v) {
            if (v !== "BORRAR") {
              msg("No coincide, no se borró nada.");
              return;
            }
            dl().then(function (ok) {
              if (!ok) {
                msg(
                  "No pude guardar la copia de seguridad, así que no borré nada.",
                );
                return;
              }
              resetS({ subs: [], courses: [], events: [] });
              save();
              render();
              msg(
                "Datos borrados. La copia quedó descargada por si querés restaurarla.",
              );
            });
          },
        );
      }, 0);
    },
    "Continuar",
  );
}
/* Crea una copia JSON con el estado actual y sus fechas de referencia. */
function backupJson() {
  var now = new Date();
  return JSON.stringify(
    {
      app: "mi-facultad",
      version: 1,
      exportedAt: now.toISOString(),
      updated: S.updated || now.toISOString(),
      subs: S.subs,
      courses: S.courses,
      events: S.events,
    },
    null,
    1,
  );
}
function downloadJson(data, filename, notice) {
  var url = URL.createObjectURL(
    new Blob([data], { type: "application/json" }),
  );
  var link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 1000);
  var remembered = markBackupSaved();
  msg(
    remembered
      ? notice
      : notice + " No se pudo recordar el estado guardado en este navegador.",
  );
  return true;
}
async function backupFileExists(handle) {
  try {
    await handle.getFile();
    return true;
  } catch (e) {
    if (e && e.name == "NotFoundError") return false;
    throw e;
  }
}
async function writeBackupFile(handle, exists) {
  var message = exists
    ? 'El archivo "' + handle.name + '" ya existe. ¿Querés sobrescribirlo?'
    : 'No existe "' +
      handle.name +
      '". Se guardará una nueva copia JSON. ¿Querés continuar?';
  if (!window.confirm(message)) {
    msg("Guardado cancelado; tus cambios siguen pendientes.");
    return false;
  }
  if (typeof handle.queryPermission == "function") {
    var permission = await handle.queryPermission({ mode: "readwrite" });
    if (permission != "granted" && typeof handle.requestPermission == "function")
      permission = await handle.requestPermission({ mode: "readwrite" });
    if (permission != "granted") {
      msg("No se concedió permiso para guardar el archivo.");
      return false;
    }
  }
  var writable = await handle.createWritable();
  await writable.write(backupJson());
  await writable.close();
  backupHandle = handle;
  backupTargetExists = true;
  msg(
    markBackupSaved()
      ? "Copia JSON guardada: " + handle.name
      : "Copia JSON guardada, pero no se pudo recordar el estado en este navegador.",
  );
  return true;
}
/* Guarda el JSON elegido; usa descarga si el navegador no ofrece selector. */
async function saveBackup() {
  var handle = backupHandle,
    exists = backupTargetExists;
  try {
    if (!handle) {
      if (typeof window.showSaveFilePicker != "function") {
        return downloadJson(
          backupJson(),
          "mi-facultad-copia.json",
          "Tu navegador descargó una copia nueva. Para reemplazar otra, elegí el archivo descargado y confirmá la sustitución.",
        );
      }
      handle = await window.showSaveFilePicker({
        suggestedName: "mi-facultad-copia.json",
        types: [
          {
            description: "Copia JSON de Mi Facultad",
            accept: { "application/json": [".json"] },
          },
        ],
      });
    }
    exists = await backupFileExists(handle);
    backupHandle = handle;
    backupTargetExists = exists;
    return await writeBackupFile(handle, exists);
  } catch (e) {
    if (e && e.name == "AbortError") return false;
    msg("No se pudo guardar la copia JSON.");
    return false;
  }
}
/* Descarga otra copia fechada sin reemplazar el archivo seleccionado. */
async function dl() {
  var now = new Date(),
    stamp = now.toISOString().replace(/[:.]/g, "-");
  return downloadJson(
    backupJson(),
    "mi-facultad-copia-" + stamp + ".json",
    "Copia descargada: mi-facultad-copia-" + stamp + ".json",
  );
}
/* Abre el selector nativo para leer una copia y conservar su permiso de escritura. */
async function chooseRestoreBackup() {
  if (typeof window.showOpenFilePicker != "function") {
    $("backup-input").click();
    return;
  }
  try {
    var handles = await window.showOpenFilePicker({
      multiple: false,
      types: [
        {
          description: "Copia JSON de Mi Facultad",
          accept: { "application/json": [".json"] },
        },
      ],
    });
    var handle = handles[0],
      file = await handle.getFile();
    restoreBackupFile(file, handle);
  } catch (e) {
    if (!e || e.name != "AbortError")
      msg("No se pudo abrir la copia JSON.");
  }
}
/* Valida la copia elegida y pide confirmación antes de reemplazar datos. */
function rest(inp) {
  var f = inp.files[0];
  inp.value = "";
  if (f) restoreBackupFile(f, null);
}
function restoreBackupFile(f, handle) {
  var r = new FileReader();
  r.onload = function () {
    var d;
    try {
      d = JSON.parse(r.result);
    } catch (e) {}
    if (!d || d.app != "mi-facultad" || !Array.isArray(d.subs)) {
      msg("Ese archivo no parece una copia de Mi Facultad.");
      return;
    }
    var cu = S.updated || "",
      nw =
        d.updated && cu
          ? d.updated > cu
            ? "Esta copia es <b>más nueva</b> que tus datos actuales."
            : d.updated < cu
              ? "Ojo: esta copia es <b>más vieja</b> que tus datos actuales."
              : "Son de la misma fecha."
          : "";
    ask(
      "Copia actualizada el <b>" +
        fd(d.updated) +
        "</b>.<br>Tus datos actuales: <b>" +
        fd(cu) +
        "</b>.<br>" +
        nw +
        "<br><br>Restaurar reemplaza todo lo que tenés ahora.",
      function () {
          backupHandle = handle;
          backupTargetExists = !!handle;
        resetS({
          subs: d.subs,
          courses: d.courses || [],
          events: d.events || [],
        });
        var savedLocally = save();
        render();
        msg(
          !savedLocally
            ? "Copia restaurada, pero no se pudo guardar en este navegador. Verificá la sincronización antes de cerrar."
            : backupUnsaved
              ? "Copia restaurada. Usá Guardar para actualizar el archivo JSON."
              : "Copia restaurada; no había cambios nuevos para guardar.",
        );
      },
      "Restaurar",
    );
  };
  r.readAsText(f);
}
/* Interpreta una materia por línea en el formato año;cuatrimestre;nombre. */
function imp() {
  var n = 0;
  $("imp")
    .value.split("\n")
    .forEach(function (l) {
      var p = l.split(/[;|\t]/).map(function (x) {
        return x.trim();
      });
      if (p.length < 3 || !p[2]) return;
      var y = parseInt(p[0]),
        c = parseInt(p[1]);
      if (isNaN(y)) return;
      S.subs.push({
        id: uid(),
        y: y,
        c: isNaN(c) ? 0 : c,
        name: p[2],
        estado: "pendiente",
        parciales: [],
      });
      n++;
    });
  if (n) {
    save();
    if (confirmUnsavedNavigation()) {
      tab = "plan";
      render();
    }
  } else alert("No encontré líneas válidas.");
}
function addOne() {
  var n = $("an").value.trim();
  if (!n) {
    msg("Poné el nombre de la materia.");
    return;
  }
  var y = parseInt($("ay").value) || 1,
    c = parseInt($("ac").value);
  S.subs.push({
    id: uid(),
    y: y,
    c: c,
    name: n,
    estado: "pendiente",
    parciales: [],
    cuaderno: [],
  });
  save();
  if (confirmUnsavedNavigation()) {
    tab = "plan";
    render();
  }
}
function addEv() {
  var d = $("ed").value,
    t = $("et").value.trim();
  if (!d || !t) return;
  S.events.push({ id: uid(), date: d, title: t });
  save();
  render();
}
function delEv(i) {
  S.events = S.events.filter(function (e) {
    return e.id != i;
  });
  save();
  render();
}
function gs(i) {
  return S.subs.concat(S.courses || []).filter(function (s) {
    return s.id == i;
  })[0];
}
function today() {
  var d = new Date();
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}
/* Actualiza el reloj y la fecha localizados en español argentino. */
function tick() {
  var d = new Date(),
    e = $("clk");
  if (!e) return;
  e.innerHTML =
    '<span class="ck">' +
    d.toLocaleTimeString("es-AR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }) +
    '</span><span class="cd">' +
    d.toLocaleDateString("es-AR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }) +
    "</span>";
}
tick();
setInterval(tick, 1000);
