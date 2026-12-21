/* Formularios de materias/cursos y vistas del plan y calendario académico. */
function secInfo(s) {
  return (s.k == "curso" ? secCurso(s) : "") + secInfo0(s);
}
function secCurso(s) {
  var i = s.id,
    v = function (k) {
      return esc(s[k]);
    };
  return `<h3>Datos del curso</h3><div class="row"><input placeholder="Nombre del curso" style="flex:1;min-width:170px" value="${v("name")}" onchange="up('${i}','name',this.value)"><input placeholder="Plataforma o institución (Udemy, Coursera…)" style="flex:1;min-width:170px" value="${v("plat")}" onchange="up('${i}','plat',this.value)"></div><div class="row"><input placeholder="Link del curso (https://…)" style="flex:1;min-width:170px" value="${v("url")}" onchange="up('${i}','url',this.value)"><button class="btn g" onclick="openUrl('${i}')">Abrir ↗</button></div><div class="row"><input type="number" min="0" placeholder="Horas" style="width:100px" value="${v("hs")}" onchange="up('${i}','hs',this.value)"><label class="mu">Inicio <input type="date" value="${v("ini")}" onchange="up('${i}','ini',this.value)"></label><label class="mu">Fin <input type="date" value="${v("fin")}" onchange="up('${i}','fin',this.value)"></label></div><label class="row"><input type="checkbox" ${s.cert ? "checked" : ""} onchange="up('${i}','cert',this.checked)"> Certificado obtenido</label><h3>Notas y datos extra</h3>`;
}
function secTem(s) {
  return `<textarea placeholder="Temario, módulos o lecciones del curso…" onchange="up('${s.id}','cont',this.value)">${esc(s.cont)}</textarea>`;
}
function openUrl(i) {
  var u = (gs(i).url || "").trim();
  if (/^https?:\/\//i.test(u)) window.open(u, "_blank", "noopener");
}
function addCurso() {
  var n = $("cn").value.trim();
  if (!n) return;
  S.courses.push({
    id: "c" + uid(),
    k: "curso",
    name: n,
    plat: $("cp").value.trim(),
    estado: "cursando",
    parciales: [],
    cuaderno: [],
  });
  save();
  render();
}
/* Lista cursos por estado y permite iniciar la carga de uno nuevo. */
function vCursos() {
  var L = S.courses,
    h =
      '<h2>Cursos</h2><div class="row"><input id="cn" placeholder="Nombre del curso" style="flex:1;min-width:170px"><input id="cp" placeholder="Plataforma (opcional)" style="min-width:150px"><button class="btn" onclick="addCurso()">＋ Agregar curso</button></div>';
  if (!L.length)
    return (
      h +
      '<p class="mu">Todavía no cargaste cursos. Agregá el primero con el formulario de arriba.</p>'
    );
  [
    ["cursando", "En curso"],
    ["pendiente", "Por empezar"],
    ["aprobada", "Terminados"],
  ].forEach(function (x) {
    var A = L.filter(function (c) {
      return (c.estado || "pendiente") == x[0];
    });
    if (!A.length) return;
    h +=
      "<h3>" +
      x[1] +
      '</h3><div class="grid">' +
      A.map(function (c) {
        return (
          '<button class="card" onclick="openS(\'' +
          c.id +
          "')\"><b>" +
          esc(c.name) +
          "</b>" +
          (c.plat ? "<small>" + esc(c.plat) + "</small><br>" : "") +
          tagFor(c) +
          (c.cert ? ' <span class="tag">🎓 Certificado</span>' : "") +
          "</button>"
        );
      }).join("") +
      "</div>";
  });
  return h;
}
/* Agrupa las materias por año y cuatrimestre. */
function vPlan() {
  var tabs =
    '<div class="plan-tabs"><button class="btn ' +
    (planSection == "plan" ? "" : "g") +
    '" onclick="setPlanSection(\'plan\')">Plan de estudio</button><button class="btn ' +
    (planSection == "finales" ? "" : "g") +
    '" onclick="setPlanSection(\'finales\')">Notas finales</button></div>';
  if (planSection == "finales") return tabs + vFin();
  if (!S.subs.length)
    return (
      tabs +
      '<p class="mu">Todavía no cargaste el plan. Andá a <b>Importar</b> y pegá tus materias, o agregá una a mano.</p><button class="btn" onclick="navigateTab(\'ajustes\')">Ir a Importar</button>'
    );
  var ap = S.subs.filter(function (s) {
      return s.estado == "aprobada";
    }).length,
    h = tabs;
  h +=
    '<div class="stat"><div><b>' +
    ap +
    "/" +
    S.subs.length +
    "</b>aprobadas</div><div><b>" +
    S.subs.filter(function (s) {
      return s.estado == "cursando";
    }).length +
    "</b>cursando</div></div>";
  h += upcoming();
  var ys = [
    ...new Set(
      S.subs.map(function (s) {
        return s.y;
      }),
    ),
  ].sort(function (a, b) {
    return a - b;
  });
  ys.forEach(function (y) {
    h += "<h2>" + y + "º año</h2>";
    [1, 2, 0].forEach(function (c) {
      var L = S.subs.filter(function (s) {
        return s.y == y && s.c == c;
      });
      if (!L.length) return;
      h +=
        "<h3>" +
        (c == 0 ? "Anuales" : c + "º cuatrimestre") +
        '</h3><div class="grid">' +
        L.map(function (s) {
          return (
            '<button class="card" onclick="openS(\'' +
            s.id +
            "')\"><b>" +
            esc(s.name) +
            "</b>" +
            tagFor(s) +
            (s.final != null && s.final !== ""
              ? " <small>Final: " + esc(s.final) + "</small>"
              : "") +
            "</button>"
          );
        }).join("") +
        "</div>";
    });
  });
  return h;
}
function setPlanSection(section) {
  if (section == planSection || !confirmUnsavedNavigation()) return;
  planSection = section;
  render();
}
/* Resume las notas finales registradas y su promedio. */
function vFin() {
  var L = S.subs
    .filter(function (s) {
      return (
        s.final != null && s.final !== "" && !isNaN(parseFloat(s.final))
      );
    })
    .sort(function (a, b) {
      return a.y - b.y || a.c - b.c;
    });
  if (!L.length)
    return '<p class="mu">Acá van a aparecer las materias a medida que les cargues la nota del final.</p>';
  var avg = (
    L.reduce(function (a, s) {
      return a + parseFloat(s.final);
    }, 0) / L.length
  ).toFixed(2);
  return (
    '<div class="stat"><div><b>' +
    L.length +
    "</b>finales rendidos</div><div><b>" +
    avg +
    "</b>promedio</div></div><h2>Mis finales</h2>" +
    L.map(function (s) {
      return (
        '<div class="ev" style="cursor:pointer" onclick="openS(\'' +
        s.id +
        '\')"><span class="d">' +
        esc(s.final) +
        '</span><span style="flex:1">' +
        esc(s.name) +
        '<br><small class="mu">' +
        s.y +
        "º año" +
        (s.ffecha ? " · " + esc(s.ffecha) : "") +
        "</small></span></div>"
      );
    }).join("")
  );
}
function vCal() {
  var t = today(),
    L = S.events.slice().sort(function (a, b) {
      return a.date < b.date ? -1 : 1;
    });
  var h =
    '<h2>Calendario académico</h2><div class="row"><input type="date" id="ed"><input id="et" placeholder="Evento (ej: Parcial Análisis)" style="flex:1;min-width:160px"><button class="btn" onclick="addEv()">Agregar</button></div>';
  if (!L.length)
    return (
      h +
      '<p class="mu">Sin eventos. Cargá inicio de clases, parciales, fechas de inscripción, mesas de final…</p>'
    );
  return (
    h +
    L.map(function (e) {
      var d = e.date.split("-").reverse().join("/");
      return (
        '<div class="ev ' +
        (e.date < t ? "past" : "") +
        '"><span class="d">' +
        d +
        '</span><span style="flex:1">' +
        esc(e.title) +
        '</span><button class="x" onclick="delEv(\'' +
        e.id +
        "')\">×</button></div>"
      );
    }).join("")
  );
}
/* Presenta las herramientas de importación y copia de seguridad. */
function vDrive() {
  return driveSection();
}

function vAj() {
  return `<h2>Copia de seguridad</h2>
    <p class="mu">Última actualización de tus datos: <b>${fd(S.updated)}</b></p>
    <div class="row">
      <button class="btn" onclick="dl()">Descargar copia de datos</button>
      <button class="btn g" onclick="chooseRestoreBackup()">Importar datos</button>
      <input id="backup-input" type="file" accept=".json,application/json" onchange="rest(this)" hidden>
    </div>
    <p class="mu" id="bm"></p>
    <h2>Importar plan de estudios</h2>
    <p class="mu">Pegá una materia por línea con este formato: <b>año ; cuatrimestre ; materia</b> (cuatrimestre 1, 2 o 0 si es anual). Ejemplo:<br>1;1;Análisis Matemático I<br>1;2;Física I</p>
    <textarea id="imp" placeholder="1;1;Materia"></textarea>
    <div class="row"><button class="btn" onclick="imp()">Importar</button></div>
    <h2>Agregar una materia</h2>
    <div class="row">
      <input id="an" placeholder="Nombre de la materia" style="flex:1;min-width:160px">
      <input id="ay" type="number" min="1" placeholder="Año" style="width:80px">
      <select id="ac"><option value="1">1º cuat.</option><option value="2">2º cuat.</option><option value="0">Anual</option></select>
      <button class="btn" onclick="addOne()">Agregar</button>
    </div>
    <h2>Datos</h2><button class="btn g" onclick="wipe()">Borrar todos los datos</button>`;
}
