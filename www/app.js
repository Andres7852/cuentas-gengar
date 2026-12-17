(function () {
  var K = 'cuentas-v1', MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  var S = cargar(), tab = 'inicio';
  var $ = function (id) { return document.getElementById(id); };
  var cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  function cargar() {
    var d = null; try { d = JSON.parse(localStorage.getItem(K)); } catch (e) {}
    d = d && d.movs ? d : { movs: [] };
    d.fijos = d.fijos || []; d.comps = d.comps || []; d.pct = d.pct || 20; d.shiny = !!d.shiny;
    d.movs = d.movs.filter(function (m) { return m.tipo === 'gasto' || m.tipo === 'ingreso' || m.tipo === 'ahorro'; });
    return d;
  }
  function guardar() { try { localStorage.setItem(K, JSON.stringify(S)); } catch (e) {} }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function hoy() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function addM(m, n) { var d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + p2(d.getMonth() + 1); }
  function dias(f) { var a = f.split('-'), h = hoy().split('-'); return Math.round((new Date(+a[0], a[1] - 1, +a[2]) - new Date(+h[0], h[1] - 1, +h[2])) / 864e5); }
  function larga(f) { return +f.slice(8) + ' de ' + MESES[+f.slice(5, 7) - 1]; }
  function num(t) { var v = parseFloat(String(t).replace(/\./g, '').replace(',', '.')); return isNaN(v) ? 0 : v; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function calc() {
    var t = hoy(), M = t.slice(0, 7), dia = +t.slice(8), r = { ing: 0, gas: 0, caj: 0, fijosPend: 0, comp: 0, cajMes: 0 };
    S.movs.forEach(function (m) { if (m.tipo === 'ingreso') r.ing += m.monto; else if (m.tipo === 'gasto') r.gas += m.monto; else { r.caj += m.monto; if (m.fecha.slice(0, 7) === M) r.cajMes += m.monto; } });
    S.fijos.forEach(function (f) {
      for (var m = f.desde; m <= M; m = addM(m, 1)) { if (m < M || f.dia <= dia) r.gas += f.monto; else r.fijosPend += f.monto; }
    });
    S.comps.forEach(function (c) { r.comp += c.monto; });
    r.disp = r.ing - r.gas - r.caj;
    r.apart = r.fijosPend + r.comp;
    r.limpio = r.disp - r.apart;
    var s = r.limpio > 0 ? (r.limpio + r.cajMes) * S.pct / 100 - r.cajMes : 0;
    r.sug = s >= 100 ? (Math.round(s / 1000) * 1000 || Math.round(s / 100) * 100) : 0;
    r.ratio = r.disp > 0 ? r.apart / r.disp : 9;
    return r;
  }
  function etapa(r) {
    return r.ratio < .5 ? [10038, 'Mega Gengar', 'Más de la mitad de tu plata está libre.']
      : r.ratio < .75 ? [94, 'Gengar', 'Tienes margen después de apartar tus pagos.']
      : r.ratio < 1 ? [93, 'Haunter', 'Casi toda tu plata ya está apartada para pagos.']
      : [92, 'Gastly', 'No alcanza para todo lo que tienes apartado.'];
  }
  function img(n) { return 's/' + (S.shiny ? 'shiny_' : '') + n + '.gif'; }

  function inicio() {
    var r = calc(), e = etapa(r), h = '';
    h += '<div class="hero"><img src="' + img(e[0]) + '" alt="' + e[1] + '"><div><small>En tu Nequi ahora</small><div class="big ' + (r.disp < 0 ? 'neg' : '') + '">' + cop.format(r.disp) + '</div><small>' + e[2] + '</small></div></div>';
    h += '<div class="fila"><span class="suave">Fijos que faltan este mes</span><span>' + cop.format(r.fijosPend) + '</span></div>';
    h += '<div class="fila"><span class="suave">Pagos con fecha</span><span>' + cop.format(r.comp) + '</span></div>';
    h += '<div class="fila"><b>Te queda limpio</b><b class="' + (r.limpio < 0 ? 'neg' : 'pos') + '">' + cop.format(r.limpio) + '</b></div>';
    h += '<div class="cobro"><span class="suave">Cajita de RappiPay</span>';
    if (r.limpio <= 0) h += '<b>' + (r.limpio < 0 ? 'Te faltan ' + cop.format(-r.limpio) + ' para cubrir tus pagos' : 'Aún no hay plata limpia para ahorrar') + '</b>';
    else if (!r.sug) h += '<b>Ya apartaste lo sugerido este mes</b><span class="suave">Te quedan ' + cop.format(r.limpio) + ' para gastar.</span>';
    else h += '<b>Ahorra ' + cop.format(r.sug) + '</b><span class="suave">Es el ' + S.pct + ' % de lo que te queda limpio. Te quedan ' + cop.format(r.limpio - r.sug) + ' para gastar.</span><div class="btns"><button class="pri" id="cajita">Ya lo pasé a la cajita</button></div>';
    h += '<p class="suave" style="margin-top:10px">Llevas ahorrado: ' + cop.format(r.caj) + '</p></div>';
    h += '<h2>Pagos con fecha</h2>';
    if (!S.comps.length) h += '<p class="vacio">Sin pagos pendientes. Agrégalos en la pestaña Fijos y pagos.</p>';
    S.comps.slice().sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; }).forEach(function (c) {
      var d = dias(c.fecha), cuando = d < 0 ? 'Venció hace ' + (-d) + (d === -1 ? ' día' : ' días') : d === 0 ? 'Vence hoy' : 'Vence el ' + larga(c.fecha) + ' (en ' + d + (d === 1 ? ' día' : ' días') + ')';
      h += '<div class="cobro"><span class="suave">' + esc(c.nombre) + '</span><b>' + cop.format(c.monto) + '</b><span class="' + (d < 0 ? 'neg' : 'suave') + '">' + cuando + '</span><div class="btns"><button class="pri" data-pago="' + c.id + '">Ya pagué</button></div></div>';
    });
    return h;
  }
  function movs() {
    var l = S.movs.slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    if (!l.length) return '<p class="vacio">Aún no hay movimientos. Toca + para agregar un gasto, un ingreso o lo que pasas a la cajita.</p>';
    return l.map(function (m) {
      var g = m.tipo === 'gasto', a = m.tipo === 'ahorro';
      return '<div class="mov"><div><p>' + esc(m.desc || (g ? 'Gasto' : a ? 'Cajita' : 'Ingreso')) + '</p><small class="suave">' + m.fecha + (a ? ' · cajita' : '') + '</small></div><b class="' + (g ? 'neg' : a ? '' : 'pos') + '">' + (g ? '−' : a ? '→ ' : '+') + cop.format(m.monto) + '</b><button class="x" data-del="' + m.id + '" aria-label="Borrar">×</button></div>';
    }).join('');
  }
  function fijos() {
    var h = '<h2>Gastos fijos mensuales</h2>';
    if (!S.fijos.length) h += '<p class="vacio">Agrega Spotify, YouTube Premium y lo demás que pagas cada mes.</p>';
    S.fijos.forEach(function (f) { h += '<div class="mov"><div><p>' + esc(f.nombre) + '</p><small class="suave">Se cobra el día ' + f.dia + '</small></div><b class="neg">−' + cop.format(f.monto) + '</b><button class="x" data-delf="' + f.id + '" aria-label="Borrar">×</button></div>'; });
    h += '<div class="grid"><input id="fn" placeholder="Nombre"><input id="fm" inputmode="numeric" placeholder="Monto"><input id="fd" inputmode="numeric" placeholder="Día"></div><button class="pri" id="addf">Agregar fijo</button>';
    h += '<h2>Pagos con fecha (una sola vez)</h2><div class="grid" style="grid-template-columns:1.6fr 1fr"><input id="cn" placeholder="Curso de inglés"><input id="cm" inputmode="numeric" placeholder="Monto"></div><label>Fecha límite<input id="cf" type="date"></label><div class="btns"><button class="pri" id="addc">Agregar pago</button></div>';
    h += '<h2>Ajustes</h2><label>Porcentaje de lo limpio que sugiero ahorrar<input id="pct" inputmode="numeric" value="' + S.pct + '"></label>';
    h += '<label class="chk"><input type="checkbox" id="shiny"' + (S.shiny ? ' checked' : '') + '> Versión shiny</label>';
    h += '<div class="btns"><button class="sec" id="copiar">Copiar copia de seguridad</button><button class="sec" id="restaurar">Restaurar copia</button></div>';
    return h;
  }
  function pintar() {
    document.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === tab); });
    $('vista').innerHTML = tab === 'inicio' ? inicio() : tab === 'movs' ? movs() : fijos();
  }

  document.querySelector('.tabs').addEventListener('click', function (e) { if (e.target.dataset.t) { tab = e.target.dataset.t; pintar(); window.scrollTo(0, 0); } });
  $('vista').addEventListener('click', function (e) {
    var d = e.target.dataset, i = e.target.id;
    if (d.pago) {
      var c = S.comps.filter(function (x) { return x.id === d.pago; })[0];
      if (c) { S.movs.push({ id: id(), tipo: 'gasto', fecha: hoy(), monto: c.monto, desc: c.nombre }); S.comps = S.comps.filter(function (x) { return x !== c; }); guardar(); pintar(); }
    }
    else if (d.del) { if (confirm('¿Borrar este movimiento?')) { S.movs = S.movs.filter(function (m) { return m.id !== d.del; }); guardar(); pintar(); } }
    else if (d.delf) { if (confirm('¿Borrar este gasto fijo?')) { S.fijos = S.fijos.filter(function (f) { return f.id !== d.delf; }); guardar(); pintar(); } }
    else if (i === 'cajita') { var r = calc(); if (r.sug > 0) { S.movs.push({ id: id(), tipo: 'ahorro', fecha: hoy(), monto: r.sug, desc: 'Cajita RappiPay' }); guardar(); pintar(); } }
    else if (i === 'addf') {
      var n = $('fn').value.trim(), m = num($('fm').value), dd = Math.min(31, Math.max(1, Math.round(num($('fd').value)) || 1));
      if (n && m > 0) { S.fijos.push({ id: id(), nombre: n, monto: m, dia: dd, desde: hoy().slice(0, 7) }); guardar(); pintar(); }
    }
    else if (i === 'addc') {
      var cn = $('cn').value.trim(), cm = num($('cm').value), cf = $('cf').value;
      if (cn && cm > 0 && cf) { S.comps.push({ id: id(), nombre: cn, monto: cm, fecha: cf }); guardar(); pintar(); }
    }
    else if (i === 'copiar') { var j = JSON.stringify(S); (navigator.clipboard ? navigator.clipboard.writeText(j) : Promise.reject()).then(function () { alert('Copia lista. Pégala en una nota o en un chat contigo mismo.'); }, function () { prompt('Copia este texto:', j); }); }
    else if (i === 'restaurar') { var t = prompt('Pega aquí tu copia de seguridad:'); if (t) { try { var o = JSON.parse(t); if (!o.movs || !o.fijos) throw 0; localStorage.setItem(K, t); S = cargar(); pintar(); } catch (x) { alert('Ese texto no es una copia válida.'); } } }
  });
  $('vista').addEventListener('change', function (e) {
    if (e.target.id === 'pct') { S.pct = Math.min(100, Math.max(1, Math.round(num(e.target.value)) || 20)); guardar(); }
    if (e.target.id === 'shiny') { S.shiny = e.target.checked; guardar(); }
  });

  var hoja = $('hoja'), form = $('form');
  function ajustar() { var t = form.tipo.value; $('desc').placeholder = t === 'gasto' ? 'Salchipapa' : t === 'ahorro' ? 'Cajita RappiPay' : 'Llegó plata a la Nequi'; }
  $('mas').onclick = function () { form.reset(); $('fecha').value = hoy(); ajustar(); hoja.hidden = false; };
  $('cancelar').onclick = function () { hoja.hidden = true; };
  $('tipo').addEventListener('change', ajustar);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var m = num($('monto').value);
    if (m <= 0) return;
    S.movs.push({ id: id(), tipo: form.tipo.value, fecha: $('fecha').value, monto: m, desc: $('desc').value.trim() });
    guardar(); hoja.hidden = true; pintar();
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && hoja.hidden && tab === 'inicio') pintar(); });
  pintar();
})();
