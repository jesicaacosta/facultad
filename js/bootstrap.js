/* Inicio: carga datos locales, activa la sincronización y dibuja la primera vista. */
try {
  var l = localStorage.getItem(KEY);
  if (l) load(l);
} catch (e) {
  status("No se pudo leer el guardado local de este navegador.");
}
initializeBackupBaseline();
if (typeof claude === "undefined") {
  /* Fuera de Claude: datos en este navegador (localStorage) y, si lo conectás, en Drive. */
  ready = true;
  render();
  status("modo local");
  driveBoot();
} else
(async function () {
  try {
    var u = await claude.use("user"),
      db = await claude.use("db");
    if (!u || !db) {
      status("modo local (sin sincronización)");
      ready = true;
      render();
      return;
    }
    var id = await u.id();
    ref = db.doc("data/users/" + id + "/plan");
    pagesCol = db.collection("data/users/" + id);
    var first = true;
    ref.onSnapshot(
      function (s) {
        if (s.exists && s.data().json && first) {
          load(s.data().json);
          loadPages();
        } else if (first && !s.exists && S.subs.length) {
          allPages().forEach(function (x) {
            dirty[x.p.id] = ++vv;
          });
          save();
        }
        var f0 = first;
        first = false;
        ready = true;
        status("☁️ sincronizado");
        if (f0) render();
      },
      function () {
        status("modo local");
      },
    );
  } catch (e) {
    status("modo local");
    ready = true;
    render();
  }
  setTimeout(function () {
    if (!ready) {
      ready = true;
      render();
    }
  }, 10000);
})();
window.addEventListener("beforeunload", function (event) {
  if (!backupUnsaved) return;
  event.preventDefault();
  event.returnValue = "";
});
