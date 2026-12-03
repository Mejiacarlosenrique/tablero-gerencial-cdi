(function () {
  // ---------- constantes elegidas por la dirección ----------
  const PROY = ['oct', 'mx', 'bf', 'latam', 'vsl'];
  const NOMBRE = { oct: 'Lanzamiento Octubre', mx: 'Lanzamiento México', bf: 'Black Friday', latam: 'Lanzamiento Latam', vsl: 'VSL High Ticket', total: 'Consolidado' };
  const CORTO = { oct: 'Lanz. Octubre', mx: 'México', bf: 'Black Friday', latam: 'Latam', vsl: 'VSL', total: 'Consolidado' };

  // Paleta CDI: naranja para ingresos, dorado para inversión, verde para ROAS
  const PAL = { ing: '#FA5900', inv: '#EFBC2A', acum: '#2fe08a', proy: ['#FA5900', '#EFBC2A', '#F8F5F2', '#9B8CFF', '#2fe08a'] };

  // ---------- formato es-CO ----------
  const loc = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['$', ''] });
  const fInt = loc.format(',.0f'), f1 = loc.format(',.1f'), f2 = loc.format(',.2f');
  const isNum = (v) => v !== null && v !== undefined && v !== '' && isFinite(Number(v));
  const FMT = {
    int: (v) => (isNum(v) ? fInt(Number(v)) : '—'),
    cop: (v) => (isNum(v) ? (Number(v) < 0 ? '−$' : '$') + fInt(Math.abs(Math.round(Number(v)))) : '—'),
    copc: (v) => {
      if (!isNum(v)) return '—';
      const n = Number(v), a = Math.abs(n), s = n < 0 ? '−$' : '$';
      if (a >= 1e9) return s + f2(a / 1e9) + ' mil M';
      if (a >= 1e6) return s + f1(a / 1e6) + ' M';
      return s + fInt(Math.round(a));
    },
    usd: (v) => (isNum(v) ? 'US$ ' + fInt(Math.round(Number(v))) : '—'),
    roas: (v) => (isNum(v) ? f2(Number(v)) + 'x' : 'sin inversión'),
    pct: (v) => (isNum(v) ? f1(Number(v) * 100) + '%' : '—'),
    trm: (v) => (isNum(v) ? '$' + f2(Number(v)) : '—'),
    fecha: (v) => {
      if (!v) return '—';
      const d = d3.utcParse('%Y-%m-%d')(String(v));
      return d ? d3.utcFormat('%d-%b-%Y')(d).replace(/Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/, (m) => ({ Jan: 'ene', Feb: 'feb', Mar: 'mar', Apr: 'abr', May: 'may', Jun: 'jun', Jul: 'jul', Aug: 'ago', Sep: 'sep', Oct: 'oct', Nov: 'nov', Dec: 'dic' })[m]) : String(v);
    },
    text: (v) => (v === null || v === undefined || v === '' ? '—' : String(v)),
  };
  const money = (v, mon) => (!isNum(v) ? '—' : mon === 'USD' ? 'US$ ' + fInt(Number(v)) : '$' + fInt(Number(v)));

  // ---------- reglas comunes ----------
  // Fecha de venta y fecha de pago van separadas: la venta define el lanzamiento,
  // el pago define el mes en que entró el dinero. Solo cuentan pagos "Incluido".
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const nombreMes = (m) => (m && /^\d{4}-\d{2}$/.test(m) ? MESES[Number(m.slice(5)) - 1] : m);
  const EXCL = ['Duplicada', 'Devolución', 'Sin soporte', 'Prueba'];
  const ctx = () => {
    const prm = dash.params();
    const trm = Number(prm.trm) || 3468.37;
    const mes = prm.mes && prm.mes !== 'todo' ? prm.mes : null;
    return { prm, trm, mes, p: prm.proyecto || 'total', aCop: (v, m) => (m === 'USD' ? Number(v || 0) * trm : Number(v || 0)) };
  };
  const mesDe = (f) => String(f || '').slice(0, 7);
  const pagosOk = (pagos) => pagos.filter((r) => r.estado === 'Incluido');
  const delProy = (p) => (r) => p === 'total' || r.proyecto === p;
  const enMes = (mes) => (r) => !mes || mesDe(r.fecha) === mes;

  // ---------- cálculos ----------
  dash.calc('resumen', {
    title: 'Resumen por lanzamiento',
    description: 'Vendido, recaudado, pendiente, % de recaudo, recaudo por mes de pago, inversión y ROAS de cada lanzamiento, más los valores del mes elegido.',
    inputs: ['pagos', 'ventas', 'inversiones'],
    fn: (pagos, ventas, inversiones) => {
      const { trm, mes, aCop } = ctx();
      const ok = pagosOk(pagos);
      const meses = [...new Set(ok.map((r) => mesDe(r.fecha)))].sort();
      const clave = (r) => String(r.cliente || r.id).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
      const fila = (id) => {
        const pg = ok.filter(delProy(id));
        const vt = ventas.filter((r) => delProy(id)(r) && r.estado === 'Incluida');
        const sumP = (arr) => arr.reduce((s, r) => s + aCop(r.valor, r.moneda), 0);
        const bruto = vt.reduce((s, r) => s + aCop(r.pactado, r.moneda), 0);
        const cobradoVentas = vt.reduce((s, r) => s + aCop(r.cobrado, r.moneda), 0);
        const recaudado = sumP(pg);
        const pendiente = vt.reduce((s, r) => s + aCop(r.saldo, r.moneda), 0);
        const inversion = inversiones.filter(delProy(id)).reduce((s, r) => s + aCop(r.monto, r.moneda), 0);
        const fv = vt.map((r) => r.fecha).sort();
        const o = {
          proyecto: id, nombre: NOMBRE[id], trm, meses,
          ventas: vt.length, clientes: new Set(vt.map(clave)).size, pagos: pg.length,
          pendientes: ventas.filter((r) => delProy(id)(r) && r.estado === 'Pendiente').length,
          excluidas: ventas.filter((r) => delProy(id)(r) && EXCL.includes(r.estado)).length,
          bruto_cop: bruto, recaudado_cop: recaudado, recaudado_usd: recaudado / trm, pendiente_cop: pendiente,
          pct_recaudo: bruto ? cobradoVentas / bruto : null,
          inversion_cop: inversion, inversion_usd: inversion / trm,
          roas: inversion ? recaudado / inversion : null, margen_cop: recaudado - inversion,
          ticket_cop: vt.length ? bruto / vt.length : null,
          inicio: fv[0] || null, fin: fv[fv.length - 1] || null,
          corte: ok.map((r) => r.fecha).sort().pop() || null,
        };
        meses.forEach((m) => { const a = pg.filter(enMes(m)); o['rec_' + m] = sumP(a); o['n_' + m] = a.length; });
        if (mes) {
          const pm = pg.filter(enMes(mes));
          const ant = pm.filter((r) => !r.fecha_venta || mesDe(r.fecha_venta) < mes);
          const vm = vt.filter(enMes(mes));
          o.rec_mes_cop = sumP(pm); o.rec_mes_usd = o.rec_mes_cop / trm; o.pagos_mes = pm.length;
          o.rec_mes_ant_cop = sumP(ant);
          o.acum_mes_cop = sumP(pg.filter((r) => mesDe(r.fecha) <= mes));
          o.ventas_mes = vm.length; o.bruto_mes_cop = vm.reduce((s, r) => s + aCop(r.pactado, r.moneda), 0);
          o.pct_mes = bruto ? o.rec_mes_cop / bruto : null;
          o.pct_acum_mes = bruto ? o.acum_mes_cop / bruto : null;
          o.ticket_mes_cop = vm.length ? o.bruto_mes_cop / vm.length : null;
          // inversión del mes: solo la pauta con fecha en ese mes (la de Octubre es de octubre)
          o.inv_mes_cop = inversiones.filter((r) => delProy(id)(r) && mesDe(r.fecha) === mes).reduce((s, r) => s + aCop(r.monto, r.moneda), 0);
          o.inv_mes_usd = o.inv_mes_cop / trm;
          o.roas_mes = o.inv_mes_cop ? o.rec_mes_cop / o.inv_mes_cop : null;
          o.margen_mes_cop = o.rec_mes_cop - o.inv_mes_cop;
        }
        return o;
      };
      return [...PROY.map(fila), fila('total')];
    },
  });

  dash.calc('sel', {
    title: 'Lanzamiento elegido',
    description: 'La fila del resumen del lanzamiento que está abierto.',
    inputs: ['resumen'],
    fn: (resumen) => { const p = dash.params().proyecto || 'total'; return (resumen || []).filter((r) => r.proyecto === p); },
  });

  dash.calc('mensual', {
    title: 'Recaudo por mes de pago',
    description: 'Pagos incluidos sumados por mes en que entró el dinero y por lanzamiento.',
    inputs: ['pagos'],
    fn: (pagos) => {
      const { aCop } = ctx();
      const m = new Map();
      pagosOk(pagos).forEach((r) => {
        const k = mesDe(r.fecha) + '|' + r.proyecto;
        const o = m.get(k) || { mes: mesDe(r.fecha), proyecto: r.proyecto, pagos: 0, cop: 0 };
        o.pagos += 1; o.cop += aCop(r.valor, r.moneda); m.set(k, o);
      });
      return [...m.values()].sort((a, b) => (a.mes < b.mes ? -1 : a.mes > b.mes ? 1 : 0));
    },
  });

  dash.calc('origen', {
    title: 'Recaudo según el mes de la venta',
    description: 'Lo recaudado en el periodo elegido, agrupado por el mes en que se hizo cada venta.',
    inputs: ['pagos'],
    fn: (pagos) => {
      const { p, mes, aCop } = ctx();
      const m = new Map();
      pagosOk(pagos).filter(delProy(p)).filter(enMes(mes)).forEach((r) => {
        const mv = r.fecha_venta ? mesDe(r.fecha_venta) : '0000-00';
        const o = m.get(mv) || { orden: mv, origen: mv === '0000-00' ? 'Cuotas de ventas de octubre' : 'Ventas de ' + nombreMes(mv), pagos: 0, cop: 0 };
        o.pagos += 1; o.cop += aCop(r.valor, r.moneda); m.set(mv, o);
      });
      return [...m.values()].sort((a, b) => (a.orden < b.orden ? -1 : 1));
    },
  });

  dash.calc('diario', {
    title: 'Recaudo por día',
    description: 'Pagos incluidos sumados por día de pago y lanzamiento, dentro del mes elegido.',
    inputs: ['pagos'],
    fn: (pagos) => {
      const { mes, aCop } = ctx();
      const m = new Map();
      pagosOk(pagos).filter(enMes(mes)).forEach((r) => {
        const k = r.fecha + '|' + r.proyecto;
        const o = m.get(k) || { fecha: r.fecha, proyecto: r.proyecto, pagos: 0, cop: 0 };
        o.pagos += 1; o.cop += aCop(r.valor, r.moneda); m.set(k, o);
      });
      return [...m.values()].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
    },
  });

  const porCampo = (campo, titulo) => dash.calc(campo + 's', {
    title: 'Recaudo por ' + titulo,
    description: 'Pagos incluidos del lanzamiento abierto y del mes elegido, por ' + titulo + '.',
    inputs: ['pagos'],
    fn: (pagos) => {
      const { p, mes, aCop } = ctx();
      const m = new Map();
      pagosOk(pagos).filter(delProy(p)).filter(enMes(mes)).forEach((r) => {
        const k = r[campo] || 'Sin dato';
        const o = m.get(k) || { [campo]: k, pagos: 0, cop: 0 };
        o.pagos += 1; o.cop += aCop(r.valor, r.moneda); m.set(k, o);
      });
      return [...m.values()].sort((a, b) => b.cop - a.cop);
    },
  });
  porCampo('medio', 'medio de pago'); porCampo('closer', 'closer'); porCampo('setter', 'setter');

  dash.calc('productos', {
    title: 'Ventas por producto',
    description: 'Valor vendido del lanzamiento abierto por producto; en un mes, solo las ventas hechas en ese mes.',
    inputs: ['ventas'],
    fn: (ventas) => {
      const { p, mes, aCop } = ctx();
      const m = new Map();
      ventas.filter((r) => r.estado === 'Incluida' && delProy(p)(r) && enMes(mes)(r)).forEach((r) => {
        const k = r.producto || 'Sin dato';
        const o = m.get(k) || { producto: k, ventas: 0, cop: 0 };
        o.ventas += 1; o.cop += aCop(r.pactado, r.moneda); m.set(k, o);
      });
      return [...m.values()].sort((a, b) => b.cop - a.cop);
    },
  });

  dash.calc('fuentes_calc', {
    title: 'VSL por fuente con ROAS',
    description: 'El informe por fuente de VSL con el ROAS y la participación de cada fuente en el recaudo.',
    inputs: ['fuentes'],
    fn: (todas) => {
      const { mes } = ctx();
      const fuentes = todas.filter((r) => !mes || r.mes === mes);
      const total = fuentes.reduce((s, r) => s + (Number(r.recaudo_cop) || 0), 0);
      return fuentes.map((r) => {
        const inv = Number(r.inversion_cop) || 0, rec = Number(r.recaudo_cop) || 0;
        return { fuente: mes ? r.fuente : r.fuente + ' · ' + nombreMes(r.mes), tipo: r.tipo, inversion_cop: inv, recaudo_cop: rec, roas: inv ? rec / inv : null, ventas: Number(r.ventas) || 0, participacion: total ? rec / total : null, etapa: r.etapa };
      });
    },
  });

  dash.calc('grou_sel', {
    title: 'Export de Grou del proyecto',
    description: 'Pagos y reembolsos que registra Grou para los productos del proyecto abierto (o de todos en el consolidado).',
    inputs: ['grou'],
    fn: (grou) => {
      const p = dash.params().proyecto || 'total';
      const filas = grou.filter((r) => p === 'total' || r.proyecto === p);
      const s = (k) => filas.reduce((a, r) => a + (Number(r[k]) || 0), 0);
      return [{ proyecto: p, pagos: s('pagos'), reembolsos: s('reembolsos'), usd_bruto: s('usd_bruto'), usd_comisiones: s('usd_comisiones'), usd_neto: s('usd_neto') }];
    },
  });

  // ---------- cifras sueltas: cada elemento con data-field se dibuja solo ----------
  const nombresDibujo = new Set();
  document.querySelectorAll('[data-draw][data-field]').forEach((el) => {
    if (el.tagName !== 'TABLE') nombresDibujo.add(el.getAttribute('data-draw'));
  });
  nombresDibujo.forEach((name) => {
    dash.draw(name, (el) => {
      const src = el.getAttribute('data-source'), field = el.getAttribute('data-field');
      const fmt = FMT[el.getAttribute('data-fmt') || 'text'] || FMT.text;
      const d = dash.data(src);
      if (d.status === 'loading') return;
      el.classList.remove('dash-skeleton');
      if (d.status !== 'ok' || !Array.isArray(d.data)) { el.textContent = '—'; return; }
      let row;
      const where = el.getAttribute('data-where');
      if (where) {
        const [k, v] = where.split('=');
        row = d.data.find((r) => String(r[k]) === decodeURIComponent(v));
      } else {
        row = d.data[Number(el.getAttribute('data-row') || 0)];
      }
      el.textContent = row ? fmt(row[field]) : '—';
    });
  });

  // ---------- gráficos ----------
  function tooltip(el) {
    const tip = document.createElement('div');
    tip.className = 'cdi-tip';
    tip.hidden = true;
    el.appendChild(tip);
    return {
      show(ev, lines) {
        tip.replaceChildren(...lines.map((t, i) => { const s = document.createElement(i === 0 ? 'b' : 'div'); s.textContent = t; return s; }));
        tip.hidden = false;
        const box = el.getBoundingClientRect();
        let x = ev.clientX - box.left + 12, y = ev.clientY - box.top + 12;
        const w = tip.offsetWidth, h = tip.offsetHeight;
        if (x + w > box.width) x = Math.max(0, ev.clientX - box.left - w - 12);
        if (y + h > box.height) y = Math.max(0, ev.clientY - box.top - h - 12);
        tip.style.left = x + 'px'; tip.style.top = y + 'px';
      },
      hide() { tip.hidden = true; },
    };
  }
  function mensaje(el, txt) {
    const p = document.createElement('p');
    p.className = 'cdi-empty';
    p.textContent = txt;
    el.replaceChildren(p);
  }
  function estadoNoOk(el, d) {
    if (d.status === 'ok') return false;
    if (d.status === 'loading') { if (!el.childElementCount) el.replaceChildren(); return true; }
    if (d.status === 'error') mensaje(el, 'No se pudieron cargar los datos de este gráfico.');
    else el.replaceChildren();
    return true;
  }
  const svgNS = (el, w, h, label) => d3.select(el).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', label);

  // Barras horizontales genéricas (medios, closers, setters, productos)
  function hbar(el, src, cat, etiqueta, label) {
    const d = dash.data(src);
    el.replaceChildren();
    if (estadoNoOk(el, d)) return;
    const rows = d.data || [];
    if (!rows.length) { mensaje(el, 'Sin datos en el periodo elegido.'); return; }
    const W = Math.max(280, el.clientWidth), rowH = 30;
    const H = rows.length * rowH + 16;
    el.style.minHeight = '0';
    const svg = svgNS(el, W, H, label);
    const probe = svg.append('text').attr('class', 'cdi-lbl');
    const anchoTxt = (t) => { probe.text(t); return probe.node().getComputedTextLength(); };
    const left = Math.min(W * 0.42, d3.max(rows, (r) => anchoTxt(String(r[cat]))) + 10);
    const right = d3.max(rows, (r) => anchoTxt(FMT.copc(r.cop))) + 10;
    probe.remove();
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.cop) || 1]).range([left, W - right]);
    const y = d3.scaleBand().domain(rows.map((r) => r[cat])).range([8, H - 8]).padding(0.25);
    const tip = tooltip(el);
    const g = svg.selectAll('g.r').data(rows).join('g').attr('class', 'r');
    g.append('text').attr('x', left - 8).attr('y', (r) => y(r[cat]) + y.bandwidth() / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text((r) => r[cat]);
    g.append('rect').attr('x', left).attr('y', (r) => y(r[cat])).attr('height', y.bandwidth()).attr('width', (r) => Math.max(1, x(r.cop) - left)).attr('rx', 2).style('fill', PAL.ing)
      .on('mousemove', (ev, r) => tip.show(ev, [String(r[cat]), FMT.cop(r.cop), `${FMT.int(r[etiqueta])} ${etiqueta}`]))
      .on('mouseleave', () => tip.hide());
    g.append('text').attr('class', 'cdi-lbl').attr('x', (r) => x(r.cop) + 6).attr('y', (r) => y(r[cat]) + y.bandwidth() / 2).attr('dy', '0.35em').text((r) => FMT.copc(r.cop));
  }
  dash.draw('ch-medios', (el) => hbar(el, 'medios', 'medio', 'pagos', 'Recaudo por medio de pago'));
  dash.draw('ch-closers', (el) => hbar(el, 'closers', 'closer', 'pagos', 'Recaudo por closer'));
  dash.draw('ch-setters', (el) => hbar(el, 'setters', 'setter', 'pagos', 'Recaudo por setter'));
  dash.draw('ch-productos', (el) => hbar(el, 'productos', 'producto', 'ventas', 'Ventas brutas por producto'));

  dash.draw('ch-origen', (el) => hbar(el, 'origen', 'origen', 'pagos', 'Recaudo según el mes de la venta'));

  // Recaudo e inversión por lanzamiento (todo el histórico)
  dash.draw('ch-comparativo', (el) => {
    const d = dash.data('resumen');
    el.replaceChildren();
    if (estadoNoOk(el, d)) return;
    const mes = ctx().mes;
    const rows = (d.data || []).filter((r) => r.proyecto !== 'total').map((r) => (mes
      ? { proyecto: r.proyecto, nombre: r.nombre, rec: r.rec_mes_cop, inv: r.inv_mes_cop, roas: r.roas_mes }
      : { proyecto: r.proyecto, nombre: r.nombre, rec: r.recaudado_cop, inv: r.inversion_cop, roas: r.roas }))
      .filter((r) => r.rec || r.inv);
    if (!rows.length) { mensaje(el, 'Sin recaudo ni inversión en este mes.'); return; }
    const W = Math.max(300, el.clientWidth), grupo = 54, H = rows.length * grupo + 24;
    const svg = svgNS(el, W, H, 'Recaudado e inversión por lanzamiento, con su ROAS');
    const probe = svg.append('text');
    const left = Math.min(W * 0.32, d3.max(rows, (r) => { probe.text(CORTO[r.proyecto]); return probe.node().getComputedTextLength(); }) + 12);
    probe.attr('class', 'cdi-lbl').text('$999,9 M · 9,99x');
    const right = probe.node().getComputedTextLength() + 12;
    probe.remove();
    const max = d3.max(rows, (r) => Math.max(r.rec, r.inv)) || 1;
    const x = d3.scaleLinear().domain([0, max]).range([left, W - right]);
    const tip = tooltip(el);
    rows.forEach((r, i) => {
      const y0 = 8 + i * grupo;
      svg.append('text').attr('x', left - 8).attr('y', y0 + 19).attr('text-anchor', 'end').text(CORTO[r.proyecto]);
      svg.append('rect').attr('x', left).attr('y', y0 + 4).attr('height', 16).attr('rx', 2).attr('width', Math.max(1, x(r.rec) - left)).style('fill', PAL.ing)
        .on('mousemove', (ev) => tip.show(ev, [r.nombre, 'Recaudado ' + FMT.cop(r.rec)])).on('mouseleave', () => tip.hide());
      svg.append('rect').attr('x', left).attr('y', y0 + 22).attr('height', 16).attr('rx', 2).attr('width', Math.max(1, x(r.inv) - left)).style('fill', PAL.inv)
        .on('mousemove', (ev) => tip.show(ev, [r.nombre, 'Inversión ' + FMT.cop(r.inv)])).on('mouseleave', () => tip.hide());
      svg.append('text').attr('class', 'cdi-lbl').attr('x', x(Math.max(r.rec, r.inv)) + 6).attr('y', y0 + 25)
        .text(`${FMT.copc(r.rec)} · ${FMT.roas(r.roas)}`);
    });
  });

  // Recaudo por mes de pago, apilado por lanzamiento (consolidado)
  dash.draw('ch-mensual', (el) => {
    const d = dash.data('mensual');
    el.replaceChildren();
    if (estadoNoOk(el, d)) return;
    const rows = d.data || [];
    if (!rows.length) { mensaje(el, 'Sin recaudo registrado.'); return; }
    const sel = ctx().mes;
    const meses = [...new Set(rows.map((r) => r.mes))].sort();
    const tabla = meses.map((mm) => { const o = { mes: mm }; PROY.forEach((p) => { o[p] = 0; }); rows.filter((r) => r.mes === mm).forEach((r) => { o[r.proyecto] += r.cop; }); return o; });
    const tot = (o) => PROY.reduce((s, p) => s + o[p], 0);
    const series = d3.stack().keys(PROY)(tabla);
    const W = Math.max(300, el.clientWidth), H = 300, m = { t: 26, r: 8, b: 28, l: 64 };
    const svg = svgNS(el, W, H, 'Recaudo por mes de pago, apilado por lanzamiento');
    const x = d3.scaleBand().domain(meses).range([m.l, W - m.r]).padding(0.35);
    const y = d3.scaleLinear().domain([0, d3.max(tabla, tot) || 1]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('class', 'cdi-gridl').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => FMT.copc(v))).call((g) => g.select('.domain').remove());
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickFormat((mm) => nombreMes(mm)));
    const tip = tooltip(el);
    svg.selectAll('g.s').data(series).join('g').attr('class', 's').style('fill', (s, i) => PAL.proy[i % PAL.proy.length])
      .selectAll('rect').data((s) => s.map((pt) => Object.assign(pt, { key: s.key }))).join('rect')
      .attr('x', (pt) => x(pt.data.mes)).attr('width', x.bandwidth()).attr('y', (pt) => y(pt[1])).attr('height', (pt) => Math.max(0, y(pt[0]) - y(pt[1])))
      .style('opacity', (pt) => (!sel || pt.data.mes === sel ? 1 : 0.35))
      .on('mousemove', (ev, pt) => tip.show(ev, ['Recaudo de ' + nombreMes(pt.data.mes), NOMBRE[pt.key] + ': ' + FMT.cop(pt[1] - pt[0]), 'Total del mes: ' + FMT.cop(tot(pt.data))]))
      .on('mouseleave', () => tip.hide());
    svg.selectAll('text.t').data(tabla).join('text').attr('class', 'cdi-lbl').attr('text-anchor', 'middle')
      .attr('x', (o) => x(o.mes) + x.bandwidth() / 2).attr('y', (o) => y(tot(o)) - 7).text((o) => FMT.copc(tot(o)));
  });

  // Recaudo por mes + acumulado (lanzamiento)
  dash.draw('ch-mensual-proy', (el) => {
    const d = dash.data('mensual');
    el.replaceChildren();
    if (estadoNoOk(el, d)) return;
    const { p, mes: sel } = ctx();
    const m0 = new Map();
    (d.data || []).filter(delProy(p)).forEach((r) => { const o = m0.get(r.mes) || { mes: r.mes, cop: 0, pagos: 0 }; o.cop += r.cop; o.pagos += r.pagos; m0.set(r.mes, o); });
    const rows = [...m0.values()].sort((a, b) => (a.mes < b.mes ? -1 : 1));
    if (!rows.length) { mensaje(el, 'Sin recaudo registrado.'); return; }
    let acc = 0; rows.forEach((r) => { acc += r.cop; r.acum = acc; });
    const W = Math.max(300, el.clientWidth), H = 260, m = { t: 26, r: 70, b: 28, l: 64 };
    const svg = svgNS(el, W, H, 'Recaudo por mes y acumulado del lanzamiento');
    const x = d3.scaleBand().domain(rows.map((r) => r.mes)).range([m.l, W - m.r]).padding(0.35);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.cop) || 1]).nice().range([H - m.b, m.t]);
    const y2 = d3.scaleLinear().domain([0, acc || 1]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('class', 'cdi-gridl').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => FMT.copc(v))).call((g) => g.select('.domain').remove());
    svg.append('g').attr('transform', `translate(${W - m.r},0)`).call(d3.axisRight(y2).ticks(4).tickFormat((v) => FMT.copc(v))).call((g) => g.select('.domain').remove());
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickFormat((mm) => nombreMes(mm)));
    const tip = tooltip(el);
    svg.selectAll('rect.b').data(rows).join('rect').attr('class', 'b').attr('x', (r) => x(r.mes)).attr('width', x.bandwidth()).attr('y', (r) => y(r.cop)).attr('height', (r) => y(0) - y(r.cop)).attr('rx', 2)
      .style('fill', PAL.ing).style('opacity', (r) => (!sel || r.mes === sel ? 1 : 0.35))
      .on('mousemove', (ev, r) => tip.show(ev, ['Recaudo de ' + nombreMes(r.mes), FMT.cop(r.cop), `${r.pagos} pagos`, 'Acumulado: ' + FMT.cop(r.acum)])).on('mouseleave', () => tip.hide());
    svg.selectAll('text.t').data(rows).join('text').attr('class', 'cdi-lbl').attr('text-anchor', 'middle')
      .attr('x', (r) => x(r.mes) + x.bandwidth() / 2).attr('y', (r) => y(r.cop) - 7).text((r) => FMT.copc(r.cop));
    const line = d3.line().x((r) => x(r.mes) + x.bandwidth() / 2).y((r) => y2(r.acum));
    svg.append('path').datum(rows).attr('d', line).style('fill', 'none').style('stroke', PAL.acum).style('stroke-width', 2);
    svg.selectAll('circle.a').data(rows).join('circle').attr('class', 'a').attr('cx', (r) => x(r.mes) + x.bandwidth() / 2).attr('cy', (r) => y2(r.acum)).attr('r', 4).style('fill', PAL.acum);
  });

  // Barras por día + acumulado (proyecto)
  dash.draw('ch-diario-proy', (el) => {
    const d = dash.data('diario');
    el.replaceChildren();
    if (estadoNoOk(el, d)) return;
    const p = dash.params().proyecto || 'total';
    const m0 = new Map();
    (d.data || []).filter((r) => p === 'total' || r.proyecto === p).forEach((r) => { const o = m0.get(r.fecha) || { fecha: r.fecha, cop: 0, pagos: 0 }; o.cop += r.cop; o.pagos += r.pagos; m0.set(r.fecha, o); });
    const rows = [...m0.values()].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    if (!rows.length) { mensaje(el, 'Sin recaudo en el periodo elegido.'); return; }
    let acc = 0; rows.forEach((r) => { acc += r.cop; r.acum = acc; });
    const W = Math.max(300, el.clientWidth), H = 280, m = { t: 12, r: 70, b: 28, l: 64 };
    const svg = svgNS(el, W, H, 'Recaudo por día y acumulado del periodo');
    const x = d3.scaleBand().domain(rows.map((r) => r.fecha)).range([m.l, W - m.r]).padding(0.2);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.cop) || 1]).nice().range([H - m.b, m.t]);
    const y2 = d3.scaleLinear().domain([0, acc || 1]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('class', 'cdi-gridl').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => FMT.copc(v))).call((g) => g.select('.domain').remove());
    svg.append('g').attr('transform', `translate(${W - m.r},0)`).call(d3.axisRight(y2).ticks(4).tickFormat((v) => FMT.copc(v))).call((g) => g.select('.domain').remove());
    const cada = Math.ceil(rows.length / Math.max(2, Math.floor((W - m.l - m.r) / 56)));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(rows.map((r) => r.fecha).filter((f, i) => i % cada === 0)).tickFormat((f) => f.slice(8) + '/' + f.slice(5, 7)));
    const tip = tooltip(el);
    svg.selectAll('rect.b').data(rows).join('rect').attr('class', 'b').attr('x', (r) => x(r.fecha)).attr('width', x.bandwidth()).attr('y', (r) => y(r.cop)).attr('height', (r) => y(0) - y(r.cop)).attr('rx', 2).style('fill', PAL.ing)
      .on('mousemove', (ev, r) => tip.show(ev, [FMT.fecha(r.fecha), 'Recaudado: ' + FMT.cop(r.cop), `${r.pagos} pagos`, 'Acumulado: ' + FMT.cop(r.acum)])).on('mouseleave', () => tip.hide());
    const line = d3.line().x((r) => x(r.fecha) + x.bandwidth() / 2).y((r) => y2(r.acum));
    svg.append('path').datum(rows).attr('d', line).style('fill', 'none').style('stroke', PAL.acum).style('stroke-width', 2);
    const ult = rows[rows.length - 1];
    svg.append('circle').attr('cx', x(ult.fecha) + x.bandwidth() / 2).attr('cy', y2(ult.acum)).attr('r', 4).style('fill', PAL.acum);
  });

  // ---------- tablas ----------
  function celda(tr, txt, cls) { const td = document.createElement('td'); if (cls) td.className = cls; td.textContent = txt; tr.appendChild(td); return td; }
  function filaMensaje(tb, cols, txt) { const tr = document.createElement('tr'); const td = celda(tr, txt); td.colSpan = cols; td.className = 'cdi-empty'; tb.replaceChildren(tr); }

  const colsComparativo = (meses) => [
    ['Ventas', (r) => FMT.int(r.ventas)], ['Vendido', (r) => FMT.cop(r.bruto_cop)], ['Recaudado', (r) => FMT.cop(r.recaudado_cop)],
    ['Pendiente', (r) => FMT.cop(r.pendiente_cop)], ['% recaudo', (r) => FMT.pct(r.pct_recaudo)],
    ...meses.map((mm) => ['Recaudo ' + nombreMes(mm).slice(0, 3), (r) => FMT.cop(r['rec_' + mm])]),
    ['Inversión', (r) => FMT.cop(r.inversion_cop)], ['ROAS', (r) => FMT.roas(r.roas)], ['Recaudado − inversión', (r) => FMT.cop(r.margen_cop)],
  ];
  dash.draw('th-comparativo', (tr) => {
    const d = dash.data('resumen');
    if (d.status !== 'ok' || !d.data.length) return;
    const ths = [['Lanzamiento', ''], ...colsComparativo(d.data[0].meses).map(([t]) => [t, 'n'])].map(([t, c]) => { const th = document.createElement('th'); th.textContent = t; if (c) th.className = c; th.scope = 'col'; return th; });
    tr.replaceChildren(...ths);
  });
  dash.draw('tb-comparativo', (tb) => {
    const d = dash.data('resumen');
    if (d.status === 'loading') return;
    if (d.status !== 'ok') { filaMensaje(tb, 12, 'No se pudo calcular el comparativo.'); return; }
    const cols = colsComparativo(d.data[0].meses);
    const mejor = Math.max(...d.data.filter((r) => r.proyecto !== 'total' && r.roas !== null).map((r) => r.roas));
    tb.replaceChildren(...d.data.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = r.proyecto;
      if (r.proyecto === 'total') tr.className = 'cdi-total'; else { tr.className = 'cdi-click'; tr.tabIndex = 0; tr.addEventListener('click', () => abrir(r.proyecto)); tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') abrir(r.proyecto); }); }
      celda(tr, r.nombre);
      cols.forEach(([t, f]) => {
        const td = celda(tr, f(r), 'n');
        if (t === 'ROAS' && r.proyecto !== 'total' && r.roas === mejor) td.classList.add('cdi-good');
        if (t === 'Recaudado − inversión') td.classList.add(r.margen_cop >= 0 ? 'cdi-good' : 'cdi-badv');
      });
      return tr;
    }));
  });

  dash.draw('tb-fuentes', (tb) => {
    const d = dash.data('fuentes_calc');
    if (d.status === 'loading') return;
    if (d.status !== 'ok') { filaMensaje(tb, 8, 'No se pudo cargar el informe por fuente.'); return; }
    if (!d.data.length) { filaMensaje(tb, 8, 'Aún no hay informe por fuente de este mes.'); return; }
    tb.replaceChildren(...d.data.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = encodeURIComponent(r.fuente);
      celda(tr, r.fuente); celda(tr, r.tipo); celda(tr, r.inversion_cop ? FMT.cop(r.inversion_cop) : '—', 'n'); celda(tr, r.recaudo_cop ? FMT.cop(r.recaudo_cop) : '—', 'n');
      celda(tr, r.roas === null ? '—' : FMT.roas(r.roas), 'n'); celda(tr, FMT.int(r.ventas), 'n'); celda(tr, FMT.pct(r.participacion), 'n');
      const td = celda(tr, ''); const pill = document.createElement('span'); pill.className = 'cdi-pill ' + (r.etapa === 'Finalizado' ? 'ok' : r.etapa === 'En proceso' ? 'warn' : 'ok'); pill.textContent = r.etapa; td.appendChild(pill);
      return tr;
    }));
  });

  const PILL = { Incluida: 'ok', Pendiente: 'warn', Duplicada: 'bad', 'Devolución': 'bad', 'Sin soporte': 'bad', Prueba: 'bad' };
  const LIMITE_DETALLE = 100;
  function filasDetalle(ventas) {
    const prm = dash.params();
    const p = prm.proyecto || 'total', est = prm.estado || 'Incluida';
    const mes = prm.mes && prm.mes !== 'todo' ? prm.mes : null;
    const pasa = (r) => (est === 'Todas' ? true : est === 'Excluidas' ? EXCL.includes(r.estado) : est === 'Saldo' ? r.estado === 'Incluida' && Number(r.saldo) > 0 : r.estado === est);
    return ventas.filter((r) => delProy(p)(r) && enMes(mes)(r) && pasa(r))
      .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
  }
  dash.draw('tb-detalle', (tb) => {
    const d = dash.data('ventas');
    if (d.status === 'loading') return;
    if (d.status !== 'ok') { filaMensaje(tb, 15, 'No se pudo cargar el detalle de ventas.'); return; }
    let rows = filasDetalle(d.data);
    if (!rows.length) { filaMensaje(tb, 15, 'No hay ventas con estos filtros.'); return; }
    if (dash.params().filas !== 'todas') rows = rows.slice(0, LIMITE_DETALLE);
    tb.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = r.id;
      celda(tr, r.id); celda(tr, FMT.fecha(r.fecha)); celda(tr, CORTO[r.proyecto] || r.proyecto); celda(tr, r.cliente || '—');
      celda(tr, r.closer || '—'); celda(tr, r.setter || '—'); celda(tr, r.producto || '—');
      celda(tr, r.tipo_pago ? r.tipo_pago + (r.cuotas ? ` (${r.cuotas})` : '') : '—'); celda(tr, r.moneda || '—');
      celda(tr, money(r.pactado, r.moneda), 'n'); celda(tr, money(r.cobrado, r.moneda), 'n'); celda(tr, money(r.saldo, r.moneda), 'n');
      celda(tr, r.medio || '—');
      const td = celda(tr, ''); const pill = document.createElement('span'); pill.className = 'cdi-pill ' + (PILL[r.estado] || ''); pill.textContent = r.estado; td.appendChild(pill);
      celda(tr, r.nota || '', 'wrap');
      return tr;
    }));
  });

  dash.draw('det-n', (el) => {
    const d = dash.data('ventas');
    if (d.status !== 'ok') { el.textContent = '—'; return; }
    el.textContent = FMT.int(filasDetalle(d.data).length);
  });

  const LIMITE_PAGOS = 100;
  function filasPagos(pagos) {
    const { p, mes } = ctx();
    return pagosOk(pagos).filter(delProy(p)).filter(enMes(mes)).sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
  }
  dash.draw('tb-pagos', (tb) => {
    const d = dash.data('pagos');
    if (d.status === 'loading') return;
    if (d.status !== 'ok') { filaMensaje(tb, 10, 'No se pudieron cargar los pagos.'); return; }
    const { aCop, prm } = ctx();
    let rows = filasPagos(d.data);
    if (!rows.length) { filaMensaje(tb, 10, 'No hay pagos en este periodo.'); return; }
    if (prm.filasPag !== 'todas') rows = rows.slice(0, LIMITE_PAGOS);
    tb.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      celda(tr, FMT.fecha(r.fecha)); celda(tr, r.id); celda(tr, r.fecha_venta ? FMT.fecha(r.fecha_venta) : 'oct o antes');
      celda(tr, CORTO[r.proyecto] || r.proyecto); celda(tr, r.cliente || '—'); celda(tr, r.closer || '—'); celda(tr, r.medio || '—'); celda(tr, r.moneda);
      celda(tr, money(r.valor, r.moneda), 'n'); celda(tr, FMT.cop(aCop(r.valor, r.moneda)), 'n');
      return tr;
    }));
  });
  dash.draw('pag-n', (el) => {
    const d = dash.data('pagos');
    el.textContent = d.status === 'ok' ? FMT.int(filasPagos(d.data).length) : '—';
  });

  dash.draw('tit-comparativo', (el) => { const { mes } = ctx(); el.textContent = mes ? 'Recaudo e inversión de ' + nombreMes(mes) + ' por lanzamiento' : 'Recaudo e inversión por lanzamiento'; });
  dash.draw('tit-fuentes', (el) => { const { mes } = ctx(); el.textContent = 'VSL por fuente' + (mes ? ' · ' + nombreMes(mes) : ' · todos los meses'); });

  dash.draw('vista-titulo', (el) => {
    const { p, mes } = ctx();
    el.textContent = p === 'total'
      ? 'Consolidado ' + (mes ? nombreMes(mes) : 'general')
      : NOMBRE[p] + (mes ? ' / ' + nombreMes(mes) : '');
  });

  dash.draw('tb-inversiones', (tb) => {
    const d = dash.data('inversiones');
    if (d.status === 'loading') return;
    if (d.status !== 'ok') { filaMensaje(tb, 7, 'No se pudo cargar la inversión.'); return; }
    const trm = ctx().trm;
    const rows = d.data.filter((r) => PROY.includes(r.proyecto)).sort((a, b) => PROY.indexOf(a.proyecto) - PROY.indexOf(b.proyecto) || (a.fecha < b.fecha ? -1 : 1));
    if (!rows.length) { filaMensaje(tb, 7, 'Aún no hay inversión registrada. Usa el formulario de abajo para agregar la primera.'); return; }
    tb.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = r.proyecto;
      const cop = r.moneda === 'USD' ? Number(r.monto) * trm : Number(r.monto);
      celda(tr, NOMBRE[r.proyecto] || r.proyecto); celda(tr, FMT.fecha(r.fecha)); celda(tr, r.moneda);
      celda(tr, money(r.monto, r.moneda), 'n'); celda(tr, FMT.cop(cop), 'n'); celda(tr, FMT.usd(cop / trm), 'n'); celda(tr, r.nota || '', 'wrap');
      return tr;
    }));
  });

  // ---------- controles (fuera de los dibujos: solo escuchan y ajustan valores) ----------
  const enlace = () => { const { p, mes } = ctx(); try { dash.setLink(p + (mes ? '-' + mes : '')); } catch (e) { /* sin enlace */ } };
  function abrir(p) { dash.setParams({ proyecto: p, filas: null, filasPag: null }); enlace(); }
  function elegirMes(m) { dash.setParams({ mes: m, filas: null, filasPag: null }); enlace(); }
  document.querySelectorAll('.cdi-tab').forEach((b) => b.addEventListener('click', () => abrir(b.getAttribute('data-proy'))));
  const navMeses = document.querySelector('#meses');
  if (navMeses) navMeses.addEventListener('click', (ev) => { const b = ev.target.closest('.cdi-mes'); if (b) elegirMes(b.getAttribute('data-mes')); });
  document.querySelectorAll('#f-estado').forEach((el) => el.addEventListener('change', () => dash.setParams({ estado: el.value, filas: null })));
  document.querySelectorAll('#btn-ver-todas').forEach((el) => el.addEventListener('click', () => dash.setParams({ filas: 'todas' })));
  document.querySelectorAll('#btn-ver-menos').forEach((el) => el.addEventListener('click', () => dash.setParams({ filas: null })));
  document.querySelectorAll('#btn-pagos-todas').forEach((el) => el.addEventListener('click', () => dash.setParams({ filasPag: 'todas' })));
  document.querySelectorAll('#btn-pagos-menos').forEach((el) => el.addEventListener('click', () => dash.setParams({ filasPag: null })));

  // Botones de mes: uno por cada mes con pagos registrados (enero aparecerá solo)
  function botonesMes(meses) {
    if (!navMeses || navMeses.dataset.meses === meses.join(',')) return;
    navMeses.dataset.meses = meses.join(',');
    navMeses.querySelectorAll('.cdi-mes:not([data-mes="todo"])').forEach((b) => b.remove());
    meses.forEach((mm) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cdi-mes'; b.setAttribute('data-mes', mm); b.setAttribute('aria-pressed', 'false');
      b.textContent = 'Recaudo ' + nombreMes(mm);
      navMeses.appendChild(b);
    });
  }

  // Si cambian el enlace a mano (#oct-2026-11), abre esa vista sin recargar
  window.addEventListener('hashchange', () => {
    const [p, ...r] = (location.hash || '').slice(1).split('-');
    const mm = r.join('-');
    const cur = ctx();
    const np = PROY.includes(p) ? p : 'total', nm = /^\d{4}-\d{2}$/.test(mm) ? mm : 'todo';
    if (np !== cur.p || nm !== (cur.mes || 'todo')) dash.setParams({ proyecto: np, mes: nm, filas: null, filasPag: null });
  });

  // Sincroniza la vista con lo elegido
  dash.onData(() => {
    const { prm, p, mes } = ctx();
    const res = dash.data('resumen');
    if (res.status === 'ok' && res.data.length) {
      botonesMes(res.data[0].meses);
      // en un lanzamiento, solo los meses en que ese lanzamiento recibió dinero
      const fila = res.data.find((r) => r.proyecto === p);
      document.querySelectorAll('.cdi-mes').forEach((b) => {
        const mm = b.getAttribute('data-mes');
        b.hidden = mm !== 'todo' && mm !== mes && fila && !fila['n_' + mm];
      });
    }
    document.querySelectorAll('#consolidado').forEach((s) => { s.hidden = p !== 'total'; });
    document.querySelectorAll('#proyecto').forEach((s) => { s.hidden = p === 'total'; });
    document.querySelectorAll('.cdi-solo-vsl').forEach((s) => { s.hidden = p !== 'vsl'; });
    document.querySelectorAll('.cdi-no-vsl').forEach((s) => { s.hidden = p === 'vsl'; });
    document.querySelectorAll('.cdi-solo-todo').forEach((s) => { s.hidden = !!mes; });
    document.querySelectorAll('.cdi-solo-mes').forEach((s) => { s.hidden = !mes; });
    document.querySelectorAll('.cdi-tab').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-proy') === p)));
    document.querySelectorAll('.cdi-mes').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-mes') === (mes || 'todo'))));
    const ven = dash.data('ventas');
    const total = ven.status === 'ok' ? filasDetalle(ven.data).length : 0;
    const todas = prm.filas === 'todas';
    document.querySelectorAll('#btn-ver-todas').forEach((b) => { b.hidden = todas || total <= LIMITE_DETALLE; });
    document.querySelectorAll('#btn-ver-menos').forEach((b) => { b.hidden = !todas || total <= LIMITE_DETALLE; });
    const pag = dash.data('pagos');
    const totalPag = pag.status === 'ok' ? filasPagos(pag.data).length : 0;
    const todosPag = prm.filasPag === 'todas';
    document.querySelectorAll('#btn-pagos-todas').forEach((b) => { b.hidden = todosPag || totalPag <= LIMITE_PAGOS; });
    document.querySelectorAll('#btn-pagos-menos').forEach((b) => { b.hidden = !todosPag || totalPag <= LIMITE_PAGOS; });
    document.querySelectorAll('#f-estado').forEach((e) => { if (document.activeElement !== e) e.value = prm.estado || 'Incluida'; });
    document.querySelectorAll('.cdi-sw-ing').forEach((e) => { e.style.background = PAL.ing; });
    document.querySelectorAll('.cdi-sw-inv').forEach((e) => { e.style.background = PAL.inv; });
    document.querySelectorAll('.cdi-sw-acum').forEach((e) => { e.style.background = PAL.acum; });
    PROY.forEach((id, i) => document.querySelectorAll('.cdi-sw-p' + i).forEach((e) => { e.style.background = PAL.proy[i % PAL.proy.length]; }));
  });
})();
