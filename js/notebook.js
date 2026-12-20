/* Vista de materias ampliada y herramientas del cuaderno enriquecido. */
var full = null,
  sec = "info",
  pg = null;
function yl(s) {
  if (s.k == "curso")
    return "Curso" + (s.plat ? " · " + esc(s.plat) : "");
  return s.y + "º año · " + (s.c == 0 ? "Anual" : s.c + "º cuatrimestre");
}
function secInfo0(s) {
  return `<div class="row"><input placeholder="Profesor/a" value="${esc(s.prof)}" onchange="up('${s.id}','prof',this.value)"><input placeholder="Horario / aula" value="${esc(s.hor)}" onchange="up('${s.id}','hor',this.value)"></div><textarea placeholder="Notas generales, links, avisos…" onchange="up('${s.id}','desc',this.value)">${esc(s.desc)}</textarea>`;
}
function secEst(s) {
  var i = s.id;
  s.parciales = s.parciales || [];
  return `<h3>Estado</h3><select onchange="up('${i}','estado',this.value)">${(s.k ==
  "curso"
    ? [
        ["pendiente", "Por empezar"],
        ["cursando", "En curso"],
        ["aprobada", "Terminado"],
      ]
    : [
        ["pendiente", "pendiente"],
        ["cursando", "cursando"],
        ["regular", "regular"],
        ["aprobada", "aprobada"],
      ]
  )
    .map(
      (e) =>
        `<option value="${e[0]}" ${s.estado == e[0] ? "selected" : ""}>${e[1]}</option>`,
    )
    .join(
      "",
    )}</select><h3>Parciales (promedio: ${prom(s)})</h3>${s.parciales.map((p, k) => `<div class="row"><input value="${esc(p.name)}" style="flex:1" onchange="upP('${i}',${k},'name',this.value)"><input type="number" step="0.5" placeholder="Nota" style="width:80px" value="${esc(p.nota)}" onchange="upP('${i}',${k},'nota',this.value)"><input type="date" value="${esc(p.fecha)}" onchange="upP('${i}',${k},'fecha',this.value)"><button class="x" onclick="delP('${i}',${k})">×</button></div>`).join("")}<button class="btn g" onclick="addP('${i}')">+ Parcial / recuperatorio</button><h3>Final</h3><div class="row"><input type="number" step="0.5" placeholder="Nota final" style="width:110px" value="${esc(s.final)}" onchange="up('${i}','final',this.value)"><input type="date" value="${esc(s.ffecha)}" onchange="up('${i}','ffecha',this.value)"></div><div style="margin-top:22px"><button class="btn g" onclick="delS('${i}')">Eliminar ${s.k == "curso" ? "curso" : "materia"}</button></div>`;
}
/* Abre los detalles de una materia o curso en el diálogo compartido. */
function openS(i) {
  var s = gs(i);
  if (!s) return;
  s.cuaderno = s.cuaderno || [];
  $("sh").innerHTML =
    `<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">${esc(s.name)}</h2><span style="white-space:nowrap"><button class="x" title="Abrir como página" onclick="openFull('${i}')">⤢</button><button class="x" onclick="closeM()">✕</button></span></div><small class="mu">${yl(s)}</small>${info(s)}<h3>Info</h3>${secInfo(s)}${secEst(s)}<div class="row" style="margin-top:18px"><button class="btn g" onclick="openFull('${i}','cuaderno')">📓 Cuaderno (${s.cuaderno.length})</button><button class="btn g" onclick="openFull('${i}')">⤢ Abrir página</button><button class="btn" onclick="closeM()">Listo</button></div>`;
  $("m").classList.add("on");
}
function closeM() {
  if (!confirmUnsavedNavigation()) return;
  $("m").classList.remove("on");
  render();
}
$("m").addEventListener("click", function (e) {
  if (e.target.id == "m") closeM();
});
function openFull(i, sc) {
  if (!confirmUnsavedNavigation()) return;
  full = i;
  sec = sc || "info";
  pg = null;
  $("m").classList.remove("on");
  render();
  window.scrollTo(0, 0);
}
function closeFull() {
  if (!confirmUnsavedNavigation()) return;
  full = null;
  pg = null;
  render();
}
function setSec(k) {
  if (k == sec || !confirmUnsavedNavigation()) return;
  sec = k;
  pg = null;
  render();
}
function selPg(i) {
  if (i == pg || !confirmUnsavedNavigation()) return;
  sec = "cuaderno";
  pg = i;
  render();
}
function cp() {
  var s = gs(full);
  return s && (s.cuaderno || []).filter((x) => x.id == pg)[0];
}
function newPg() {
  var s = gs(full);
  s.cuaderno = s.cuaderno || [];
  var p = {
    id: uid(),
    title: "Clase nro " + (s.cuaderno.length + 1),
    date: today(),
    text: "",
    mod: new Date().toISOString(),
  };
  s.cuaderno.push(p);
  dirty[p.id] = ++vv;
  sec = "cuaderno";
  pg = p.id;
  save();
  render();
  var t = document.querySelector(".paper");
  if (t) t.focus();
}
function npUp(k, v) {
  var p = cp();
  if (!p) return;
  p[k] = v;
  p.mod = new Date().toISOString();
  dirty[p.id] = ++vv;
  if (k == "title") {
    var e = $("pgt-" + p.id);
    if (e) e.textContent = v || "Hoja sin título";
  }
  save();
  if (k == "date") render();
}
function delPg() {
  ask(
    "¿Eliminar esta hoja?",
    function () {
      var s = gs(full);
      gone[pg] = 1;
      delete dirty[pg];
      s.cuaderno = s.cuaderno.filter((x) => x.id != pg);
      pg = null;
      save();
      render();
    },
    "Eliminar",
  );
}
/* Elementos permitidos al guardar HTML para evitar formato no compatible. */
var OK = {
    B: 1,
    STRONG: 1,
    I: 1,
    EM: 1,
    U: 1,
    H1: 1,
    H2: 1,
    H3: 1,
    DIV: 1,
    P: 1,
    UL: 1,
    OL: 1,
    LI: 1,
    MARK: 1,
    TABLE: 1,
    TBODY: 1,
    THEAD: 1,
    TR: 1,
    TD: 1,
    TH: 1,
  },
  SL = { open: false, i: 0, q: null, items: [] },
  rng = null;
