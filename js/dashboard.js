/* Cálculos de estado y renderizado de la navegación y la pantalla de inicio. */
function prom(s) {
  var n = (s.parciales || [])
    .map(function (p) {
      return parseFloat(p.nota);
    })
    .filter(function (x) {
      return !isNaN(x);
    });
  return n.length
    ? (
        n.reduce(function (a, b) {
          return a + b;
        }, 0) / n.length
      ).toFixed(1)
    : "-";
}
function tagFor(s) {
  var e = s.estado || "pendiente";
  var t = {
    pendiente: ["Pendiente", "p"],
    cursando: ["Cursando", "c"],
    regular: ["Regular", ""],
    aprobada: ["Aprobada ✓", ""],
  }[e];
  if (s.k == "curso")
    t =
      {
        pendiente: ["Por empezar", "p"],
        cursando: ["En curso", "c"],
        aprobada: ["Terminado ✓", ""],
      }[e] || t;
  return '<span class="tag ' + t[1] + '">' + t[0] + "</span>";
}
/* Actualiza la vista activa o la página ampliada de materia. */
function render() {
  document.body.classList.toggle("full", !!full);
  if (full) {
    $("nav").innerHTML = "";
    $("app").innerHTML = fullHTML();
    updateSaveUI();
    return;
  }
  $("nav").innerHTML = TABS.map(function (t) {
    return (
      '<button class="' +
      (t[0] == tab ? "on" : "") +
      '" onclick="navigateTab(\'' +
      t[0] +
      "')\">" +
      t[1] +
      "</button>"
    );
  }).join("");
  $("app").innerHTML = {
    inicio: vInicio,
    plan: vPlan,
    cursos: vCursos,
    cal: vCal,
    drive: vDrive,
    ajustes: vAj,
  }[tab]();
  updateSaveUI();
}
function navigateTab(nextTab) {
  if (nextTab == tab || !confirmUnsavedNavigation()) return;
  tab = nextTab;
  if (tab == "plan") planSection = "plan";
  render();
}
/* Reúne fechas de eventos, parciales y finales en una lista común. */
function evList() {
  var L = [];
  S.events.forEach(function (e) {
    L.push({
      d: e.date,
      t: e.title,
      k: "e",
      a: e.id,
      b: 0,
      done: e.done,
    });
  });
  S.subs.concat(S.courses).forEach(function (s) {
    (s.parciales || []).forEach(function (p, i) {
      if (p.fecha)
        L.push({
          d: p.fecha,
          t: (p.name || "Parcial") + " · " + s.name,
          k: "p",
          a: s.id,
          b: i,
          done: p.done || (p.nota !== "" && p.nota != null),
        });
    });
    if (s.ffecha && (s.final === "" || s.final == null))
      L.push({
        d: s.ffecha,
        t: "Final · " + s.name,
        k: "f",
        a: s.id,
        b: 0,
        done: s.fdone,
      });
  });
  return L.sort(function (a, b) {
    return a.d < b.d ? -1 : a.d > b.d ? 1 : 0;
  });
}
function tgl(k, a, b) {
  if (k == "e") {
    var e = S.events.filter(function (x) {
      return x.id == a;
    })[0];
    e.done = !e.done;
  } else if (k == "p") {
    var p = gs(a).parciales[b];
    p.done = !p.done;
  } else {
    var s = gs(a);
    s.fdone = !s.fdone;
  }
  save();
  render();
}
/* Muestra los próximos vencimientos ordenados por cercanía. */
function upcoming() {
  var t = today(),
    L = evList().filter(function (x) {
      return !x.done;
    }),
    h = "<h2>Próximos eventos</h2>";
  if (!L.length)
    return (
      h +
      '<p class="mu">Nada pendiente. Las fechas que cargues en el Calendario o en los parciales y finales de cada materia aparecen acá.</p>'
    );
  h += L.slice(0, 8)
    .map(function (x) {
      var n = Math.round((new Date(x.d) - new Date(t)) / 864e5),
        w =
          n < 0
            ? "vencido hace " + -n + " d"
            : n == 0
              ? "hoy"
              : n == 1
                ? "mañana"
                : "en " + n + " días";
      return `<label class="ev ${n < 0 ? "late" : ""}"><input type="checkbox" onchange="tgl('${x.k}','${x.a}',${x.b})"><span class="d">${x.d.split("-").reverse().slice(0, 2).join("/")}</span><span style="flex:1">${esc(x.t)}<br><span class="w">${w}</span></span></label>`;
    })
    .join("");
  return (
    h +
    (L.length > 8
      ? '<p class="mu">+' + (L.length - 8) + " más en el Calendario</p>"
      : "")
  );
}
function greet() {
  var h = new Date().getHours();
  return h < 6
    ? "Buenas noches"
    : h < 13
      ? "Buen día"
      : h < 20
        ? "Buenas tardes"
        : "Buenas noches";
}
/* Construye el resumen del progreso y las próximas actividades. */
function vInicio() {
  var ap = S.subs.filter((s) => s.estado == "aprobada").length,
    cur = S.subs.concat(S.courses).filter((s) => s.estado == "cursando");
  var F = S.subs.filter(
      (s) =>
        s.final != null && s.final !== "" && !isNaN(parseFloat(s.final)),
    ),
    avg = F.length
      ? (
          F.reduce((a, s) => a + parseFloat(s.final), 0) / F.length
        ).toFixed(2)
      : "-";
  var pgs = allPages();
  pgs.sort((a, b) =>
    (b.p.mod || b.p.date || "") < (a.p.mod || a.p.date || "") ? -1 : 1,
  );
  var h = `<h2>${greet()} ♡</h2>`;
  if (!S.subs.length && !S.courses.length)
    return (
      h +
      '<p class="mu">Empezá cargando tu plan de estudios.</p><button class="btn" onclick="navigateTab(\'ajustes\')">Ir a Importar</button>'
    );
  h += `<div class="stat"><div><b>${ap}/${S.subs.length}</b>aprobadas</div><div><b>${cur.length}</b>cursando</div><div><b>${avg}</b>promedio de finales</div></div>`;
  h += upcoming();
  h += "<h2>Último cuaderno</h2>";
  h += pgs.length
    ? pgs
        .slice(0, 3)
        .map(
          (x) =>
            `<div class="ev" style="cursor:pointer" onclick="openFull('${x.s.id}','cuaderno');selPg('${x.p.id}')"><span style="flex:1"><b>${esc(x.p.title || "Hoja sin título")}</b><br><span class="w">${esc(x.s.name)} · ${esc(x.p.date)}</span>${x.p.text ? '<br><span class="mu">' + esc(x.p.text.slice(0, 90)) + (x.p.text.length > 90 ? "…" : "") + "</span>" : ""}</span></div>`,
        )
        .join("")
    : '<p class="mu">Todavía no escribiste hojas. Abrí una materia y creá la primera en su cuaderno.</p>';
  if (cur.length)
    h +=
      '<h2>Cursando ahora</h2><div class="grid">' +
      cur
        .map(
          (s) =>
            `<button class="card" onclick="openS('${s.id}')"><b>${esc(s.name)}</b>${tagFor(s)}</button>`,
        )
        .join("") +
      "</div>";
  return h;
}
