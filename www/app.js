(function () {
  var K = 'cuentas-v1', MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  var TONOS = { 'default': 'Predeterminado del celular', suave: 'Suave', campana: 'Campana', fantasma: 'Fantasma' };
  var TITULOS = { inicio: 'Inicio', ahorro: 'Ahorro', pagos: 'Pagos', movs: 'Movimientos', ajustes: 'Ajustes', cons: 'Análisis' };
  var CATS_G = [
    { id: 'comida', n: 'Comida', i: '🍔', c: '#FF8A5B' },
    { id: 'transporte', n: 'Transporte', i: '🚌', c: '#5CC8F2' },
    { id: 'ocio', n: 'Ocio', i: '🎮', c: '#C97BFF' },
    { id: 'servicios', n: 'Servicios', i: '💡', c: '#FFD24A' },
    { id: 'compras', n: 'Compras', i: '🛍️', c: '#F06292' },
    { id: 'salud', n: 'Salud', i: '💊', c: '#5FD39A' },
    { id: 'educacion', n: 'Estudio', i: '📚', c: '#6FA8FF' },
    { id: 'apuestas', n: 'Apuestas', i: '🎲', c: '#FF5C5C' },
    { id: 'otros', n: 'Otros', i: '📦', c: '#A899CB' }
  ];
  var CATS_I = [
    { id: 'sueldo', n: 'Pago', i: '💼', c: '#5FD39A' },
    { id: 'transf', n: 'Transf.', i: '💸', c: '#5CC8F2' },
    { id: 'venta', n: 'Venta', i: '🏷️', c: '#FFD24A' },
    { id: 'otros', n: 'Otros', i: '✨', c: '#C97BFF' }
  ];
  var S = cargar(), tab = 'inicio', sub = 'pend', cola = Promise.resolve();
  var verMov = hoy().slice(0, 7), busq = '', todoMes = false, filtroTipo = 'all', selCat = 'comida';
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
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function catInfo(tipo, cid) {
    if (tipo === 'ahorro') return { id: 'ahorro', n: 'Cajita', i: '🐷', c: '#A36BFF' };
    var L = tipo === 'ingreso' ? CATS_I : CATS_G;
    return L.filter(function (x) { return x.id === cid; })[0] || L[L.length - 1];
  }

  function sincronizarFijos(d) {
    var t = hoy(), M = t.slice(0, 7), cambioF = false;
    var minM = addM(M, -12);
    d.fijos.forEach(function (f) {
      var dia = Math.max(1, Math.min(31, Math.round(+f.dia) || 1));
      if (f.dia !== dia) { f.dia = dia; cambioF = true; }
      if (!f.primero || !/^\d{4}-\d{2}-\d{2}$/.test(f.primero) || f.primero.slice(0, 7) < minM) { f.primero = primero(f.dia); cambioF = true; }
      var guard = 0;
      for (var m = f.primero.slice(0, 7); m <= M && guard < 24; m = addM(m, 1), guard++) {
        var c = cobroEn(m, f.dia);
        if (c < f.primero) continue;
        if (c <= t) {
          var existe = d.movs.some(function (mv) { return mv.fijoId === f.id && mv.fecha === c; });
          if (!existe) {
            d.movs.push({ id: id(), tipo: 'gasto', fecha: c, monto: f.monto, desc: f.nombre, cat: 'servicios', fijo: true, fijoId: f.id });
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
    d.presup = d.presup || 0; d.metaAhorro = d.metaAhorro || 0;
    d.avisos = d.avisos !== false; d.tono = TONOS[d.tono] ? d.tono : 'default';
    d.movs = d.movs.filter(function (m) { return m.tipo === 'gasto' || m.tipo === 'ingreso' || m.tipo === 'ahorro'; });
    d.comps.forEach(function (c) { if (!c.total) c.total = c.monto; c.pagado = c.pagado || 0; });
    sincronizarFijos(d);
    return d;
  }
  function guardar() { try { localStorage.setItem(K, JSON.stringify(S)); } catch (e) { aviso('No se pudo guardar (almacenamiento lleno).'); } }
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/^\s*[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function cambio() { guardar(); pintar(); programar(); }

  function calc() {
    var t = hoy(), M = t.slice(0, 7), r = { ing: 0, gas: 0, caj: 0, ingMes: 0, gasMes: 0, cajMes: 0, fijosPend: 0, comp: 0, gasFijos: 0 };
    S.movs.forEach(function (m) {
      var enMes = m.fecha.slice(0, 7) === M;
      if (m.tipo === 'ingreso') { r.ing += m.monto; if (enMes) r.ingMes += m.monto; }
      else if (m.tipo === 'gasto') { r.gas += m.monto; if (enMes) r.gasMes += m.monto; if (m.fijo) r.gasFijos += m.monto; }
      else { r.caj += m.monto; if (enMes) r.cajMes += m.monto; }
    });
    S.fijos.forEach(function (f) {
      var c = cobroEn(M, f.dia);
      if (c >= f.primero && c > t) r.fijosPend += f.monto;
    });
    S.comps.forEach(function (c) { r.comp += c.monto; });
    r.disp = r.ing - r.gas - r.caj;
    r.apart = r.fijosPend + r.comp;
    r.limpio = r.disp - r.apart;
    var s = r.limpio > 0 ? r.limpio * S.pct / 100 : 0;
    r.sug = s >= 100 ? (Math.round(s / 1000) * 1000 || Math.round(s / 100) * 100) : 0;
    r.ratio = r.apart === 0 ? (r.disp < 0 ? 9 : 0) : (r.disp > 0 ? r.apart / r.disp : 9);
    return r;
  }
  function etapa(r) {
    return r.ratio < .5 ? [10038, 'Mega Gengar', r.apart === 0 && r.disp === 0 ? 'Sin movimientos todavía. Toca + para empezar.' : 'Más de la mitad de tu plata está libre.']
      : r.ratio < .75 ? [94, 'Gengar', 'Tienes margen después de apartar tus pagos.']
      : r.ratio < 1 ? [93, 'Haunter', 'Casi toda tu plata ya está apartada para pagos.']
      : [92, 'Gastly', 'No alcanza para todo lo que tienes apartado.'];
  }
  function img(n) { return 's/' + (S.shiny ? 'shiny_' : '') + n + '.gif'; }

  /* ---------- Gráficas SVG ---------- */
  function donutGastos(mesStr) {
    var mapa = {}, tot = 0;
    S.movs.forEach(function (m) {
      if (m.tipo !== 'gasto' || m.fecha.slice(0, 7) !== mesStr) return;
      var k = m.cat || (m.fijo ? 'servicios' : 'otros');
      mapa[k] = (mapa[k] || 0) + m.monto;
      tot += m.monto;
    });
    if (!tot) return '';
    var items = Object.keys(mapa).map(function (k) {
      var info = catInfo('gasto', k);
      return { id: k, n: info.n, c: info.c, v: mapa[k] };
    }).sort(function (a, b) { return b.v - a.v; });

    var R = 42, C = 2 * Math.PI * R, off = 0;
    var arcs = items.map(function (it) {
      var len = (it.v / tot) * C;
      var seg = '<circle cx="64" cy="64" r="' + R + '" stroke="' + it.c + '" stroke-dasharray="' + len.toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '"/>';
      off += len;
      return seg;
    }).join('');
    var leg = items.slice(0, 5).map(function (it) {
      var pct = Math.round((it.v / tot) * 100);
      return '<div class="leg-i"><span class="leg-n"><i class="dot" style="background:' + it.c + '"></i>' + esc(it.n) + '</span><span>' + pct + '% · ' + cop.format(it.v) + '</span></div>';
    }).join('');
    return '<div class="card"><div class="card-h"><b>Gastos por categoría</b><small>' + nombreMes(mesStr) + '</small></div>'
      + '<div class="donut-wrap"><svg class="donut-svg" viewBox="0 0 128 128">' + arcs + '</svg><div class="leg">' + leg + '</div></div></div>';
  }

  function barras6Meses() {
    var cur = hoy().slice(0, 7), meses = [], maxV = 1;
    for (var i = 5; i >= 0; i--) meses.push(addM(cur, -i));
    var datos = meses.map(function (m) {
      var ing = 0, gas = 0;
      S.movs.forEach(function (mv) {
        if (mv.fecha.slice(0, 7) !== m) return;
        if (mv.tipo === 'ingreso') ing += mv.monto;
        else if (mv.tipo === 'gasto') gas += mv.monto;
      });
      if (ing > maxV) maxV = ing;
      if (gas > maxV) maxV = gas;
      return { m: m, lbl: MESES[+m.slice(5, 7) - 1].slice(0, 3), ing: ing, gas: gas };
    });
    var cols = datos.map(function (d) {
      var hi = Math.round((d.ing / maxV) * 95), hg = Math.round((d.gas / maxV) * 95);
      return '<div class="bar-col"><div class="bar-pair"><div class="bar" style="height:' + hi + '%;background:var(--verde)"></div><div class="bar" style="height:' + hg + '%;background:var(--rojo)"></div></div><span class="bar-lbl">' + d.lbl + '</span></div>';
    }).join('');
    return '<div class="card"><div class="card-h"><b>Últimos 6 meses</b><small><span class="pos">● Ing</span> &nbsp; <span class="neg">● Gas</span></small></div><div class="bars">' + cols + '</div></div>';
  }

  /* ---------- Vistas ---------- */
  function inicio() {
    var r = calc(), e = etapa(r), M = hoy().slice(0, 7), h = '';
    h += '<div class="hero"><img src="' + img(e[0]) + '" alt="' + e[1] + '"><div><small>En tu Nequi ahora</small><div class="big ' + (r.disp < 0 ? 'neg' : '') + '">' + cop.format(r.disp) + '</div><small>' + e[2] + '</small></div></div>';
    h += '<div class="kpis"><div class="kpi"><small>Ingresos del mes</small><b class="pos">+' + cop.format(r.ingMes) + '</b></div><div class="kpi"><small>Gastos del mes</small><b class="neg">−' + cop.format(r.gasMes) + '</b></div></div>';
    if (S.presup > 0) {
      var p = Math.min(100, Math.round((r.gasMes / S.presup) * 100));
      var cl = p < 70 ? 'ok' : p < 95 ? 'warn' : 'bad';
      h += '<div class="card"><div class="card-h"><b>Presupuesto del mes</b><small>' + p + '% usado</small></div><div class="pbar"><div class="pfill ' + cl + '" style="width:' + p + '%"></div></div><small class="suave">Has gastado ' + cop.format(r.gasMes) + ' de ' + cop.format(S.presup) + '</small></div>';
    }
    h += '<div class="fila" style="margin-top:8px"><span class="suave">Fijos que faltan este mes</span><span>' + cop.format(r.fijosPend) + '</span></div>';
    h += '<div class="fila"><span class="suave">Pagos pendientes</span><span>' + cop.format(r.comp) + '</span></div>';
    h += '<div class="fila"><b>Te queda limpio</b><b class="' + (r.limpio > 0 ? 'pos' : '') + '">' + cop.format(Math.max(0, r.limpio)) + '</b></div>';
    h += donutGastos(M);
    return h;
  }
  function cajita(r) {
    var h = '<div class="cobro"><span class="suave">Ahorro recomendado</span>';
    if (r.limpio <= 0) {
      h += '<b>Aún no hay plata libre para ahorrar</b>';
      h += '<span class="suave">Tu saldo en Nequi (' + cop.format(r.disp) + ') no alcanza a cubrir tus apartados (' + cop.format(r.apart) + ').</span>';
    } else if (r.sug > 0) {
      h += '<b>Puedes ahorrar ' + cop.format(r.sug) + '</b>';
      h += '<span class="suave">Es el ' + S.pct + ' % de tus ' + cop.format(r.limpio) + ' libres. Te quedarían ' + cop.format(r.limpio - r.sug) + ' para gastar.</span>';
      h += '<div class="btns" style="margin-top:12px"><button class="pri" id="cajita">Pasar ' + cop.format(r.sug) + '</button><button class="sec" id="caj-otro">Otro monto</button></div>';
    } else {
      h += '<b>Tienes ' + cop.format(r.limpio) + ' libres</b>';
      h += '<span class="suave">Es un monto pequeño para el ' + S.pct + ' %, pero puedes ahorrar lo que quieras.</span>';
      h += '<div class="btns" style="margin-top:12px"><button class="pri" id="caj-otro">Ahorrar un monto</button></div>';
    }
    h += '<div class="fila" style="margin-top:14px"><span class="suave">Llevas ahorrado en la cajita</span><b>' + cop.format(r.caj) + '</b></div>';
    h += '<div class="fila"><span class="suave">Ahorrado este mes</span><span>' + cop.format(r.cajMes) + '</span></div>';
    if (S.metaAhorro > 0) {
      var pm = Math.min(100, Math.round((r.caj / S.metaAhorro) * 100));
      h += '<div class="pbar" style="margin-top:10px"><div class="pfill ok" style="width:' + pm + '%"></div></div><small class="suave">Meta: ' + cop.format(S.metaAhorro) + ' (' + pm + '%)</small>';
    }
    return h + '</div>';
  }
  function filas(l, vacio) {
    if (!l.length) return '<p class="vacio">' + vacio + '</p>';
    return l.map(function (m) {
      var g = m.tipo === 'gasto', a = m.tipo === 'ahorro', ci = catInfo(m.tipo, m.cat);
      return '<div class="mov" data-em="' + m.id + '"><span class="ico">' + ci.i + '</span><div><p>' + esc(m.desc || ci.n) + '</p><small class="suave">' + m.fecha + ' · ' + ci.n + (m.fijo ? ' · fijo' : '') + '</small></div><b class="' + (g ? 'neg' : a ? '' : 'pos') + '">' + (g ? '−' : a ? '→ ' : '+') + cop.format(m.monto) + '</b><button class="x" data-del="' + m.id + '" aria-label="Borrar">×</button></div>';
    }).join('');
  }
  function ordenados(tipo) {
    return S.movs.filter(function (m) { return !tipo || m.tipo === tipo; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
  }
  function ahorro() { return cajita(calc()) + '<h2>Lo que has pasado a la cajita</h2>' + filas(ordenados('ahorro'), 'Todavía no has pasado nada a la cajita.'); }
  function movs() {
    var q = busq.trim().toLowerCase();
    var h = '<div class="nav"><button data-mm="-1" aria-label="Mes anterior">‹</button><button id="togmes" style="font-weight:700">' + (todoMes ? 'Todos los meses' : nombreMes(verMov)) + '</button><button data-mm="1" aria-label="Mes siguiente">›</button></div>';
    h += '<div class="sub">' + [['all', 'Todos'], ['gasto', 'Gastos'], ['ingreso', 'Ingresos'], ['ahorro', 'Cajita']].map(function (x) {
      return '<button data-ft="' + x[0] + '" class="' + (filtroTipo === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
    }).join('') + '</div>';
    h += '<div class="filtro"><input id="busq" type="search" placeholder="Buscar por descripción…" value="' + esc(busq) + '"></div>';
    var lista = ordenados().filter(function (m) {
      if (!todoMes && m.fecha.slice(0, 7) !== verMov) return false;
      if (filtroTipo !== 'all' && m.tipo !== filtroTipo) return false;
      if (q && (m.desc || '').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    return h + filas(lista, q || !todoMes || filtroTipo !== 'all' ? 'No hay movimientos que coincidan.' : 'Aún no hay movimientos. Toca + para agregar.');
  }

  function pagos() {
    var h = '<div class="sub"><button data-sub="pend" class="' + (sub === 'pend' ? 'on' : '') + '">Pendientes</button><button data-sub="fijos" class="' + (sub === 'fijos' ? 'on' : '') + '">Fijos mensuales</button></div>';
    if (sub === 'fijos') {
      if (!S.fijos.length) h += '<p class="vacio">Sin gastos fijos. Toca + para agregar Spotify, YouTube Premium y lo demás que pagas cada mes.</p>';
      S.fijos.forEach(function (f) {
        var p = proximo(f), d = dias(p);
        h += '<div class="mov" data-ef="' + f.id + '"><span class="ico">🔁</span><div><p>' + esc(f.nombre) + '</p><small class="suave">Próximo cobro: ' + (d === 0 ? 'hoy' : larga(p)) + ' · cada día ' + f.dia + '</small></div><b class="neg">−' + cop.format(f.monto) + '</b><button class="x" data-delf="' + f.id + '" aria-label="Borrar">×</button></div>';
      });
      return h;
    }
    if (!S.comps.length) h += '<p class="vacio">Sin pagos pendientes. Toca + para agregar uno.</p>';
    S.comps.slice().sort(function (a, b) { return (a.fecha || '9999') < (b.fecha || '9999') ? -1 : 1; }).forEach(function (c) {
      var cuando = 'Sin fecha límite', cl = 'suave';
      if (c.fecha) { var d = dias(c.fecha); cl = d < 0 ? 'neg' : 'suave'; cuando = d < 0 ? 'Venció hace ' + (-d) + (d === -1 ? ' día' : ' días') : d === 0 ? 'Vence hoy' : 'Vence el ' + larga(c.fecha) + ' (en ' + d + (d === 1 ? ' día' : ' días') + ')'; }
      var pctAbono = c.pagado > 0 && c.total > 0 ? Math.min(100, Math.round((c.pagado / c.total) * 100)) : 0;
      h += '<div class="cobro"><span class="suave">' + esc(c.nombre) + '</span><b>' + cop.format(c.monto) + '</b>'
        + (c.pagado > 0 ? '<div class="pbar"><div class="pfill ok" style="width:' + pctAbono + '%"></div></div><span class="suave" style="display:block;margin-bottom:4px">Abonado ' + cop.format(c.pagado) + ' de ' + cop.format(c.total) + ' (' + pctAbono + '%)</span>' : '')
        + '<span class="' + cl + '">' + cuando + '</span><div class="btns"><button class="pri" data-pago="' + c.id + '">Ya pagué</button><button class="sec" data-abono="' + c.id + '">Abonar</button><button class="sec" data-ec="' + c.id + '">Editar</button><button class="sec" data-delc="' + c.id + '">Quitar</button></div></div>';
    });
    return h;
  }
  function ajustes() {
    var h = '<div class="btns"><button class="pri" id="vcons">Ver gráficas y consolidado</button></div><label class="chk" style="margin-top:22px"><input type="checkbox" id="shiny"' + (S.shiny ? ' checked' : '') + '> Versión shiny</label>';
    h += '<label class="chk"><input type="checkbox" id="avisos"' + (S.avisos ? ' checked' : '') + '> Avisarme un día antes de cada pago</label>';
    h += '<label>Tono del aviso<select id="tono">' + Object.keys(TONOS).map(function (k) { return '<option value="' + k + '"' + (S.tono === k ? ' selected' : '') + '>' + TONOS[k] + '</option>'; }).join('') + '</select></label>';
    h += '<div class="btns"><button class="sec" id="probar">Probar aviso</button></div>';
    h += '<label style="margin-top:22px">Porcentaje de lo limpio que sugiero ahorrar<input id="pct" inputmode="numeric" value="' + S.pct + '"></label>';
    h += '<label>Presupuesto mensual de gastos (COP, 0 = sin límite)<input id="presup" inputmode="numeric" value="' + (S.presup || '') + '" placeholder="1.200.000"></label>';
    h += '<label>Meta de ahorro en la cajita (COP, 0 = sin meta)<input id="metaAhorro" inputmode="numeric" value="' + (S.metaAhorro || '') + '" placeholder="2.000.000"></label>';
    h += '<h2>Copia de seguridad</h2><p class="nota">Tus datos viven solo en este celular. Puedes exportarlos como archivo .json o copiar el texto.</p><div class="btns"><button class="sec" id="descargar">Descargar .json</button><button class="sec" id="importar">Importar .json</button><button class="sec" id="copiar">Copiar texto</button><button class="sec" id="restaurar">Pegar texto</button></div>';
    return h;
  }
  function consolidado() {
    var r = calc(), f = S.movs.map(function (m) { return m.fecha; }).sort()[0], row = function (a, b, c) { return '<div class="fila"><span class="' + (c ? '' : 'suave') + '">' + a + '</span><' + (c ? 'b' : 'span') + '>' + cop.format(b) + '</' + (c ? 'b' : 'span') + '></div>'; };
    var dNow = new Date(), diaMes = Math.max(1, dNow.getDate()), diasMes = new Date(dNow.getFullYear(), dNow.getMonth() + 1, 0).getDate();
    var proyGas = Math.round((r.gasMes / diaMes) * diasMes);
    var tasaAhorro = r.ingMes > 0 ? Math.round(((r.cajMes) / r.ingMes) * 100) : 0;
    var h = '<button class="atras" id="atras">‹ Ajustes</button>' + (f ? '<p class="nota" style="margin:0 0 6px">Desde el ' + larga(f) + ' de ' + f.slice(0, 4) + ' hasta hoy</p>' : '');
    h += '<div class="kpis" style="margin-bottom:10px"><div class="kpi"><small>Tasa ahorro mes</small><b class="' + (tasaAhorro >= S.pct ? 'pos' : '') + '">' + tasaAhorro + '%</b></div><div class="kpi"><small>Proyección gasto</small><b class="' + (S.presup > 0 && proyGas > S.presup ? 'neg' : '') + '">' + cop.format(proyGas) + '</b></div></div>';
    h += barras6Meses() + donutGastos(hoy().slice(0, 7));
    h += '<h2>Totales históricos</h2>' + row('Has ingresado', r.ing, 1) + row('Gastos del día a día', r.gas - r.gasFijos) + row('Fijos ya cobrados', r.gasFijos) + row('Total gastado', r.gas, 1);
    h += row('Total ahorrado', r.caj, 1) + row('En tu Nequi', r.disp, 1) + row('Pagos pendientes', r.comp);
    h += '<div class="btns" style="margin-top:16px"><button class="sec" id="exp-csv">Exportar movimientos (.csv)</button></div>';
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
    else if (d.ft) { filtroTipo = d.ft; pintar(); }
    else if (d.mm) { todoMes = false; verMov = addM(verMov, +d.mm); pintar(); }
    else if (i === 'togmes') { todoMes = !todoMes; pintar(); }
    else if (d.pago) {
      var c = S.comps.filter(function (x) { return x.id === d.pago; })[0];
      if (c) { S.movs.push({ id: id(), tipo: 'gasto', fecha: hoy(), monto: c.monto, desc: c.nombre, cat: 'servicios' }); S.comps = S.comps.filter(function (x) { return x !== c; }); cambio(); }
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
    else if (i === 'cajita') { var r = calc(); if (r.sug > 0) { S.movs.push({ id: id(), tipo: 'ahorro', fecha: hoy(), monto: r.sug, desc: 'Ahorro' }); cambio(); aviso('Pasado a la cajita'); } }
    else if (i === 'caj-otro') { form.reset(); editMovId = null; form.tipo.value = 'ahorro'; $('fecha').value = hoy(); ajustar(); hoja.hidden = false; }
    else if (d.abono) { var c1 = S.comps.filter(function (x) { return x.id === d.abono; })[0]; if (c1) abrir2('abono', c1); }
    else if (i === 'vcons') { tab = 'cons'; pintar(); window.scrollTo(0, 0); }
    else if (i === 'atras') { tab = 'ajustes'; pintar(); window.scrollTo(0, 0); }
    else if (i === 'probar') probar();
    else if (i === 'exp-csv') {
      var rows = [['Fecha', 'Tipo', 'Categoria', 'Descripcion', 'Monto'].map(csvCell)];
      ordenados().forEach(function (m) {
        var ci = catInfo(m.tipo, m.cat);
        rows.push([m.fecha, m.tipo, ci.n, m.desc || '', m.monto].map(csvCell));
      });
      var blobCsv = new Blob(['\uFEFF' + rows.map(function (r) { return r.join(','); }).join('\n')], { type: 'text/csv;charset=utf-8' });
      var aCsv = document.createElement('a'); aCsv.href = URL.createObjectURL(blobCsv); aCsv.download = 'cuentas-gengar-' + hoy() + '.csv'; aCsv.click();
      setTimeout(function () { URL.revokeObjectURL(aCsv.href); }, 1000);
      aviso('CSV exportado');
    }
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
    else if (i === 'presup') { S.presup = Math.max(0, Math.round(num(e.target.value))); guardar(); }
    else if (i === 'metaAhorro') { S.metaAhorro = Math.max(0, Math.round(num(e.target.value))); guardar(); }
    else if (i === 'shiny') { S.shiny = e.target.checked; guardar(); }
    else if (i === 'avisos') { S.avisos = e.target.checked; guardar(); programar(); }
    else if (i === 'tono') { S.tono = e.target.value; guardar(); programar(); }
  });

  var hoja = $('hoja'), form = $('form'), editMovId = null;
  function pintarCats() {
    var t = form.tipo.value;
    $('cat-wrap').hidden = t === 'ahorro';
    if (t === 'ahorro') return;
    var L = t === 'ingreso' ? CATS_I : CATS_G;
    if (!L.some(function (x) { return x.id === selCat; })) selCat = L[0].id;
    $('cats').innerHTML = L.map(function (c) {
      return '<button type="button" class="cat-pill' + (c.id === selCat ? ' on' : '') + '" data-cat="' + c.id + '">' + c.i + ' ' + c.n + '</button>';
    }).join('');
  }
  $('cats').addEventListener('click', function (e) {
    var c = e.target.dataset && e.target.dataset.cat;
    if (!c) return;
    selCat = c;
    pintarCats();
  });
  function ajustar() {
    var t = form.tipo.value;
    $('desc').placeholder = t === 'gasto' ? 'Salchipapa' : t === 'ahorro' ? 'Ahorro' : 'Llegó plata a la Nequi';
    pintarCats();
  }
  function abrirMov(mv) {
    form.reset();
    if (mv) {
      editMovId = mv.id;
      form.tipo.value = mv.tipo;
      $('desc').value = mv.desc || '';
      $('monto').value = String(mv.monto);
      $('fecha').value = mv.fecha;
      selCat = mv.cat || (mv.tipo === 'ingreso' ? 'sueldo' : 'comida');
    } else {
      editMovId = null;
      $('fecha').value = hoy();
      selCat = 'comida';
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
      S.movs.push({ id: id(), tipo: 'gasto', fecha: hoy(), monto: ab, desc: (ab >= c.monto ? '' : 'Abono: ') + c.nombre, cat: 'servicios' });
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
    var catVal = form.tipo.value === 'ahorro' ? 'ahorro' : selCat;
    if (editMovId) {
      var mv = S.movs.filter(function (x) { return x.id === editMovId; })[0];
      if (mv) { mv.tipo = form.tipo.value; mv.fecha = $('fecha').value; mv.monto = m; mv.desc = $('desc').value.trim(); mv.cat = catVal; }
      editMovId = null;
    } else {
      S.movs.push({ id: id(), tipo: form.tipo.value, fecha: $('fecha').value, monto: m, desc: $('desc').value.trim(), cat: catVal });
    }
    hoja.hidden = true; cambio();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { $('hoja').hidden = true; $('hoja2').hidden = true; } });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      if (sincronizarFijos(S)) guardar();
      if (hoja.hidden && (tab === 'inicio' || tab === 'ahorro')) pintar();
      programar();
    }
  });
  guardar(); pintar(); programar();
})();
