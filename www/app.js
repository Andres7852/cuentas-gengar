(function () {
  var K = 'cuentas-v1', MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  var TONOS = { 'default': 'Predeterminado del celular', suave: 'Suave', campana: 'Campana', fantasma: 'Fantasma' };
  var TITULOS = { inicio: 'Inicio', ahorro: 'Ahorro', pagos: 'Pagos', movs: 'Movimientos', ajustes: 'Ajustes', cons: 'Consolidado' };
  var S = cargar(), tab = 'inicio', sub = 'pend', cola = Promise.resolve();
  var verMov = hoy().slice(0, 7), busq = '', todoMes = false;
  var $ = function (id) { return document.getElementById(id); };
  var cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function hoy() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function addM(m, n) { var d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + p2(d.getMonth() + 1); }
  function nombreMes(m) { return MESES[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
  function cobroEn(m, dia) { var u = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(); return m + '-' + p2(Math.min(dia, u)); }
  function primero(dia) { var t = hoy(), M = t.slice(0, 7), c = cobroEn(M, dia); return c >= t ? c : cobroEn(addM(M, 1), dia); }
  function proximo(f) { var t = hoy(), m = t.slice(0, 7), c = cobroEn(m, f.dia); while (c < t || c < f.primero) { m = addM(m, 1); c = cobroEn(m, f.dia); } return c; }
  function dias(f) { var a = f.split('-'), h = hoy().split('-'); return Math.round((new Date(+a[0], a[1] - 1, +a[2]) - new Date(+h[0], h[1] - 1, +h[2])) / 864e5); }
  function larga(f) { return +f.slice(8) + ' de ' + MESES[+f.slice(5, 7) - 1]; }
  function num(t) { var v = parseFloat(String(t).replace(/\./g, '').replace(',', '.')); return isNaN(v) ? 0 : v; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function sincronizarFijos(d) {
    var t = hoy(), M = t.slice(0, 7), cambioF = false;
    d.fijos.forEach(function (f) {
      if (!f.primero) { f.primero = primero(f.dia); cambioF = true; }
      for (var m = f.primero.slice(0, 7); m <= M; m = addM(m, 1)) {
        var c = cobroEn(m, f.dia);
        if (c < f.primero) continue;
        if (c <= t) {
          var existe = d.movs.some(function (mv) { return mv.fijoId === f.id && mv.fecha === c; });
          if (!existe) {
            d.movs.push({ id: id(), tipo: 'gasto', fecha: c, monto: f.monto, desc: f.nombre, fijo: true, fijoId: f.id });
            cambioF = true;
          }
          var nextM = addM(m, 1);
          f.primero = cobroEn(nextM, f.dia);
          cambioF = true;
        }
      }
    });
    return cambioF;
  }

  function cargar() {
    var d = null; try { d = JSON.parse(localStorage.getItem(K)); } catch (e) {}
    d = d && d.movs ? d : { movs: [] };
    d.fijos = d.fijos || []; d.comps = d.comps || []; d.pct = d.pct || 20; d.shiny = !!d.shiny;
    d.avisos = d.avisos !== false; d.tono = TONOS[d.tono] ? d.tono : 'default';
    d.movs = d.movs.filter(function (m) { return m.tipo === 'gasto' || m.tipo === 'ingreso' || m.tipo === 'ahorro'; });
    d.comps.forEach(function (c) { if (!c.total) c.total = c.monto; c.pagado = c.pagado || 0; });
    sincronizarFijos(d);
    return d;
  }
  function guardar() { try { localStorage.setItem(K, JSON.stringify(S)); } catch (e) {} }
  function cambio() { guardar(); pintar(); programar(); }

  function calc() {
    var t = hoy(), M = t.slice(0, 7), r = { ing: 0, gas: 0, caj: 0, cajMes: 0, fijosPend: 0, comp: 0, gasFijos: 0 };
    S.movs.forEach(function (m) {
      if (m.tipo === 'ingreso') r.ing += m.monto;
      else if (m.tipo === 'gasto') { r.gas += m.monto; if (m.fijo) r.gasFijos += m.monto; }
      else { r.caj += m.monto; if (m.fecha.slice(0, 7) === M) r.cajMes += m.monto; }
    });
    S.fijos.forEach(function (f) {
      var c = cobroEn(M, f.dia);
      if (c >= f.primero && c > t) r.fijosPend += f.monto;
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

  /* ---------- Vistas ---------- */
  function inicio() {
    var r = calc(), e = etapa(r), h = '';
    h += '<div class="hero"><img src="' + img(e[0]) + '" alt="' + e[1] + '"><div><small>En tu Nequi ahora</small><div class="big ' + (r.disp < 0 ? 'neg' : '') + '">' + cop.format(r.disp) + '</div><small>' + e[2] + '</small></div></div>';
    h += '<div class="fila"><span class="suave">Fijos que faltan este mes</span><span>' + cop.format(r.fijosPend) + '</span></div>';
    h += '<div class="fila"><span class="suave">Pagos pendientes</span><span>' + cop.format(r.comp) + '</span></div>';
    h += '<div class="fila"><b>Te queda limpio</b><b class="' + (r.limpio > 0 ? 'pos' : '') + '">' + cop.format(Math.max(0, r.limpio)) + '</b></div>';
    return h;
  }
  function cajita(r) {
    var h = '<div class="cobro"><span class="suave">Ahorros</span>';
    if (r.limpio <= 0) h += '<b>Aún no hay plata limpia para ahorrar</b>';
    else if (!r.sug) h += '<b>Ya apartaste lo sugerido este mes</b><span class="suave">Te quedan ' + cop.format(r.limpio) + ' para gastar.</span>';
    else h += '<b>Ahorra ' + cop.format(r.sug) + '</b><span class="suave">Es el ' + S.pct + ' % de lo que te queda limpio. Te quedan ' + cop.format(r.limpio - r.sug) + ' para gastar.</span><div class="btns"><button class="pri" id="cajita">Ya lo pasé a la cajita</button></div>';
    return h + '<p class="suave" style="margin-top:10px">Llevas ahorrado: ' + cop.format(r.caj) + '</p></div>';
  }
  function filas(l, vacio) {
    if (!l.length) return '<p class="vacio">' + vacio + '</p>';
    return l.map(function (m) {
      var g = m.tipo === 'gasto', a = m.tipo === 'ahorro';
      return '<div class="mov" data-em="' + m.id + '"><div><p>' + esc(m.desc || (g ? 'Gasto' : a ? 'Cajita' : 'Ingreso')) + '</p><small class="suave">' + m.fecha + (a ? ' · cajita' : m.fijo ? ' · fijo' : '') + '</small></div><b class="' + (g ? 'neg' : a ? '' : 'pos') + '">' + (g ? '−' : a ? '→ ' : '+') + cop.format(m.monto) + '</b><button class="x" data-del="' + m.id + '" aria-label="Borrar">×</button></div>';
    }).join('');
  }
  function ordenados(tipo) {
    return S.movs.filter(function (m) { return !tipo || m.tipo === tipo; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
  }
  function ahorro() { return cajita(calc()) + '<h2>Lo que has pasado a la cajita</h2>' + filas(ordenados('ahorro'), 'Todavía no has pasado nada a la cajita.'); }
  function movs() {
    var q = busq.trim().toLowerCase();
    var h = '<div class="nav"><button data-mm="-1" aria-label="Mes anterior">‹</button><button id="togmes" style="font-weight:700">' + (todoMes ? 'Todos los meses' : nombreMes(verMov)) + '</button><button data-mm="1" aria-label="Mes siguiente">›</button></div>';
    h += '<div class="filtro"><input id="busq" type="search" placeholder="Buscar por descripción…" value="' + esc(busq) + '"></div>';
    var lista = ordenados().filter(function (m) {
      if (!todoMes && m.fecha.slice(0, 7) !== verMov) return false;
      if (q && (m.desc || '').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    return h + filas(lista, q || !todoMes ? 'No hay movimientos que coincidan.' : 'Aún no hay movimientos. Toca + para agregar.');
  }

  function pagos() {
    var h = '<div class="sub"><button data-sub="pend" class="' + (sub === 'pend' ? 'on' : '') + '">Pendientes</button><button data-sub="fijos" class="' + (sub === 'fijos' ? 'on' : '') + '">Fijos mensuales</button></div>';
    if (sub === 'fijos') {
      if (!S.fijos.length) h += '<p class="vacio">Sin gastos fijos. Toca + para agregar Spotify, YouTube Premium y lo demás que pagas cada mes.</p>';
      S.fijos.forEach(function (f) {
        var p = proximo(f), d = dias(p);
        h += '<div class="mov" data-ef="' + f.id + '"><div><p>' + esc(f.nombre) + '</p><small class="suave">Próximo cobro: ' + (d === 0 ? 'hoy' : larga(p)) + ' · cada día ' + f.dia + '</small></div><b class="neg">−' + cop.format(f.monto) + '</b><button class="x" data-delf="' + f.id + '" aria-label="Borrar">×</button></div>';
      });
      return h;
    }
    if (!S.comps.length) h += '<p class="vacio">Sin pagos pendientes. Toca + para agregar uno.</p>';
    S.comps.slice().sort(function (a, b) { return (a.fecha || '9999') < (b.fecha || '9999') ? -1 : 1; }).forEach(function (c) {
      var cuando = 'Sin fecha límite', cl = 'suave';
      if (c.fecha) { var d = dias(c.fecha); cl = d < 0 ? 'neg' : 'suave'; cuando = d < 0 ? 'Venció hace ' + (-d) + (d === -1 ? ' día' : ' días') : d === 0 ? 'Vence hoy' : 'Vence el ' + larga(c.fecha) + ' (en ' + d + (d === 1 ? ' día' : ' días') + ')'; }
      h += '<div class="cobro"><span class="suave">' + esc(c.nombre) + '</span><b>' + cop.format(c.monto) + '</b>' + (c.pagado > 0 ? '<span class="suave">Abonado ' + cop.format(c.pagado) + ' de ' + cop.format(c.total) + '</span>' : '') + '<span class="' + cl + '">' + cuando + '</span><div class="btns"><button class="pri" data-pago="' + c.id + '">Ya pagué</button><button class="sec" data-abono="' + c.id + '">Pagar una parte</button><button class="sec" data-ec="' + c.id + '">Editar</button><button class="sec" data-delc="' + c.id + '">Quitar</button></div></div>';
    });
    return h;
  }
  function ajustes() {
    var h = '<div class="btns"><button class="pri" id="vcons">Ver consolidado</button></div><label class="chk" style="margin-top:22px"><input type="checkbox" id="shiny"' + (S.shiny ? ' checked' : '') + '> Versión shiny</label>';
    h += '<label class="chk"><input type="checkbox" id="avisos"' + (S.avisos ? ' checked' : '') + '> Avisarme un día antes de cada pago</label>';
    h += '<label>Tono del aviso<select id="tono">' + Object.keys(TONOS).map(function (k) { return '<option value="' + k + '"' + (S.tono === k ? ' selected' : '') + '>' + TONOS[k] + '</option>'; }).join('') + '</select></label>';
    h += '<div class="btns"><button class="sec" id="probar">Probar aviso</button></div>';
    h += '<label style="margin-top:22px">Porcentaje de lo limpio que sugiero ahorrar<input id="pct" inputmode="numeric" value="' + S.pct + '"></label>';
    h += '<h2>Copia de seguridad</h2><p class="nota">Tus datos viven solo en este celular. Puedes exportarlos como archivo .json o copiar el texto.</p><div class="btns"><button class="sec" id="descargar">Descargar .json</button><button class="sec" id="importar">Importar .json</button><button class="sec" id="copiar">Copiar texto</button><button class="sec" id="restaurar">Pegar texto</button></div>';
    return h;
  }
  function consolidado() {
    var r = calc(), f = S.movs.map(function (m) { return m.fecha; }).sort()[0], row = function (a, b, c) { return '<div class="fila"><span class="' + (c ? '' : 'suave') + '">' + a + '</span><' + (c ? 'b' : 'span') + '>' + cop.format(b) + '</' + (c ? 'b' : 'span') + '></div>'; };
    var h = '<button class="atras" id="atras">‹ Ajustes</button>' + (f ? '<p class="nota" style="margin:0 0 6px">Desde el ' + larga(f) + ' de ' + f.slice(0, 4) + ' hasta hoy</p>' : '');
    h += row('Has ingresado', r.ing, 1) + '<h2>Lo que has gastado</h2>' + row('Gastos del día a día', r.gas - r.gasFijos) + row('Fijos ya cobrados', r.gasFijos) + row('Total gastado', r.gas, 1);
    h += '<h2>Lo que has ahorrado</h2>' + row('Total ahorrado', r.caj, 1) + '<h2>Ahora</h2>' + row('En tu Nequi', r.disp, 1) + row('Pagos pendientes', r.comp);
    return h;
  }
  function pintar() {
    document.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === tab); });
    $('titulo').textContent = TITULOS[tab];
    $('mas').hidden = tab === 'ajustes' || tab === 'cons';
    var v = { inicio: inicio, ahorro: ahorro, pagos: pagos, movs: movs, ajustes: ajustes, cons: consolidado }[tab];
    var focusBusq = document.activeElement && document.activeElement.id === 'busq';
    $('vista').innerHTML = v();
    if (focusBusq && $('busq')) { var b = $('busq'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
  }

  /* ---------- Toast deshacer ---------- */
  var borrado = null, tt = null;
  function aviso(txt, fn) {
    var el = $('toast');
    borrado = fn || null;
    el.innerHTML = '<span>' + esc(txt) + '</span>' + (fn ? '<button id="deshacer">Deshacer</button>' : '');
    el.hidden = false;
    clearTimeout(tt);
    tt = setTimeout(function () { el.hidden = true; borrado = null; }, 6500);
  }
  $('toast').addEventListener('click', function (e) {
    if (e.target.id === 'deshacer' && borrado) {
      var fn = borrado; borrado = null; $('toast').hidden = true; fn(); cambio();
    }
  });

  /* ---------- Avisos (notificaciones locales) ---------- */
  function LN() { var C = window.Capacitor; return C && C.Plugins && C.Plugins.LocalNotifications; }
  function avisos() {
    var out = [], ahora = new Date(), t = hoy(), M = t.slice(0, 7);
    function nuevo(fecha, titulo, cuerpo) {
      var p = fecha.split('-'), at = new Date(+p[0], +p[1] - 1, +p[2] - 1, 9, 0, 0);
      if (at > ahora) out.push({ t: titulo, b: cuerpo, at: at });
    }
    S.fijos.forEach(function (f) {
      var m = M;
      for (var i = 0; i < 8; i++, m = addM(m, 1)) {
        var c = cobroEn(m, f.dia); if (c < t || c < f.primero) continue;
        nuevo(c, 'Mañana se cobra ' + f.nombre, cop.format(f.monto) + ' se descuentan de tu plata.');
      }
    });
    S.comps.forEach(function (c) { if (c.fecha && c.fecha >= t) nuevo(c.fecha, 'Mañana vence: ' + c.nombre, 'Tienes que pagar ' + cop.format(c.monto) + '.'); });
    out.sort(function (a, b) { return a.at - b.at; });
    return out.slice(0, 60);
  }
  function canales(ln) {
    return Promise.all(Object.keys(TONOS).map(function (k) {
      var c = { id: 'tono-' + k, name: 'Avisos de pagos · ' + TONOS[k], description: 'Recordatorios de pagos', importance: 4, visibility: 1, vibration: true };
      if (k !== 'default') c.sound = k + '.wav';
      return ln.createChannel(c);
    }));
  }
  function permiso(ln, pedir) {
    return ln.checkPermissions().then(function (p) {
      return (pedir && (p.display === 'prompt' || p.display === 'prompt-with-rationale')) ? ln.requestPermissions() : p;
    });
  }
  function programar() {
    var ln = LN(); if (!ln) return cola;
    cola = cola.then(function () {
      return permiso(ln, S.avisos).then(function (p) {
        return ln.getPending().then(function (pe) {
          var ids = (pe.notifications || []).filter(function (n) { return n.id !== 99999; }).map(function (n) { return { id: n.id }; });
          return ids.length ? ln.cancel({ notifications: ids }) : null;
        }).then(function () {
          if (!S.avisos || p.display !== 'granted') return null;
          var l = avisos(); if (!l.length) return null;
          return canales(ln).then(function () {
            return ln.schedule({ notifications: l.map(function (a, i) { return { id: i + 1, title: a.t, body: a.b, channelId: 'tono-' + S.tono, smallIcon: 'ic_stat_gengar', schedule: { at: a.at, allowWhileIdle: true } }; }) });
          });
        });
      });
    }).catch(function () {});
    return cola;
  }
  function probar() {
    var ln = LN();
    if (!ln) { aviso('El aviso de prueba solo funciona en la app instalada.'); return; }
    permiso(ln, true).then(function (p) {
      if (p.display !== 'granted') { aviso('Activa notificaciones en los ajustes del celular.'); return; }
      return canales(ln).then(function () {
        return ln.schedule({ notifications: [{ id: 99999, title: 'Cuentas Gengar', body: 'Así sonará tu aviso.', channelId: 'tono-' + S.tono, smallIcon: 'ic_stat_gengar', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }] });
      }).then(function () { aviso('Aviso enviado: llega en 5 segundos.'); });
    }).catch(function () { aviso('No se pudo programar el aviso de prueba.'); });
  }

  /* ---------- Backup ---------- */
  function importarTexto(t) {
    try {
      var o = JSON.parse(t);
      if (!o.movs || !o.fijos) throw 0;
      localStorage.setItem(K, t);
      S = cargar();
      cambio();
      aviso('Copia restaurada');
    } catch (x) { aviso('Ese archivo o texto no es una copia válida.'); }
  }

  /* ---------- Eventos ---------- */
  document.querySelector('.tabs').addEventListener('click', function (e) { if (e.target.dataset.t) { tab = e.target.dataset.t; pintar(); window.scrollTo(0, 0); } });
  $('eng').onclick = function () { tab = 'ajustes'; pintar(); window.scrollTo(0, 0); };
  $('vista').addEventListener('input', function (e) {
    if (e.target.id === 'busq') { busq = e.target.value; pintar(); }
  });
  $('vista').addEventListener('click', function (e) {
    var d = e.target.dataset, i = e.target.id;
    var em = e.target.closest && e.target.closest('[data-em]');
    var ef = e.target.closest && e.target.closest('[data-ef]');
    if (d.sub) { sub = d.sub; pintar(); }
    else if (d.mm) { todoMes = false; verMov = addM(verMov, +d.mm); pintar(); }
    else if (i === 'togmes') { todoMes = !todoMes; pintar(); }
    else if (d.pago) {
      var c = S.comps.filter(function (x) { return x.id === d.pago; })[0];
      if (c) { S.movs.push({ id: id(), tipo: 'gasto', fecha: hoy(), monto: c.monto, desc: c.nombre }); S.comps = S.comps.filter(function (x) { return x !== c; }); cambio(); }
    }
    else if (d.delc) {
      var c0 = S.comps.filter(function (x) { return x.id === d.delc; })[0];
      if (c0) { S.comps = S.comps.filter(function (x) { return x !== c0; }); cambio(); aviso('Pago quitado', function () { S.comps.push(c0); }); }
    }
    else if (d.del) {
      var m0 = S.movs.filter(function (m) { return m.id === d.del; })[0];
      if (m0) { S.movs = S.movs.filter(function (m) { return m !== m0; }); cambio(); aviso('Movimiento borrado', function () { S.movs.push(m0); }); }
    }
    else if (d.delf) {
      var f0 = S.fijos.filter(function (f) { return f.id === d.delf; })[0];
      if (f0) { S.fijos = S.fijos.filter(function (f) { return f !== f0; }); cambio(); aviso('Gasto fijo borrado', function () { S.fijos.push(f0); }); }
    }
    else if (d.ec) { var c2 = S.comps.filter(function (x) { return x.id === d.ec; })[0]; if (c2) abrir2('comp', c2); }
    else if (em) { var mv = S.movs.filter(function (m) { return m.id === em.dataset.em; })[0]; if (mv) abrirMov(mv); }
    else if (ef) { var fx = S.fijos.filter(function (f) { return f.id === ef.dataset.ef; })[0]; if (fx) abrir2('fijo', fx); }
    else if (i === 'cajita') { var r = calc(); if (r.sug > 0) { S.movs.push({ id: id(), tipo: 'ahorro', fecha: hoy(), monto: r.sug, desc: 'Ahorro' }); cambio(); } }
    else if (d.abono) { var c1 = S.comps.filter(function (x) { return x.id === d.abono; })[0]; if (c1) abrir2('abono', c1); }
    else if (i === 'vcons') { tab = 'cons'; pintar(); window.scrollTo(0, 0); }
    else if (i === 'atras') { tab = 'ajustes'; pintar(); window.scrollTo(0, 0); }
    else if (i === 'probar') probar();
    else if (i === 'descargar') {
      var blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cuentas-gengar-' + hoy() + '.json'; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      aviso('Archivo descargado');
    }
    else if (i === 'importar') { $('file-in').value = ''; $('file-in').click(); }
    else if (i === 'copiar') { var j = JSON.stringify(S); (navigator.clipboard ? navigator.clipboard.writeText(j) : Promise.reject()).then(function () { aviso('Copia lista en el portapapeles'); }, function () { prompt('Copia este texto:', j); }); }
    else if (i === 'restaurar') { abrir2('restaurar'); }
  });
  $('file-in').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var rd = new FileReader(); rd.onload = function () { importarTexto(rd.result); }; rd.readAsText(f);
  });
  $('vista').addEventListener('change', function (e) {
    var i = e.target.id;
    if (i === 'pct') { S.pct = Math.min(100, Math.max(1, Math.round(num(e.target.value)) || 20)); guardar(); }
    else if (i === 'shiny') { S.shiny = e.target.checked; guardar(); }
    else if (i === 'avisos') { S.avisos = e.target.checked; guardar(); programar(); }
    else if (i === 'tono') { S.tono = e.target.value; guardar(); programar(); }
  });

  var hoja = $('hoja'), form = $('form'), editMovId = null;
  function ajustar() { var t = form.tipo.value; $('desc').placeholder = t === 'gasto' ? 'Salchipapa' : t === 'ahorro' ? 'Ahorro' : 'Llegó plata a la Nequi'; }
  function abrirMov(mv) {
    form.reset();
    if (mv) {
      editMovId = mv.id;
      form.tipo.value = mv.tipo;
      $('desc').value = mv.desc || '';
      $('monto').value = String(mv.monto);
      $('fecha').value = mv.fecha;
    } else {
      editMovId = null;
      $('fecha').value = hoy();
    }
    ajustar();
    hoja.hidden = false;
  }
  $('mas').onclick = function () { if (tab === 'pagos') { abrir2(sub === 'fijos' ? 'fijo' : 'comp'); return; } abrirMov(null); };

  var hoja2 = $('hoja2'), m2 = null;
  function abrir2(modo, c) {
    m2 = { modo: modo, id: c && c.id };
    var f = function (l, i, x) { return '<label>' + l + '<input id="' + i + '" ' + x + '></label>'; };
    if (modo === 'comp') {
      $('h2t').textContent = c ? 'Editar pago pendiente' : 'Nuevo pago pendiente';
      $('h2c').innerHTML = f('Nombre', 'x1', 'placeholder="Curso de inglés" value="' + esc(c ? c.nombre : '') + '"')
        + f('Monto (COP)', 'x2', 'inputmode="numeric" placeholder="600.000" value="' + (c ? c.monto : '') + '"')
        + f('Fecha límite (opcional)', 'x3', 'type="date" value="' + (c && c.fecha ? c.fecha : '') + '"');
    } else if (modo === 'fijo') {
      $('h2t').textContent = c ? 'Editar gasto fijo' : 'Nuevo gasto fijo';
      $('h2c').innerHTML = f('Nombre', 'x1', 'placeholder="Spotify" value="' + esc(c ? c.nombre : '') + '"')
        + f('Monto (COP)', 'x2', 'inputmode="numeric" placeholder="10.000" value="' + (c ? c.monto : '') + '"')
        + f('Día del mes en que se cobra', 'x3', 'inputmode="numeric" placeholder="25" value="' + (c ? c.dia : '') + '"');
    } else if (modo === 'restaurar') {
      $('h2t').textContent = 'Restaurar copia de seguridad';
      $('h2c').innerHTML = '<label>Pega aquí el texto de tu copia<input id="x1" placeholder="{...}"></label>';
    } else {
      $('h2t').textContent = 'Pagar una parte de ' + c.nombre;
      $('h2c').innerHTML = '<p class="nota" style="margin:0">Debes ' + cop.format(c.monto) + '.</p>' + f('Monto a pagar ahora (COP)', 'x2', 'inputmode="numeric" placeholder="100.000"');
    }
    hoja2.hidden = false;
  }
  $('cancel2').onclick = function () { hoja2.hidden = true; };
  $('form2').addEventListener('submit', function (e) {
    e.preventDefault();
    if (m2.modo === 'restaurar') { var t = $('x1').value.trim(); hoja2.hidden = true; if (t) importarTexto(t); return; }
    var monto = num($('x2').value); if (monto <= 0) return;
    if (m2.modo === 'comp') {
      var n = $('x1').value.trim(); if (!n) return;
      var c0 = m2.id ? S.comps.filter(function (x) { return x.id === m2.id; })[0] : null;
      if (c0) { c0.nombre = n; c0.monto = monto; c0.fecha = $('x3').value || ''; if (c0.total < monto) c0.total = monto; }
      else S.comps.push({ id: id(), nombre: n, monto: monto, total: monto, pagado: 0, fecha: $('x3').value || '' });
    } else if (m2.modo === 'fijo') {
      var n2 = $('x1').value.trim(); if (!n2) return;
      var dd = Math.min(31, Math.max(1, Math.round(num($('x3').value)) || 1));
      var f0 = m2.id ? S.fijos.filter(function (x) { return x.id === m2.id; })[0] : null;
      if (f0) { f0.nombre = n2; f0.monto = monto; f0.dia = dd; f0.primero = primero(dd); }
      else S.fijos.push({ id: id(), nombre: n2, monto: monto, dia: dd, primero: primero(dd) });
    } else {
      var c = S.comps.filter(function (x) { return x.id === m2.id; })[0]; if (!c) return;
      var ab = Math.min(monto, c.monto);
      S.movs.push({ id: id(), tipo: 'gasto', fecha: hoy(), monto: ab, desc: (ab >= c.monto ? '' : 'Abono: ') + c.nombre });
      c.monto -= ab; c.pagado += ab;
      if (c.monto <= 0) S.comps = S.comps.filter(function (x) { return x !== c; });
    }
    hoja2.hidden = true; cambio();
  });
  $('cancelar').onclick = function () { editMovId = null; hoja.hidden = true; };
  $('tipo').addEventListener('change', ajustar);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var m = num($('monto').value);
    if (m <= 0) return;
    if (editMovId) {
      var mv = S.movs.filter(function (x) { return x.id === editMovId; })[0];
      if (mv) { mv.tipo = form.tipo.value; mv.fecha = $('fecha').value; mv.monto = m; mv.desc = $('desc').value.trim(); }
      editMovId = null;
    } else {
      S.movs.push({ id: id(), tipo: form.tipo.value, fecha: $('fecha').value, monto: m, desc: $('desc').value.trim() });
    }
    hoja.hidden = true; cambio();
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      if (sincronizarFijos(S)) guardar();
      if (hoja.hidden && (tab === 'inicio' || tab === 'ahorro')) pintar();
      programar();
    }
  });
  guardar(); pintar(); programar();
})();
