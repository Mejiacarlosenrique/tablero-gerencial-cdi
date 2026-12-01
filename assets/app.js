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

  // ---------- cálculos (se pueden revisar en Fuentes) ----------
  dash.calc('resumen', {
    title: 'Resumen por proyecto',
    description: 'Ventas, ingresos cobrados, inversión y ROAS (ingresos cobrados ÷ inversión) de cada proyecto, con la TRM y las fechas elegidas.',
    inputs: ['pagos', 'ventas', 'inversiones'],
    fn: (pagos, ventas, inversiones) => {
      const prm = dash.params();
      const trm = Number(prm.trm) || 3495.77;
      const desde = prm.desde || '0000-01-01', hasta = prm.hasta || '9999-12-31';
      const aCop = (v, m) => (m === 'USD' ? Number(v || 0) * trm : Number(v || 0));
      const enRango = (f) => f >= desde && f <= hasta;
      const nombres = { oct: 'Lanzamiento Octubre', mx: 'Lanzamiento México', bf: 'Black Friday', latam: 'Lanzamiento Latam', vsl: 'VSL High Ticket', total: 'Consolidado' };
      const excl = ['Duplicada', 'Devolución', 'Sin soporte', 'Prueba'];
      const filas = ['oct', 'mx', 'bf', 'latam', 'vsl'].map((id) => {
        const pg = pagos.filter((r) => r.proyecto === id && r.estado === 'Incluido' && enRango(r.fecha));
        const vt = ventas.filter((r) => r.proyecto === id && r.estado === 'Incluida' && enRango(r.fecha));
        const cobrado = pg.reduce((s, r) => s + aCop(r.valor, r.moneda), 0);
        const bruto = vt.reduce((s, r) => s + aCop(r.pactado, r.moneda), 0);
        const saldo = vt.reduce((s, r) => s + aCop(r.saldo, r.moneda), 0);
        const inversion = inversiones.filter((r) => r.proyecto === id).reduce((s, r) => s + aCop(r.monto, r.moneda), 0);
        const atribuido = cobrado;
        const clientes = new Set(vt.map((r) => String(r.cliente || r.id).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim())).size;
        const fechas = pg.map((r) => r.fecha).sort();
        return {
          proyecto: id, nombre: nombres[id], ventas: vt.length, clientes, pagos: pg.length,
          pendientes: ventas.filter((r) => r.proyecto === id && r.estado === 'Pendiente' && enRango(r.fecha)).length,
          excluidas: ventas.filter((r) => r.proyecto === id && excl.includes(r.estado) && enRango(r.fecha)).length,
          bruto_cop: bruto, cobrado_cop: cobrado, cobrado_usd: cobrado / trm, saldo_cop: saldo,
          atribuido_cop: atribuido, inversion_cop: inversion, inversion_usd: inversion / trm,
          roas_atribuido: inversion ? atribuido / inversion : null, roas_total: inversion ? cobrado / inversion : null,
          margen_cop: cobrado - inversion, ticket_cop: vt.length ? bruto / vt.length : null,
          inicio: fechas[0] || null, fin: fechas[fechas.length - 1] || null, trm,
        };
      });
      const suma = (k) => filas.reduce((s, r) => s + (Number(r[k]) || 0), 0);
      const t = { proyecto: 'total', nombre: nombres.total, trm };
      ['ventas', 'clientes', 'pagos', 'pendientes', 'excluidas', 'bruto_cop', 'cobrado_cop', 'saldo_cop', 'atribuido_cop', 'inversion_cop'].forEach((k) => { t[k] = suma(k); });
      t.cobrado_usd = t.cobrado_cop / trm; t.inversion_usd = t.inversion_cop / trm;
      t.roas_atribuido = t.inversion_cop ? t.atribuido_cop / t.inversion_cop : null;
      t.roas_total = t.inversion_cop ? t.cobrado_cop / t.inversion_cop : null;
      t.margen_cop = t.cobrado_cop - t.inversion_cop;
      t.ticket_cop = t.ventas ? t.bruto_cop / t.ventas : null;
      const ini = filas.map((r) => r.inicio).filter(Boolean).sort(), fin = filas.map((r) => r.fin).filter(Boolean).sort();
      t.inicio = ini[0] || null; t.fin = fin[fin.length - 1] || null;
      return [...filas, t];
    },
  });

  dash.calc('sel', {
    title: 'Proyecto elegido',
    description: 'La fila del resumen del proyecto que está abierto.',
    inputs: ['resumen'],
    fn: (resumen) => {
      const p = dash.params().proyecto || 'total';
      return (resumen || []).filter((r) => r.proyecto === p);
    },
  });

  dash.calc('destacados', {
    title: 'Proyectos destacados',
    description: 'Qué proyecto tuvo más ingresos, mejor ROAS, más inversión y más ingresos menos inversión.',
    inputs: ['resumen'],
    fn: (resumen) => {
      const filas = (resumen || []).filter((r) => r.proyecto !== 'total');
      const top = (k) => filas.filter((r) => r[k] !== null && r[k] !== undefined).sort((a, b) => b[k] - a[k])[0];
      return [['ingresos', 'cobrado_cop'], ['roas', 'roas_atribuido'], ['inversion', 'inversion_cop'], ['margen', 'margen_cop']].map(([criterio, k]) => {
        const r = top(k);
        return { criterio, proyecto: r ? r.proyecto : null, nombre: r ? r.nombre : null, valor: r ? r[k] : null };
      });
    },
  });

  dash.calc('diario', {
    title: 'Ingresos por día',
    description: 'Pagos incluidos sumados por día y proyecto, en pesos con la TRM elegida.',
    inputs: ['pagos'],
    fn: (pagos) => {
      const prm = dash.params();
      const trm = Number(prm.trm) || 3495.77;
      const desde = prm.desde || '0000-01-01', hasta = prm.hasta || '9999-12-31';
      const m = new Map();
      pagos.filter((r) => r.estado === 'Incluido' && r.fecha >= desde && r.fecha <= hasta).forEach((r) => {
        const k = r.fecha + '|' + r.proyecto;
        const v = r.moneda === 'USD' ? Number(r.valor) * trm : Number(r.valor);
        const o = m.get(k) || { fecha: r.fecha, proyecto: r.proyecto, pagos: 0, cop: 0 };
        o.pagos += 1; o.cop += v; m.set(k, o);
      });
      return [...m.values()].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
    },
  });

  dash.calc('medios', {
    title: 'Ingresos por medio de pago',
    description: 'Pagos incluidos del proyecto abierto, por medio de pago.',
    inputs: ['pagos'],
    fn: (pagos) => {
      const prm = dash.params();
      const trm = Number(prm.trm) || 3495.77;
      const p = prm.proyecto || 'total';
      const desde = prm.desde || '0000-01-01', hasta = prm.hasta || '9999-12-31';
      const m = new Map();
      pagos.filter((r) => r.estado === 'Incluido' && (p === 'total' || r.proyecto === p) && r.fecha >= desde && r.fecha <= hasta).forEach((r) => {
        const k = r.medio || 'Sin dato';
        const o = m.get(k) || { medio: k, pagos: 0, cop: 0 };
        o.pagos += 1;
        o.cop += r.moneda === 'USD' ? Number(r.valor) * trm : Number(r.valor);
        m.set(k, o);
      });
      return [...m.values()].sort((a, b) => b.cop - a.cop);
    },
  });
  dash.calc('closers', {
    title: 'Ingresos por closer',
    description: 'Pagos incluidos del proyecto abierto, por closer.',
    inputs: ['pagos'],
    fn: (pagos) => {
      const prm = dash.params();
      const trm = Number(prm.trm) || 3495.77;
      const p = prm.proyecto || 'total';
      const desde = prm.desde || '0000-01-01', hasta = prm.hasta || '9999-12-31';
      const m = new Map();
      pagos.filter((r) => r.estado === 'Incluido' && (p === 'total' || r.proyecto === p) && r.fecha >= desde && r.fecha <= hasta).forEach((r) => {
        const k = r.closer || 'Sin dato';
        const o = m.get(k) || { closer: k, pagos: 0, cop: 0 };
        o.pagos += 1;
        o.cop += r.moneda === 'USD' ? Number(r.valor) * trm : Number(r.valor);
        m.set(k, o);
      });
      return [...m.values()].sort((a, b) => b.cop - a.cop);
    },
  });
  dash.calc('setters', {
    title: 'Ingresos por setter',
    description: 'Pagos incluidos del proyecto abierto, por setter.',
    inputs: ['pagos'],
    fn: (pagos) => {
      const prm = dash.params();
      const trm = Number(prm.trm) || 3495.77;
      const p = prm.proyecto || 'total';
      const desde = prm.desde || '0000-01-01', hasta = prm.hasta || '9999-12-31';
      const m = new Map();
      pagos.filter((r) => r.estado === 'Incluido' && (p === 'total' || r.proyecto === p) && r.fecha >= desde && r.fecha <= hasta).forEach((r) => {
        const k = r.setter || 'Sin dato';
        const o = m.get(k) || { setter: k, pagos: 0, cop: 0 };
        o.pagos += 1;
        o.cop += r.moneda === 'USD' ? Number(r.valor) * trm : Number(r.valor);
        m.set(k, o);
      });
      return [...m.values()].sort((a, b) => b.cop - a.cop);
    },
  });

  dash.calc('productos', {
    title: 'Ventas por producto',
    description: 'Ventas brutas incluidas del proyecto abierto, por producto (GO o MAX).',
    inputs: ['ventas'],
    fn: (ventas) => {
      const prm = dash.params();
      const trm = Number(prm.trm) || 3495.77;
      const p = prm.proyecto || 'total';
      const desde = prm.desde || '0000-01-01', hasta = prm.hasta || '9999-12-31';
      const m = new Map();
      ventas.filter((r) => r.estado === 'Incluida' && (p === 'total' || r.proyecto === p) && r.fecha >= desde && r.fecha <= hasta).forEach((r) => {
        const k = r.producto || 'Sin dato';
        const o = m.get(k) || { producto: k, ventas: 0, cop: 0 };
        o.ventas += 1; o.cop += r.moneda === 'USD' ? Number(r.pactado || 0) * trm : Number(r.pactado || 0);
        m.set(k, o);
      });
      return [...m.values()].sort((a, b) => b.cop - a.cop);
    },
  });

  dash.calc('fuentes_calc', {
    title: 'VSL por fuente con ROAS',
    description: 'El informe por fuente de VSL con el ROAS y la participación de cada fuente en el recaudo.',
    inputs: ['fuentes'],
    fn: (fuentes) => {
      const total = fuentes.reduce((s, r) => s + (Number(r.recaudo_cop) || 0), 0);
      return fuentes.map((r) => {
        const inv = Number(r.inversion_cop) || 0, rec = Number(r.recaudo_cop) || 0;
        return { fuente: r.fuente, tipo: r.tipo, inversion_cop: inv, recaudo_cop: rec, roas: inv ? rec / inv : null, ventas: Number(r.ventas) || 0, participacion: total ? rec / total : null, etapa: r.etapa };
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
    if (!rows.length) { mensaje(el, 'Sin datos para el periodo elegido.'); return; }
    const W = Math.max(280, el.clientWidth), rowH = 30;
    const H = rows.length * rowH + 16;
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
  dash.draw('ch-medios', (el) => hbar(el, 'medios', 'medio', 'pagos', 'Ingresos por medio de pago'));
  dash.draw('ch-closers', (el) => hbar(el, 'closers', 'closer', 'pagos', 'Ingresos por closer'));
  dash.draw('ch-setters', (el) => hbar(el, 'setters', 'setter', 'pagos', 'Ingresos por setter'));
  dash.draw('ch-productos', (el) => hbar(el, 'productos', 'producto', 'ventas', 'Ventas brutas por producto'));

  // Comparativo ingresos vs inversión por proyecto
  dash.draw('ch-comparativo', (el) => {
    const d = dash.data('resumen');
    el.replaceChildren();
    if (estadoNoOk(el, d)) return;
    const rows = (d.data || []).filter((r) => r.proyecto !== 'total');
    const W = Math.max(300, el.clientWidth), grupo = 54, H = rows.length * grupo + 24;
    const svg = svgNS(el, W, H, 'Ingresos cobrados e inversión por proyecto, con su ROAS');
    const probe = svg.append('text');
    const left = Math.min(W * 0.32, d3.max(rows, (r) => { probe.text(CORTO[r.proyecto]); return probe.node().getComputedTextLength(); }) + 12);
    probe.attr('class', 'cdi-lbl').text('$999,9 M · 9,99x');
    const right = probe.node().getComputedTextLength() + 12;
    probe.remove();
    const max = d3.max(rows, (r) => Math.max(r.cobrado_cop, r.inversion_cop)) || 1;
    const x = d3.scaleLinear().domain([0, max]).range([left, W - right]);
    const tip = tooltip(el);
    rows.forEach((r, i) => {
      const y0 = 8 + i * grupo;
      svg.append('text').attr('x', left - 8).attr('y', y0 + 19).attr('text-anchor', 'end').text(CORTO[r.proyecto]);
      svg.append('rect').attr('x', left).attr('y', y0 + 4).attr('height', 16).attr('rx', 2).attr('width', Math.max(1, x(r.cobrado_cop) - left)).style('fill', PAL.ing)
        .on('mousemove', (ev) => tip.show(ev, [r.nombre, 'Ingresos cobrados ' + FMT.cop(r.cobrado_cop), FMT.usd(r.cobrado_usd)])).on('mouseleave', () => tip.hide());
      svg.append('rect').attr('x', left).attr('y', y0 + 22).attr('height', 16).attr('rx', 2).attr('width', Math.max(1, x(r.inversion_cop) - left)).style('fill', PAL.inv)
        .on('mousemove', (ev) => tip.show(ev, [r.nombre, 'Inversión ' + FMT.cop(r.inversion_cop), FMT.usd(r.inversion_usd)])).on('mouseleave', () => tip.hide());
      svg.append('text').attr('class', 'cdi-lbl').attr('x', x(Math.max(r.cobrado_cop, r.inversion_cop)) + 6).attr('y', y0 + 25)
        .text(`${FMT.copc(r.cobrado_cop)} · ${FMT.roas(r.roas_atribuido)}`);
    });
  });

  // Barras apiladas por día y proyecto (consolidado)
  dash.draw('ch-diario-todos', (el) => {
    const d = dash.data('diario');
    el.replaceChildren();
    if (estadoNoOk(el, d)) return;
    const rows = d.data || [];
    if (!rows.length) { mensaje(el, 'Sin ingresos en el periodo elegido.'); return; }
    const fechas = [...new Set(rows.map((r) => r.fecha))].sort();
    const tabla = fechas.map((f) => { const o = { fecha: f }; PROY.forEach((p) => { o[p] = 0; }); rows.filter((r) => r.fecha === f).forEach((r) => { o[r.proyecto] += r.cop; }); return o; });
    const series = d3.stack().keys(PROY)(tabla);
    const W = Math.max(300, el.clientWidth), H = 280, m = { t: 10, r: 8, b: 28, l: 64 };
    const svg = svgNS(el, W, H, 'Ingresos cobrados por día, apilados por proyecto');
    const x = d3.scaleBand().domain(fechas).range([m.l, W - m.r]).padding(0.15);
    const y = d3.scaleLinear().domain([0, d3.max(tabla, (o) => PROY.reduce((s, p) => s + o[p], 0)) || 1]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('class', 'cdi-gridl').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => FMT.copc(v))).call((g) => g.select('.domain').remove());
    const cada = Math.ceil(fechas.length / Math.max(2, Math.floor((W - m.l) / 56)));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(fechas.filter((f, i) => i % cada === 0)).tickFormat((f) => f.slice(8) + '/' + f.slice(5, 7)));
    const tip = tooltip(el);
    svg.selectAll('g.s').data(series).join('g').attr('class', 's').style('fill', (s, i) => PAL.proy[i % PAL.proy.length])
      .selectAll('rect').data((s) => s.map((p) => Object.assign(p, { key: s.key }))).join('rect')
      .attr('x', (p) => x(p.data.fecha)).attr('width', x.bandwidth()).attr('y', (p) => y(p[1])).attr('height', (p) => Math.max(0, y(p[0]) - y(p[1])))
      .on('mousemove', (ev, p) => tip.show(ev, [FMT.fecha(p.data.fecha), NOMBRE[p.key] + ': ' + FMT.cop(p[1] - p[0]), 'Total del día: ' + FMT.cop(PROY.reduce((s, k) => s + p.data[k], 0))]))
      .on('mouseleave', () => tip.hide());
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
    if (!rows.length) { mensaje(el, 'Sin ingresos en el periodo elegido.'); return; }
    let acc = 0; rows.forEach((r) => { acc += r.cop; r.acum = acc; });
    const W = Math.max(300, el.clientWidth), H = 280, m = { t: 12, r: 70, b: 28, l: 64 };
    const svg = svgNS(el, W, H, 'Ingresos cobrados por día y acumulado del proyecto');
    const x = d3.scaleBand().domain(rows.map((r) => r.fecha)).range([m.l, W - m.r]).padding(0.2);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.cop) || 1]).nice().range([H - m.b, m.t]);
    const y2 = d3.scaleLinear().domain([0, acc || 1]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('class', 'cdi-gridl').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => FMT.copc(v))).call((g) => g.select('.domain').remove());
    svg.append('g').attr('transform', `translate(${W - m.r},0)`).call(d3.axisRight(y2).ticks(4).tickFormat((v) => FMT.copc(v))).call((g) => g.select('.domain').remove());
    const cada = Math.ceil(rows.length / Math.max(2, Math.floor((W - m.l - m.r) / 56)));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(rows.map((r) => r.fecha).filter((f, i) => i % cada === 0)).tickFormat((f) => f.slice(8) + '/' + f.slice(5, 7)));
    const tip = tooltip(el);
    svg.selectAll('rect.b').data(rows).join('rect').attr('class', 'b').attr('x', (r) => x(r.fecha)).attr('width', x.bandwidth()).attr('y', (r) => y(r.cop)).attr('height', (r) => y(0) - y(r.cop)).attr('rx', 2).style('fill', PAL.ing)
      .on('mousemove', (ev, r) => tip.show(ev, [FMT.fecha(r.fecha), 'Cobrado: ' + FMT.cop(r.cop), `${r.pagos} pagos`, 'Acumulado: ' + FMT.cop(r.acum)])).on('mouseleave', () => tip.hide());
    const line = d3.line().x((r) => x(r.fecha) + x.bandwidth() / 2).y((r) => y2(r.acum));
    svg.append('path').datum(rows).attr('d', line).style('fill', 'none').style('stroke', PAL.acum).style('stroke-width', 2);
    const ult = rows[rows.length - 1];
    svg.append('circle').attr('cx', x(ult.fecha) + x.bandwidth() / 2).attr('cy', y2(ult.acum)).attr('r', 4).style('fill', PAL.acum);
  });

  // ---------- tablas ----------
  function celda(tr, txt, cls) { const td = document.createElement('td'); if (cls) td.className = cls; td.textContent = txt; tr.appendChild(td); return td; }
  function filaMensaje(tb, cols, txt) { const tr = document.createElement('tr'); const td = celda(tr, txt); td.colSpan = cols; td.className = 'cdi-empty'; tb.replaceChildren(tr); }

  dash.draw('tb-comparativo', (tb) => {
    const d = dash.data('resumen');
    if (d.status === 'loading') return;
    if (d.status !== 'ok') { filaMensaje(tb, 12, 'No se pudo calcular el comparativo.'); return; }
    const mejor = Math.max(...d.data.filter((r) => r.proyecto !== 'total' && r.roas_atribuido !== null).map((r) => r.roas_atribuido));
    tb.replaceChildren(...d.data.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = r.proyecto;
      if (r.proyecto === 'total') tr.className = 'cdi-total'; else { tr.className = 'cdi-click'; tr.tabIndex = 0; tr.addEventListener('click', () => abrir(r.proyecto)); tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') abrir(r.proyecto); }); }
      celda(tr, r.nombre); celda(tr, FMT.fecha(r.inicio)); celda(tr, FMT.fecha(r.fin));
      celda(tr, FMT.int(r.ventas), 'n'); celda(tr, FMT.int(r.clientes), 'n'); celda(tr, FMT.cop(r.bruto_cop), 'n');
      celda(tr, FMT.cop(r.cobrado_cop), 'n'); celda(tr, FMT.usd(r.cobrado_usd), 'n');
      celda(tr, FMT.cop(r.inversion_cop), 'n'); celda(tr, FMT.usd(r.inversion_usd), 'n');
      const tdR = celda(tr, FMT.roas(r.roas_atribuido), 'n'); if (r.proyecto !== 'total' && r.roas_atribuido === mejor) tdR.classList.add('cdi-good');
      const tdM = celda(tr, FMT.cop(r.margen_cop), 'n'); tdM.classList.add(r.margen_cop >= 0 ? 'cdi-good' : 'cdi-badv');
      return tr;
    }));
  });

  dash.draw('tb-fuentes', (tb) => {
    const d = dash.data('fuentes_calc');
    if (d.status === 'loading') return;
    if (d.status !== 'ok') { filaMensaje(tb, 8, 'No se pudo cargar el informe por fuente.'); return; }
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
    const desde = prm.desde || '0000-01-01', hasta = prm.hasta || '9999-12-31';
    const excl = ['Duplicada', 'Devolución', 'Sin soporte', 'Prueba'];
    return ventas.filter((r) => (p === 'total' || r.proyecto === p) && r.fecha >= desde && r.fecha <= hasta &&
      (est === 'Todas' || (est === 'Excluidas' ? excl.includes(r.estado) : r.estado === est)))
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

  dash.draw('tb-inversiones', (tb) => {
    const d = dash.data('inversiones');
    if (d.status === 'loading') return;
    if (d.status !== 'ok') { filaMensaje(tb, 7, 'No se pudo cargar la inversión.'); return; }
    const trm = Number(dash.params().trm) || 3495.77;
    const rows = PROY.map((id) => d.data.find((r) => r.proyecto === id)).filter(Boolean);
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
  function abrir(p) {
    dash.setParams({ proyecto: p, filas: null });
    try { dash.setLink(p); } catch (e) { /* sin enlace */ }
  }
  document.querySelectorAll('.cdi-tab').forEach((b) => b.addEventListener('click', () => abrir(b.getAttribute('data-proy'))));

  const valido = (el) => el.value && el.validity.valid;
  document.querySelectorAll('#f-desde').forEach((el) => el.addEventListener('change', () => { if (valido(el)) dash.setParams({ desde: el.value }); }));
  document.querySelectorAll('#f-hasta').forEach((el) => el.addEventListener('change', () => { if (valido(el)) dash.setParams({ hasta: el.value }); }));
  document.querySelectorAll('#f-trm').forEach((el) => el.addEventListener('change', () => { const v = Number(el.value); if (v >= 1000 && v <= 10000) dash.setParams({ trm: v }); }));
  document.querySelectorAll('#f-estado').forEach((el) => el.addEventListener('change', () => dash.setParams({ estado: el.value, filas: null })));
  document.querySelectorAll('#btn-ver-todas').forEach((el) => el.addEventListener('click', () => dash.setParams({ filas: 'todas' })));
  document.querySelectorAll('#btn-ver-menos').forEach((el) => el.addEventListener('click', () => dash.setParams({ filas: null })));
  document.querySelectorAll('#btn-reset').forEach((el) => el.addEventListener('click', () => { const p = dash.params().proyecto; dash.resetParams(); if (p) dash.setParams({ proyecto: p }); }));
  document.querySelectorAll('#btn-trm-oficial').forEach((el) => el.addEventListener('click', () => {
    const t = dash.data('trm');
    if (t.status === 'ok' && t.data.length) dash.setParams({ trm: Number(t.data[0].trm_cop) });
  }));

  // Formulario de inversión
  function cargarInversion() {
    const sel = document.querySelector('#i-proy');
    if (!sel) return;
    const d = dash.data('inversiones');
    const r = d.status === 'ok' ? d.data.find((x) => x.proyecto === sel.value) : null;
    document.querySelectorAll('#i-monto').forEach((e) => { e.value = r ? r.monto : ''; });
    document.querySelectorAll('#i-moneda').forEach((e) => { e.value = r ? r.moneda : 'COP'; });
    document.querySelectorAll('#i-fecha').forEach((e) => { e.value = r && r.fecha ? r.fecha : ''; });
    document.querySelectorAll('#i-nota').forEach((e) => { e.value = r && r.nota ? r.nota : ''; });
  }
  document.querySelectorAll('#i-proy').forEach((el) => el.addEventListener('change', cargarInversion));
  document.querySelectorAll('#form-inversion').forEach((form) => form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const q = (s) => form.querySelector(s);
    const proyecto = q('#i-proy').value, monto = Number(q('#i-monto').value);
    if (!PROY.includes(proyecto) || !(monto >= 0)) return;
    let ok = true;
    try {
      const db = await claude.use('db');
      await db.doc(`data/finanzas/inversiones/${proyecto}`).set({ proyecto, monto, moneda: q('#i-moneda').value === 'USD' ? 'USD' : 'COP', fecha: q('#i-fecha').value || '', nota: q('#i-nota').value || '' });
    } catch (e) { ok = false; }
    document.querySelectorAll('#inv-ok').forEach((p) => { p.hidden = !ok; });
    document.querySelectorAll('#inv-bad').forEach((p) => { p.hidden = ok; });
  }));

  // Sincroniza la vista con los filtros
  let primera = true;
  dash.onData(() => {
    const prm = dash.params();
    const p = prm.proyecto || 'total';
    document.querySelectorAll('#consolidado').forEach((s) => { s.hidden = p !== 'total'; });
    document.querySelectorAll('#proyecto').forEach((s) => { s.hidden = p === 'total'; });
    document.querySelectorAll('.cdi-solo-vsl').forEach((s) => { s.hidden = p !== 'vsl'; });
    document.querySelectorAll('.cdi-tab').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-proy') === p)));
    const ven = dash.data('ventas');
    const total = ven.status === 'ok' ? filasDetalle(ven.data).length : 0;
    const todas = prm.filas === 'todas';
    document.querySelectorAll('#btn-ver-todas').forEach((b) => { b.hidden = todas || total <= LIMITE_DETALLE; });
    document.querySelectorAll('#btn-ver-menos').forEach((b) => { b.hidden = !todas || total <= LIMITE_DETALLE; });
    const set = (sel, v) => document.querySelectorAll(sel).forEach((e) => { if (document.activeElement !== e && v !== undefined && v !== null) e.value = String(v); });
    set('#f-desde', prm.desde); set('#f-hasta', prm.hasta); set('#f-trm', prm.trm); set('#f-estado', prm.estado || 'Incluida');
    const raiz = document.querySelector('.cdi');
    if (raiz) { raiz.style.setProperty('--cdi-c-ing', PAL.ing); raiz.style.setProperty('--cdi-c-inv', PAL.inv); }
    document.querySelectorAll('.cdi-sw-ing').forEach((e) => { e.style.background = PAL.ing; });
    document.querySelectorAll('.cdi-sw-inv').forEach((e) => { e.style.background = PAL.inv; });
    document.querySelectorAll('.cdi-sw-acum').forEach((e) => { e.style.background = PAL.acum; });
    PROY.forEach((id, i) => document.querySelectorAll('.cdi-sw-p' + i).forEach((e) => { e.style.background = PAL.proy[i % PAL.proy.length]; }));
    if (primera && dash.data('inversiones').status === 'ok') { primera = false; cargarInversion(); }
  });

  // Abrir el proyecto del enlace (#vsl, #oct, ...)
  const h = (location.hash || '').slice(1);
  if (h && (PROY.includes(h) || h === 'total')) dash.setParams({ proyecto: h });
})();