function nf(s) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
/* Limpia el contenido pegado y solo conserva etiquetas y enlaces seguros. */
function clean(n) {
  var out = "";
  n.childNodes.forEach(function (c) {
    if (c.nodeType == 3) {
      out += esc(c.nodeValue);
      return;
    }
    if (c.nodeType != 1) return;
    var t = c.tagName;
    if (t == "STYLE" || t == "SCRIPT") return;
    if (t == "IMG") {
      var s = c.getAttribute("src") || "";
      if (/^\/_blob\/[0-9a-f]{32}$/.test(s))
        out += '<img src="' + s + '">';
      return;
    }
    if (t == "BR" || t == "HR") {
      out += "<" + t.toLowerCase() + ">";
      return;
    }
    var inner = clean(c);
    if (t == "A") {
      var hr = c.getAttribute("href") || "";
      out += /^https?:\/\//i.test(hr)
        ? '<a href="' +
          esc(hr) +
          '" target="_blank" rel="noopener">' +
          inner +
          "</a>"
        : inner;
      return;
    }
    if (t == "SPAN") {
      out += /background/i.test(c.getAttribute("style") || "")
        ? "<mark>" + inner + "</mark>"
        : inner;
      return;
    }
    if (OK[t]) {
      var l = t.toLowerCase();
      out += "<" + l + ">" + inner + "</" + l + ">";
      return;
    }
    out += inner;
  });
  return out;
}
function pageHtml(p) {
  if (typeof p.html == "string" && p.html)
    return clean(
      new DOMParser().parseFromString(
        "<body>" + p.html + "</body>",
        "text/html",
      ).body,
    );
  return esc(p.text || "").replace(/\n/g, "<br>");
}
/* Acciones disponibles en el menú contextual del editor (atajo /). */
var CMDS = [
  ["Título 1", "H1", "Título grande", "grande heading", "h1"],
  ["Título 2", "H2", "Título mediano", "", "h2"],
  ["Título 3", "H3", "Título chico", "", "h3"],
  ["Texto normal", "¶", "Párrafo común", "parrafo", "p"],
  ["Negrita", "B", "Texto en negrita", "bold", "bold"],
  ["Cursiva", "I", "Texto en cursiva", "italic", "italic"],
  ["Subrayado", "U", "Subrayar texto", "underline", "underline"],
  ["Resaltado", "▮", "Resaltar texto", "marcador highlight", "hl"],
  ["Lista con viñetas", "•", "Lista simple", "bullets", "ul"],
  ["Lista numerada", "1.", "Lista ordenada", "", "ol"],
  ["Separador", "—", "Línea divisoria", "linea", "hr"],
  ["Imagen", "🖼", "Subir una imagen", "foto picture", "img"],
  ["Enlace", "🔗", "Insertar un link", "link url", "link"],
  ["Fecha de hoy", "📅", "Escribe la fecha", "date", "date"],
  ["Quitar formato", "✕", "Limpiar estilos", "clear", "clear"],
];
function tbar() {
  return [
    ["bold", "<b>B</b>", "Negrita"],
    ["italic", "<i>I</i>", "Cursiva"],
    ["underline", "<u>U</u>", "Subrayado"],
    [
      "hl",
      '<span style="background:#f472b6;color:#1a0b2e;padding:0 5px;border-radius:3px">A</span>',
      "Resaltar",
    ],
    ["h1", "H1", "Título 1"],
    ["h2", "H2", "Título 2"],
    ["h3", "H3", "Título 3"],
    ["ul", "•", "Lista"],
    ["ol", "1.", "Lista numerada"],
    ["img", "🖼", "Imagen"],
    ["link", "🔗", "Enlace"],
  ]
    .map(function (b) {
      return `<button title="${b[2]}" onmousedown="event.preventDefault()" onclick="run('${b[0]}')">${b[1]}</button>`;
    })
    .join("");
}
function emsg(t) {
  var e = $("edm");
  if (e) e.textContent = t;
}
function saveSel() {
  var s = getSelection();
  if (s.rangeCount && $("ed").contains(s.anchorNode))
    rng = s.getRangeAt(0).cloneRange();
}
function restoreSel() {
  $("ed").focus();
  if (rng) {
    var s = getSelection();
    s.removeAllRanges();
    s.addRange(rng);
  }
}
function askText(m, ok) {
  var d = document.createElement("div");
  d.id = "cf";
  d.innerHTML =
    '<div class="sheet cfb"><p>' +
    m +
    '</p><input id="atx" style="width:100%"><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn g" id="cfn">Cancelar</button><button class="btn" id="cfy">Aceptar</button></div></div>';
  document.body.appendChild(d);
  var i = $("atx");
  i.focus();
  var go = function () {
    var v = i.value.trim();
    d.remove();
    if (v) ok(v);
  };
  $("cfn").onclick = function () {
    d.remove();
  };
  $("cfy").onclick = go;
  i.onkeydown = function (e) {
    if (e.key == "Enter") go();
    if (e.key == "Escape") d.remove();
  };
}
/* Ejecuta una acción de formato o inserción en la selección del editor. */
function run(c) {
  var ed = $("ed");
  if (!ed) return;
  ed.focus();
  var x = function (a, v) {
    document.execCommand(a, false, v);
  };
  if (c == "h1" || c == "h2" || c == "h3")
    x("formatBlock", "<" + c + ">");
  else if (c == "p") x("formatBlock", "<div>");
  else if (c == "bold" || c == "italic" || c == "underline") x(c);
  else if (c == "hl") {
    x("styleWithCSS", true);
    if (!document.execCommand("hiliteColor", false, "#f472b655"))
      x("backColor", "#f472b655");
    x("styleWithCSS", false);
  } else if (c == "ul") x("insertUnorderedList");
  else if (c == "ol") x("insertOrderedList");
  else if (c == "hr") x("insertHorizontalRule");
  else if (c == "clear") {
    x("removeFormat");
    x("formatBlock", "<div>");
  } else if (c == "date")
    x(
      "insertText",
      new Date().toLocaleDateString("es-AR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    );
  else if (c == "img") {
    saveSel();
    $("imgf").click();
    return;
  } else if (c == "link") {
    saveSel();
    askText("Pegá el enlace (https://…)", function (u) {
      if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      restoreSel();
      var s = getSelection();
      if (s.isCollapsed)
        x(
          "insertHTML",
          '<a href="' +
            esc(u) +
            '" target="_blank" rel="noopener">' +
            esc(u) +
            "</a>",
        );
      else x("createLink", u);
      edIn();
    });
    return;
  }
  edIn();
}
function edIn() {
  var ed = $("ed"),
    p = cp();
  if (!ed || !p) return;
  p.html = clean(ed);
  p.text = ed.innerText.replace(/\s+/g, " ").trim();
  p.mod = new Date().toISOString();
  dirty[p.id] = ++vv;
  ed.classList.toggle(
    "empty",
    !ed.textContent.trim() && !ed.querySelector("img,hr"),
  );
  save();
  slashUpdate();
}
function slashCtx() {
  var s = getSelection();
  if (!s.rangeCount || !s.isCollapsed) return null;
  var n = s.anchorNode;
  if (!n || n.nodeType != 3) return null;
  var m = n.nodeValue
    .slice(0, s.anchorOffset)
    .match(/(^|\s)\/([^\s\/]*)$/);
  return m
    ? { n: n, off: s.anchorOffset, len: m[2].length + 1, q: m[2] }
    : null;
}
function slashUpdate() {
  var m = $("sl");
  if (!m) return;
  var c = slashCtx();
  if (!c) {
    m.hidden = true;
    SL.open = false;
    SL.q = null;
    return;
  }
  var q = nf(c.q);
  if (SL.q !== q) {
    SL.q = q;
    SL.i = 0;
  }
  SL.items = CMDS.filter(function (x) {
    return nf(x[0] + " " + x[3]).indexOf(q) >= 0;
  });
  if (!SL.items.length) {
    m.hidden = true;
    SL.open = false;
    return;
  }
  SL.open = true;
  SL.i = Math.min(SL.i, SL.items.length - 1);
  m.innerHTML = SL.items
    .map(function (x, k) {
      return `<button class="${k == SL.i ? "on" : ""}" onmousedown="event.preventDefault();slPick(${k})"><b>${x[1]}</b><span>${esc(x[0])}</span><small>${esc(x[2])}</small></button>`;
    })
    .join("");
  m.hidden = false;
  var b = getSelection().getRangeAt(0).getBoundingClientRect(),
    er = $("ed").getBoundingClientRect(),
    y = (b.bottom || er.top + 40) + 6,
    x0 = b.left || er.left + 14;
  m.style.left = Math.max(8, Math.min(x0, innerWidth - 270)) + "px";
  m.style.top = Math.max(8, Math.min(y, innerHeight - 290)) + "px";
}
function slPick(k) {
  var c = slashCtx(),
    x = SL.items[k];
  if (!c || !x) return;
  var r = document.createRange();
  r.setStart(c.n, c.off - c.len);
  r.setEnd(c.n, c.off);
  r.deleteContents();
  var s = getSelection();
  s.removeAllRanges();
  s.addRange(r);
  $("sl").hidden = true;
  SL.open = false;
  run(x[4]);
}
function edKey(e) {
  if (!SL.open) return;
  var n = SL.items.length;
  if (e.key == "ArrowDown") {
    e.preventDefault();
    SL.i = (SL.i + 1) % n;
    slashUpdate();
  } else if (e.key == "ArrowUp") {
    e.preventDefault();
    SL.i = (SL.i - 1 + n) % n;
    slashUpdate();
  } else if (e.key == "Enter" || e.key == "Tab") {
    e.preventDefault();
    slPick(SL.i);
  } else if (e.key == "Escape") {
    e.preventDefault();
    $("sl").hidden = true;
    SL.open = false;
  }
}
function edClick(e) {
  $("sl").hidden = true;
  SL.open = false;
  var a = e.target.closest && e.target.closest("a");
  if (a && /^https?:/i.test(a.href)) {
    e.preventDefault();
    window.open(a.href, "_blank", "noopener");
  }
}
/* Convierte imágenes pegadas en cargas y el resto del contenido en texto. */
function edPaste(e) {
  var cd = e.clipboardData;
  if (!cd) return;
  e.preventDefault();
  var f = [].slice.call(cd.files || []).filter(function (x) {
    return /^image\//.test(x.type);
  })[0];
  if (f) {
    saveSel();
    upImg(f);
    return;
  }
  var t = cd.getData("text/plain"),
    u = t.trim();
  if (/^https?:\/\/\S+$/i.test(u)) {
    document.execCommand(
      "insertHTML",
      false,
      '<a href="' +
        esc(u) +
        '" target="_blank" rel="noopener">' +
        esc(u) +
        "</a>",
    );
    if (/\.(jpe?g|png|gif|webp|avif|svg)(\?|$)/i.test(u))
      emsg(
        "Ese enlace es una imagen externa y no se puede mostrar acá. Tocá 🖼 para subirla desde tu dispositivo.",
      );
  } else document.execCommand("insertText", false, t);
  edIn();
}
function imgPick(i) {
  var f = i.files[0];
  i.value = "";
  if (f) upImg(f);
}
/* Reduce imágenes grandes antes de subirlas; mantiene GIF y SVG intactos. */
function shrink(f) {
  return new Promise(function (ok) {
    if (
      f.type == "image/gif" ||
      f.type == "image/svg+xml" ||
      f.size < 300000
    )
      return ok(f);
    var im = new Image(),
      u = URL.createObjectURL(f);
    im.onload = function () {
      var k = Math.min(1, 1600 / Math.max(im.width, im.height)),
        c = document.createElement("canvas"),
        g;
      c.width = Math.round(im.width * k);
      c.height = Math.round(im.height * k);
      g = c.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob(
        function (b) {
          ok(b || f);
        },
        "image/jpeg",
        0.85,
      );
    };
    im.onerror = function () {
      ok(f);
    };
    im.src = u;
  });
}
/* Sube la imagen y la inserta como etiqueta IMG en la nota. */
async function upImg(f) {
  var as = typeof claude === "undefined" ? null : await claude.use("assets");
  if (!as) {
    emsg("Subir imágenes no está disponible en esta vista.");
    return;
  }
  emsg("Subiendo imagen…");
  try {
    var r = await as.upload(await shrink(f));
    restoreSel();
    document.execCommand(
      "insertHTML",
      false,
      '<img src="/_blob/' + r.id + '"><br>',
    );
    emsg("");
    edIn();
  } catch (e) {
    emsg(
      "No se pudo subir la imagen" +
        (e && e.code == "too_large" ? " (pesa demasiado)." : "."),
    );
  }
}
try {
  document.execCommand("defaultParagraphSeparator", false, "div");
} catch (e) {}
/* Genera el diseño de navegación y contenido para la vista ampliada. */
function fullHTML() {
  var s = gs(full);
  if (!s) {
    full = null;
    return vPlan();
  }
  s.cuaderno = s.cuaderno || [];
  var sb = (k, l) =>
    `<button class="sb ${sec == k ? "on" : ""}" onclick="setSec('${k}')">${l}</button>`;
  var pgs =
    s.cuaderno
      .map(
        (p) =>
          `<button class="sb ${sec == "cuaderno" && pg == p.id ? "on" : ""}" onclick="selPg('${p.id}')"><span id="pgt-${p.id}">${esc(p.title || "Hoja sin título")}</span><small>${esc(p.date)}</small></button>`,
      )
      .join("") ||
    '<small class="mu" style="padding:6px 10px;display:block">Todavía no hay hojas</small>';
  var side = `<aside class="side"><button class="sb back" onclick="closeFull()">← Volver</button><div class="sname">${esc(s.name)}</div><small class="mu" style="padding:0 8px">${yl(s)}</small><div class="sep"></div>${sb("info", "Información")}${sb("prog", s.k == "curso" ? "Temario" : "Programa")}${sb("estado", "Estado, parciales y final")}<div class="sep"></div><div class="row" style="justify-content:space-between;margin:4px 8px"><b>📓 Cuaderno</b><button class="x" title="Nueva hoja" onclick="newPg()">＋</button></div><div class="pglist">${pgs}</div></aside>`;
  var c;
  if (sec == "info") c = "<h2>Información</h2>" + secInfo(s);
  else if (sec == "prog")
    c =
      s.k == "curso"
        ? "<h2>Temario</h2>" + secTem(s)
        : "<h2>Programa</h2>" +
          (info(s) ||
            '<p class="mu">Esta materia no tiene programa cargado.</p>');
  else if (sec == "estado")
    c = "<h2>Estado, parciales y final</h2>" + secEst(s);
  else {
    var p = s.cuaderno.filter((x) => x.id == pg)[0];
    c = p
      ? `<div class="row" style="margin-top:14px"><input class="pgtitle" placeholder="Título (ej: Clase nro 1)" value="${esc(p.title)}" oninput="npUp('title',this.value)"><input type="date" value="${esc(p.date)}" onchange="npUp('date',this.value)"><button class="x" title="Eliminar hoja" onclick="delPg()">🗑</button></div><div class="tb">${tbar()}</div><div class="paper ${
          pageHtml(p)
            .replace(/<[^>]*>/g, "")
            .trim()
            ? ""
            : "empty"
        }" id="ed" contenteditable="true" data-ph="Escribí tus notas… o tocá / para ver las opciones" oninput="edIn()" onkeydown="edKey(event)" onpaste="edPaste(event)" onclick="edClick(event)">${pageHtml(p) || "<div><br></div>"}</div><div class="edm" id="edm"></div><input type="file" id="imgf" accept="image/*" hidden onchange="imgPick(this)"><div class="slash" id="sl" hidden></div>`
      : '<h2>Cuaderno</h2><p class="mu">Creá una hoja para empezar a tomar notas de clase.</p><button class="btn" onclick="newPg()">＋ Nueva hoja</button>';
  }
  return `<div class="fw">${side}<section class="fc">${c}</section></div>`;
}
function rr(i) {
  if (full) render();
  else openS(i);
}
function up(i, k, v) {
  var s = gs(i);
  s[k] = v;
  if (k == "final" && v !== "" && parseFloat(v) >= 4)
    s.estado = "aprobada";
  save();
  if (k == "final" || k == "estado") rr(i);
}
function upP(i, k, f, v) {
  gs(i).parciales[k][f] = v;
  save();
  if (f == "nota") rr(i);
}
function addP(i) {
  var s = gs(i);
  s.parciales.push({
    name: "Parcial " + (s.parciales.length + 1),
    nota: "",
    fecha: "",
  });
  save();
  rr(i);
}
function delP(i, k) {
  gs(i).parciales.splice(k, 1);
  save();
  rr(i);
}
function delS(i) {
  ask(
    "¿Eliminar esta materia con sus notas y cuaderno?",
    function () {
      (gs(i).cuaderno || []).forEach(function (p) {
        gone[p.id] = 1;
        delete dirty[p.id];
      });
      S.subs = S.subs.filter((s) => s.id != i);
      S.courses = S.courses.filter((s) => s.id != i);
      full = null;
      save();
      closeM();
    },
    "Eliminar",
  );
}
render();
