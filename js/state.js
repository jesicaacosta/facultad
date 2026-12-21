/* Estado compartido, datos iniciales y persistencia local/remota. */
var dirty = {},
  gone = {},
  vv = 0,
  pagesCol = null;
var S = { subs: [], courses: [], events: [] },
  tab = "inicio",
  planSection = "plan",
  ref = null,
  KEY = "facu_v1",
  BACKUP_KEY = "facu_v1_backup",
  tm = null,
  ready = false,
  backupUnsaved = false,
  savedBackupSignature = null,
  backupHandle = null,
  backupTargetExists = false;
var TABS = [
  ["inicio", "Inicio"],
  ["plan", "Ciberdefensa"],
  ["cursos", "Cursos"],
  ["cal", "Calendario"],
  ["drive", "Google Drive"],
  ["ajustes", "Importar"],
];
var $ = function (i) {
  return document.getElementById(i);
};
function uid() {
  return Math.random().toString(36).slice(2, 9);
}
/* Formatea información académica y conserva texto seguro en el HTML. */
function info(s) {
  return (
    (s.h
      ? '<p class="mu">' +
        esc(s.h) +
        " hs · Correlativas: " +
        esc(s.corr || "ninguna") +
        "</p>"
      : "") +
    (s.obj
      ? "<h3>Programa</h3><p><b>Objetivo:</b> " +
        esc(s.obj) +
        "</p><p><b>Contenidos mínimos:</b> " +
        esc(s.cont) +
        "</p>"
      : "")
  );
}
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c];
  });
}
function status(t) {
  $("st").textContent = t;
}
/* Guarda el núcleo por separado de las páginas editables del cuaderno. */
function allPages() {
  var L = [];
  S.subs.concat(S.courses || []).forEach(function (s) {
    (s.cuaderno || []).forEach(function (p) {
      L.push({ s: s, p: p });
    });
  });
  return L;
}
function core() {
  return {
    subs: S.subs.map(function (s) {
      var c = Object.assign({}, s);
      delete c.cuaderno;
      return c;
    }),
    courses: (S.courses || []).map(function (s) {
      var c = Object.assign({}, s);
      delete c.cuaderno;
      return c;
    }),
    events: S.events,
    updated: S.updated,
  };
}
function resetS(n) {
  allPages().forEach(function (x) {
    gone[x.p.id] = 1;
    delete dirty[x.p.id];
  });
  S = n;
  allPages().forEach(function (x) {
    dirty[x.p.id] = ++vv;
    delete gone[x.p.id];
  });
}
function updateSaveUI() {
  var bar = $("savebar");
  if (!bar) return;
  bar.hidden = !backupUnsaved;
  bar.innerHTML = backupUnsaved
    ? '<span>Hay cambios que todavía no están guardados en el archivo JSON.</span><button class="btn" onclick="saveBackup()">Guardar</button>'
    : "";
}
function backupSignature() {
  var value = JSON.stringify({
    subs: S.subs,
    courses: S.courses || [],
    events: S.events || [],
  });
  var first = 2166136261,
    second = 0x9e3779b9;
  for (var i = 0; i < value.length; i++) {
    var code = value.charCodeAt(i);
    first = Math.imul(first ^ code, 16777619);
    second = Math.imul(second ^ code, 2246822519);
  }
  return (first >>> 0).toString(16) + (second >>> 0).toString(16);
}
function initializeBackupBaseline() {
  if (savedBackupSignature !== null) return;
  try {
    savedBackupSignature = localStorage.getItem(BACKUP_KEY);
  } catch (e) {
    savedBackupSignature = null;
  }
  if (!savedBackupSignature) savedBackupSignature = backupSignature();
  backupUnsaved = backupSignature() !== savedBackupSignature;
  updateSaveUI();
}
function markBackupSaved() {
  savedBackupSignature = backupSignature();
  backupUnsaved = false;
  updateSaveUI();
  try {
    localStorage.setItem(BACKUP_KEY, savedBackupSignature);
    return true;
  } catch (e) {
    return false;
  }
}
function confirmUnsavedNavigation() {
  return (
    !backupUnsaved ||
    window.confirm(
      "Hay cambios sin guardar en el archivo JSON. Si salís ahora, seguirán guardados en este navegador, pero no en tu copia JSON. ¿Querés continuar?",
    )
  );
}
/* Sincroniza cambios pendientes sin perder ediciones locales más recientes. */
function save() {
  clearTimeout(tm);
  S.updated = new Date().toISOString();
  if (savedBackupSignature === null) initializeBackupBaseline();
  backupUnsaved = backupSignature() !== savedBackupSignature;
  updateSaveUI();
  var localSaveFailed = false;
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {
    localSaveFailed = true;
    status("No se pudo guardar en este navegador.");
  }
  /* Si Drive está conectado, programa la subida (js/drive.js). */
  if (typeof driveSchedule === "function") driveSchedule();
  if (!ref || !pagesCol) return !localSaveFailed;
  status(
    localSaveFailed
      ? "Guardando en la nube; no se pudo guardar en este navegador…"
      : "guardando…",
  );
  tm = setTimeout(function () {
    var ps = [ref.set({ json: JSON.stringify(core()) })],
      ok = [];
    allPages().forEach(function (x) {
      var p = x.p,
        v = dirty[p.id];
      if (v) {
        ps.push(
          pagesCol
            .doc("pg_" + p.id)
            .set({
              sid: x.s.id,
              title: p.title || "",
              date: p.date || "",
              html: p.html || "",
              text: p.text || "",
              mod: p.mod || "",
            }),
        );
        ok.push([p.id, v]);
      }
    });
    var gg = Object.keys(gone);
    gg.forEach(function (id) {
      ps.push(pagesCol.doc("pg_" + id).delete());
    });
    Promise.all(ps)
      .then(function () {
        ok.forEach(function (a) {
          if (dirty[a[0]] === a[1]) delete dirty[a[0]];
        });
        gg.forEach(function (id) {
          delete gone[id];
        });
        status(
          localSaveFailed
            ? "☁️ sincronizado (solo en la nube)"
            : "☁️ sincronizado",
        );
      })
      .catch(function () {
        status(
          localSaveFailed
            ? "Falló el guardado local y la sincronización."
            : "sin conexión",
        );
      });
  }, 400);
  return !localSaveFailed;
}
/* Recupera hojas remotas y combina versiones según su fecha de modificación. */
function loadPages() {
  return pagesCol
    .get()
    .then(function (q) {
      var have = {};
      q.docs.forEach(function (d) {
        if (d.id.indexOf("pg_") != 0) return;
        var id = d.id.slice(3),
          v = d.data() || {},
          s = S.subs.concat(S.courses).filter(function (x) {
            return x.id == v.sid;
          })[0];
        if (!s) return;
        s.cuaderno = s.cuaderno || [];
        have[id] = 1;
        var ex = s.cuaderno.filter(function (p) {
          return p.id == id;
        })[0];
        if (!ex)
          s.cuaderno.push({
            id: id,
            title: v.title,
            date: v.date,
            html: v.html,
            text: v.text,
            mod: v.mod,
          });
        else if ((v.mod || "") > (ex.mod || "")) {
          ex.title = v.title;
          ex.date = v.date;
          ex.html = v.html;
          ex.text = v.text;
          ex.mod = v.mod;
        }
      });
      allPages().forEach(function (x) {
        if (!have[x.p.id]) dirty[x.p.id] = ++vv;
      });
      if (Object.keys(dirty).length) save();
      render();
    })
    .catch(function () {});
}
function load(j) {
  try {
    var d = JSON.parse(j);
    S = {
      subs: d.subs || [],
      courses: d.courses || [],
      events: d.events || [],
      updated: d.updated || "",
    };
  } catch (e) {}
  if (savedBackupSignature !== null) {
    backupUnsaved = backupSignature() !== savedBackupSignature;
    updateSaveUI();
  }
  ready = true;
  render();
}
