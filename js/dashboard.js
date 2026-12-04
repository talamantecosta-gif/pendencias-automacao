/* Dashboard das manutenções da automação: histórico da planilha PENDENCIAS DE CAMPO (publicado pelo PC do COA).
   Gráficos próprios em HTML/SVG (sem biblioteca), filtros cruzados: tocar num item filtra o resto. */
(async function () {
  'use strict';
  const P = window.Painel, { $, esc, aviso } = P;
  await P.exigirLogin();
  P.menuUsuario($('#btnUsuario'));

  let H;
  try { H = await P.lerCifrado('dados/dashboard.enc'); }
  catch (e) { $('#resumo').textContent = 'O Dashboard aparece depois da próxima atualização do PC do COA (troca de turno ou Sincronizar).'; $('.grade').hidden = $('.kpis').hidden = $('.filtros-dash').hidden = true; return; }

  // ---------- dados ----------
  const DIC = H.dic;
  const R = H.r.map(x => ({ ab: x[0], bx: x[1], m: x[2], c: x[3], t: x[4], e: x[5], f: x[6], fr: x[7], o: x[8], ha: x[9] ?? null, hf: x[10] ?? null }));
  // MTBF / MTTR: só conta o que é falha (instalação, retirada, projetos, checklist e oportunidades não são falhas)
  const NAO_FALHA = /^(Instalação de equipamentos|Retirada de equipamentos|Retorno de equipamentos|Projetos|Checklist|Oportunidade)/;
  const falha = r => !NAO_FALHA.test(DIC.c[r.c]);
  const tAb = r => r.ab * 1440 + (r.ha ?? 0), tFim = r => r.bx * 1440 + (r.hf ?? r.ha ?? 0); // minutos
  // MTBF (dias) de um conjunto de aberturas: por frota, (última − primeira) ÷ (nº de falhas − 1); somado entre frotas
  function mtbf(lista) {
    const g = new Map(); lista.forEach(r => { if (r.ab != null && falha(r)) { const a = g.get(r.fr) || []; a.push(tAb(r)); g.set(r.fr, a); } });
    let soma = 0, int = 0, frotas = 0;
    g.forEach(v => { if (v.length < 2) return; v.sort((a, b) => a - b); soma += v[v.length - 1] - v[0]; int += v.length - 1; frotas++; });
    return int ? { dias: soma / int / 1440, frotas, int } : null;
  }
  // MTTR (horas): da abertura até a baixa, só falhas resolvidas
  function mttr(lista) {
    const v = lista.filter(r => r.ab != null && r.bx != null && falha(r)).map(r => tFim(r) - tAb(r)).filter(x => x >= 0);
    return v.length ? { h: v.reduce((s, x) => s + x, 0) / v.length / 60, n: v.length } : null;
  }
  const fmtDur = h => h == null ? '–' : h < 48 ? nf(h, 1) + ' h' : nf(h / 24, 1) + ' dias';
  const HOJE = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  const diaDeIso = s => Math.floor(Date.parse(s + 'T00:00:00Z') / 864e5);
  const isoDe = d => new Date(d * 864e5).toISOString().slice(0, 10);
  const dataBR = d => { const x = new Date(d * 864e5); return `${P.p2(x.getUTCDate())}/${P.p2(x.getUTCMonth() + 1)}/${x.getUTCFullYear()}`; };
  const SAFRA = diaDeIso(H.safraInicio || '2026-04-01');
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const nf = (v, d = 0) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const horas = min => min >= 600 ? nf(min / 60) + ' h' : min >= 60 ? nf(min / 60, 1) + ' h' : nf(min) + ' min';

  // cores: cada classe tem sempre a mesma cor (ordem fixa pelo total geral); 8ª em diante = cinza "outras"
  const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'], OUTRAS = '#a7b2ab';
  const contaClasse = DIC.c.map(() => 0); R.forEach(r => { if (r.bx != null) contaClasse[r.c]++; });
  const ordemClasse = DIC.c.map((_, i) => i).sort((a, b) => contaClasse[b] - contaClasse[a]);
  const corDe = c => { const i = ordemClasse.indexOf(c); return i < SERIES.length ? SERIES[i] : OUTRAS; };
  const textoSobre = hex => { const n = parseInt(hex.slice(1), 16), l = (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; return l > .6 ? '#10231a' : '#fff'; };

  // ---------- filtros ----------
  const F = { per: 'safra', de: SAFRA, ate: HOJE, c: null, t: null, e: null, f: null, fr: null, o: null };
  const DIMS = { c: 'Classe', t: 'Técnico', e: 'Equipamento', f: 'Frente', fr: 'Frota', o: 'Ocorrência' };
  const rotulo = (k, v) => k === 'fr' ? v : DIC[k][v];
  const bate = (r, ign) => { for (const k in DIMS) if (k !== ign && F[k] != null && r[k] !== F[k]) return false; return true; };
  const feitas = ign => R.filter(r => r.bx != null && r.bx >= F.de && r.bx <= F.ate && bate(r, ign));
  function periodo(p) {
    F.per = p;
    if (p === 'safra') { F.de = SAFRA; F.ate = HOJE; }
    else if (p === 'mes') { const d = new Date(HOJE * 864e5); F.de = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 864e5); F.ate = HOJE; }
    else if (p === '30') { F.de = HOJE - 29; F.ate = HOJE; }
    else if (p === 'tudo') { F.de = Math.min(...R.map(r => r.bx ?? r.ab)); F.ate = HOJE; }
  }
  function preencherSelects() {
    const base = R.filter(r => r.bx != null);
    for (const [id, k] of [['#fc', 'c'], ['#ft', 't'], ['#fe', 'e'], ['#ff', 'f']]) {
      const n = DIC[k].map(() => 0); base.forEach(r => n[r[k]]++);
      const ops = DIC[k].map((v, i) => [i, v, n[i]]).filter(x => x[2]).sort((a, b) => b[2] - a[2]);
      $(id).innerHTML = `<option value="">Todos</option>` + ops.map(([i, v, q]) => `<option value="${i}">${esc(v)} (${nf(q)})</option>`).join('');
      $(id).onchange = () => { F[k] = $(id).value === '' ? null : +$(id).value; desenhar(); };
    }
  }
  function alternar(k, v) { F[k] = F[k] === v ? null : v; desenhar(); }

  // ---------- tooltip + toque (1º toque mostra, 2º toque filtra) ----------
  const tt = $('#tt'); let tipAlvo = null, armado = null, ultimoPonteiro = 'mouse';
  function mostrarTip(el, x, y) { tipAlvo = el; tt.innerHTML = el.dataset.tip; tt.hidden = false; posTip(x, y); }
  function posTip(x, y) {
    const w = tt.offsetWidth, h = tt.offsetHeight;
    tt.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px';
    tt.style.top = (y - h - 14 < 8 ? y + 18 : y - h - 14) + 'px';
  }
  const esconderTip = () => { tt.hidden = true; tipAlvo = null; };
  document.addEventListener('pointerdown', e => { ultimoPonteiro = e.pointerType; }, true);
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest('[data-tip]');
    if (!el) return tipAlvo && esconderTip();
    if (el !== tipAlvo) mostrarTip(el, e.clientX, e.clientY); else posTip(e.clientX, e.clientY);
  });
  document.addEventListener('scroll', () => { if (ultimoPonteiro !== 'mouse') { esconderTip(); armado = null; } }, { passive: true });
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el) { if (!e.target.closest('.tt')) { esconderTip(); armado = null; } return; }
    if (ultimoPonteiro !== 'mouse' && el.dataset.tip && armado !== el) { armado = el; const b = el.getBoundingClientRect(); mostrarTip(el, b.left + b.width / 2, b.top); return; }
    armado = null; esconderTip();
    const [k, v] = el.dataset.act.split(':');
    if (k === 'per') { const [a, b] = v.split('-').map(Number); F.per = 'livre'; F.de = a; F.ate = b; desenhar(); }
    else if (k === 'ce') { const [c, eq] = v.split('-').map(Number); F.c = F.c === c && F.e === eq ? null : c; F.e = F.c == null ? null : eq; desenhar(); }
    else if (k === 'rm') { F[v] = null; desenhar(); }
    else if (k === 'limpar') { for (const d in DIMS) F[d] = null; periodo('safra'); desenhar(); }
    else alternar(k, k === 'fr' ? v : +v);
  });

  // ---------- componentes ----------
  const animar = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proximoQuadro = f => requestAnimationFrame(() => requestAnimationFrame(f));

  // barras horizontais (com chave: o que já existe muda de tamanho suavemente)
  function barras(el, itens, { sel = null, max } = {}) {
    max = max || Math.max(1, ...itens.map(i => i.total ?? i.v));
    const velhas = new Map([...el.children].map(n => [n.dataset.k, n]));
    const frag = document.createDocumentFragment();
    itens.forEach(it => {
      let n = velhas.get(String(it.k));
      if (!n) { n = document.createElement('div'); n.className = 'hb-l novo'; n.dataset.k = it.k; n.innerHTML = '<span class="hb-n"></span><div class="hb-t"><div class="hb-b"></div></div><span class="hb-v"></span>'; }
      velhas.delete(String(it.k));
      n.dataset.act = it.act; n.dataset.tip = it.tip;
      n.classList.toggle('apagado', sel != null && String(sel) !== String(it.selK ?? it.k));
      n.querySelector('.hb-n').textContent = it.nome;
      n.querySelector('.hb-v').textContent = it.txt;
      const b = n.querySelector('.hb-b'), segs = it.segs || [{ v: it.v, cor: it.cor }];
      if (b.children.length !== segs.length) b.innerHTML = segs.map(() => '<i></i>').join('');
      segs.forEach((s, i) => { b.children[i].style.background = s.cor; b.children[i].style.flexGrow = s.v; });
      const pct = ((it.total ?? it.v) / max * 100).toFixed(2) + '%';
      if (n.classList.contains('novo')) { b.style.width = '0%'; proximoQuadro(() => { n.classList.remove('novo'); b.style.width = pct; }); } else b.style.width = pct;
      frag.appendChild(n);
    });
    el.innerHTML = ''; el.appendChild(frag);
    if (!itens.length) el.innerHTML = '<p class="vazio-g">Nada no filtro</p>';
  }

  // colunas verticais simples (faixas)
  function colunas(el, itens, cores) {
    const max = Math.max(1, ...itens.map(i => i.v)), tot = itens.reduce((s, i) => s + i.v, 0) || 1;
    if (el.children.length !== itens.length || !el.querySelector('.cl')) {
      el.innerHTML = itens.map(() => `<div class="cl"><span class="cl-v"></span><div class="cl-t"><div class="cl-b" style="height:0"></div></div><span class="cl-n"></span></div>`).join('');
    }
    itens.forEach((it, i) => {
      const n = el.children[i], b = n.querySelector('.cl-b');
      n.dataset.tip = `<b>${esc(it.nome)}</b>${nf(it.v)} (${nf(it.v / tot * 100)}%)`;
      n.querySelector('.cl-v').textContent = nf(it.v);
      n.querySelector('.cl-n').textContent = it.nome;
      b.style.background = Array.isArray(cores) ? cores[i] : cores;
      proximoQuadro(() => { b.style.height = (it.v / max * 100).toFixed(2) + '%'; });
    });
  }

  // contador animado dos indicadores
  function contar(el, alvo, fmt) {
    const de = +el.dataset.v || 0; el.dataset.v = alvo;
    if (!animar || de === alvo) { el.textContent = fmt(alvo); return; }
    const t0 = performance.now(), dur = 650;
    const passo = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(de + (alvo - de) * e); if (p < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  }

  // ---------- partes do dashboard ----------
  function kpis(L) {
    const comT = L.filter(r => r.m != null), min = comT.reduce((s, r) => s + r.m, 0);
    const comAb = L.filter(r => r.ab != null), mesmo = comAb.filter(r => r.bx === r.ab).length;
    const aberturas = R.filter(r => r.ab != null && r.ab >= F.de && r.ab <= F.ate && bate(r)), MB = mtbf(aberturas), MR = mttr(L);
    const abertas = R.filter(r => r.bx == null && bate(r));
    const maisVelha = abertas.reduce((m, r) => r.ab != null ? Math.max(m, HOJE - r.ab) : m, 0);
    // comparação com o período anterior de mesmo tamanho
    const span = F.ate - F.de + 1, ant = R.filter(r => r.bx != null && r.bx >= F.de - span && r.bx < F.de && bate(r));
    const varia = (a, b) => !b || F.per === 'tudo' ? '' : `${a >= b ? '▲' : '▼'} ${nf(Math.abs(a / b - 1) * 100)}% vs período anterior`;
    const minAnt = ant.reduce((s, r) => s + (r.m || 0), 0);
    const K = [
      ['Manutenções feitas', L.length, v => nf(v), varia(L.length, ant.length)],
      ['Horas de atendimento', min / 60, v => nf(v) + ' h', varia(min, minAnt)],
      ['Tempo médio', comT.length ? min / comT.length : 0, v => nf(v) + ' min', `${nf(comT.length / (L.length || 1) * 100)}% com tempo informado`],
      ['MTTR · tempo até resolver', MR ? MR.h : 0, v => MR ? fmtDur(v) : '–', MR ? `${nf(mesmo / (comAb.length || 1) * 100)}% resolvidas no mesmo dia` : 'sem falhas resolvidas'],
      ['MTBF · tempo entre falhas', MB ? MB.dias : 0, v => MB ? nf(v, 1) + ' dias' : '–', MB ? (F.fr != null ? `frota ${F.fr}: ${nf(MB.int + 1)} falhas no período` : `média de ${nf(MB.frotas)} frotas com 2+ falhas`) : 'precisa de 2+ falhas na mesma frota'],
      ['Pendentes agora', abertas.length, v => nf(v), abertas.length ? `a mais antiga há ${nf(maisVelha)} dia(s)` : 'nenhuma em aberto']
    ];
    const el = $('#kpis');
    if (!el.children.length) el.innerHTML = K.map(() => '<div class="kpi"><span class="kpi-n"></span><b class="kpi-v">0</b><small class="kpi-s"></small></div>').join('');
    K.forEach(([nome, v, fmt, sub], i) => { const c = el.children[i]; c.querySelector('.kpi-n').textContent = nome; c.querySelector('.kpi-s').textContent = sub; contar(c.querySelector('.kpi-v'), v, fmt); });
  }

  function evolucao() {
    const span = F.ate - F.de + 1, modo = span <= 35 ? 'dia' : span <= 120 ? 'semana' : 'mes';
    const chave = d => { if (modo === 'dia') return d; if (modo === 'semana') return d - ((new Date(d * 864e5).getUTCDay() + 6) % 7);
      const x = new Date(d * 864e5); return Math.floor(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), 1) / 864e5); };
    const fimDe = k => { if (modo === 'dia') return k; if (modo === 'semana') return k + 6; const x = new Date(k * 864e5); return Math.floor(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 1) / 864e5) - 1; };
    const bk = []; for (let k = chave(F.de); k <= F.ate; k = fimDe(k) + 1) bk.push({ k, fim: fimDe(k), feitas: 0, abertas: 0, min: 0 });
    const pos = new Map(bk.map((b, i) => [b.k, i]));
    R.forEach(r => {
      if (!bate(r)) return;
      if (r.bx != null && r.bx >= F.de && r.bx <= F.ate) { const b = bk[pos.get(chave(r.bx))]; if (b) { b.feitas++; b.min += r.m || 0; } }
      if (r.ab != null && r.ab >= F.de && r.ab <= F.ate) { const b = bk[pos.get(chave(r.ab))]; if (b) b.abertas++; }
    });
    const nome = b => { const x = new Date(b.k * 864e5); return modo === 'mes' ? `${MESES[x.getUTCMonth()]}/${String(x.getUTCFullYear()).slice(2)}` : `${P.p2(x.getUTCDate())}/${P.p2(x.getUTCMonth() + 1)}`; };
    $('#evoSub').textContent = `Pendências abertas e manutenções feitas por ${modo === 'mes' ? 'mês' : modo}`;
    const max = Math.max(1, ...bk.map(b => Math.max(b.feitas, b.abertas))), passo = Math.pow(10, Math.floor(Math.log10(max))), topo = Math.ceil(max / passo) * passo;
    const salto = Math.ceil(bk.length / (innerWidth < 700 ? 6 : 12));
    const el = $('#evo'), n = bk.length;
    const pts = bk.map((b, i) => `${((i + .5) / n * 100).toFixed(2)},${(100 - b.abertas / topo * 100).toFixed(2)}`).join(' ');
    el.innerHTML = `<div class="evo-y">${[1, .5, 0].map(f => `<span style="top:${(1 - f) * 100}%">${nf(topo * f)}</span>`).join('')}</div>
      <div class="evo-area">${[0, .5].map(f => `<i class="grade-l" style="top:${f * 100}%"></i>`).join('')}
        <div class="evo-cols">${bk.map((b, i) => `<div class="evo-c" data-act="per:${b.k}-${Math.min(b.fim, F.ate)}" data-tip="${esc(`<b>${modo === 'mes' ? nome(b) : dataBR(b.k) + (modo === 'semana' ? ' a ' + dataBR(Math.min(b.fim, F.ate)) : '')}</b>Feitas: ${nf(b.feitas)}<br>Abertas: ${nf(b.abertas)}<br>Horas: ${horas(b.min)}<br><em>toque para ver só este período</em>`)}"><div class="evo-b" style="--h:${(b.feitas / topo * 100).toFixed(2)}%"></div><span class="evo-x">${i % salto === 0 ? nome(b) : ''}</span></div>`).join('')}</div>
        <svg class="evo-l" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts}" vector-effect="non-scaling-stroke" pathLength="1"/></svg>
      </div>`;
    proximoQuadro(() => el.classList.add('pronto')); el.classList.remove('pronto');
  }

  function porClasse() {
    const L = feitas('c'), g = new Map();
    L.forEach(r => { const x = g.get(r.c) || { n: 0, min: 0, nt: 0, d: 0, nd: 0 }; x.n++; if (r.m != null) { x.min += r.m; x.nt++; } if (r.ab != null) { x.d += r.bx - r.ab; x.nd++; } g.set(r.c, x); });
    const it = [...g].map(([c, x]) => ({ k: c, act: 'c:' + c, nome: DIC.c[c], v: x.min / 60, cor: corDe(c), txt: `${horas(x.min)} · ${nf(x.n)}`,
      tip: `<b>${esc(DIC.c[c])}</b>${nf(x.n)} manutenções<br>${horas(x.min)} de atendimento<br>Tempo médio: ${x.nt ? nf(x.min / x.nt) + ' min' : '-'}<br>Dias até a baixa: ${x.nd ? nf(x.d / x.nd, 1) : '-'}` }))
      .sort((a, b) => b.v - a.v || b.txt.localeCompare(a.txt));
    barras($('#classes'), it, { sel: F.c });
  }

  function mosaico() {
    const L = feitas('o'), g = new Map();
    L.forEach(r => { const x = g.get(r.o) || { n: 0, min: 0, c: new Map() }; x.n++; x.min += r.m || 0; x.c.set(r.c, (x.c.get(r.c) || 0) + 1); g.set(r.o, x); });
    let it = [...g].map(([o, x]) => ({ o, ...x, cl: [...x.c].sort((a, b) => b[1] - a[1])[0][0], v: x.min || x.n * 5 })).sort((a, b) => b.v - a.v);
    const totV = it.reduce((s, x) => s + x.v, 0) || 1; it = it.slice(0, 18);
    const parte = it.reduce((s, x) => s + x.v, 0) / totV * 100;
    $('#tmSub').textContent = `As ${it.length} ocorrências${F.c != null ? ' de ' + DIC.c[F.c] : ''} que mais tomaram tempo (${nf(parte)}% das horas)`;
    const el = $('#tm'), W = el.clientWidth, Hh = el.clientHeight, tot = it.reduce((s, x) => s + x.v, 0);
    // squarified treemap
    const ret = [], fila = it.map(x => ({ ...x, a: x.v / (tot || 1) * W * Hh }));
    let x0 = 0, y0 = 0, w = W, h = Hh;
    const pior = (lin, lado) => { const s = lin.reduce((t, r) => t + r.a, 0), mx = Math.max(...lin.map(r => r.a)), mn = Math.min(...lin.map(r => r.a)); return Math.max(lado * lado * mx / (s * s), s * s / (lado * lado * mn)); };
    while (fila.length) {
      const lado = Math.min(w, h), lin = [fila.shift()];
      while (fila.length && pior([...lin, fila[0]], lado) <= pior(lin, lado)) lin.push(fila.shift());
      const s = lin.reduce((t, r) => t + r.a, 0), esp = s / lado; let o = 0;
      lin.forEach(r => { const comp = r.a / esp; ret.push(w >= h ? { r, x: x0, y: y0 + o, w: esp, h: comp } : { r, x: x0 + o, y: y0, w: comp, h: esp }); o += comp; });
      if (w >= h) { x0 += esp; w -= esp; } else { y0 += esp; h -= esp; }
    }
    const velhas = new Map([...el.children].map(n => [n.dataset.k, n]));
    el.innerHTML = '';
    ret.forEach(({ r, x, y, w: cw, h: ch }) => {
      const k = String(r.o); let n = velhas.get(k);
      const cor = r.cl === -1 ? '#dfe7e2' : corDe(r.cl), nome = r.o === -1 ? `Outras ${nf(r.outras)} ocorrências` : DIC.o[r.o];
      if (!n) { n = document.createElement('div'); n.className = 'tm-c'; n.dataset.k = k; n.style.cssText = `left:${x + cw / 2}px;top:${y + ch / 2}px;width:0;height:0`; }
      n.style.background = cor; n.style.color = textoSobre(cor);
      n.dataset.tip = `<b>${esc(nome)}</b>${r.cl >= 0 ? esc(DIC.c[r.cl]) + '<br>' : ''}${nf(r.n)} manutenções · ${horas(r.min)}`;
      if (r.o !== -1) n.dataset.act = 'o:' + r.o; else delete n.dataset.act;
      n.classList.toggle('apagado', F.o != null && F.o !== r.o);
      n.innerHTML = cw > 70 && ch > 34 ? `<span>${esc(nome)}</span><small>${horas(r.min)}</small>` : '';
      el.appendChild(n);
      proximoQuadro(() => { n.style.left = x + 'px'; n.style.top = y + 'px'; n.style.width = Math.max(0, cw - 2) + 'px'; n.style.height = Math.max(0, ch - 2) + 'px'; });
    });
    if (!ret.length) el.innerHTML = '<p class="vazio-g">Nada no filtro</p>';
    legendaClasses($('#tmLeg'), it.filter(x => x.cl >= 0).map(x => x.cl));
  }

  function legendaClasses(el, usadas) {
    const set = [...new Set(usadas)].sort((a, b) => ordemClasse.indexOf(a) - ordemClasse.indexOf(b));
    const vis = set.filter(c => corDe(c) !== OUTRAS), temOutras = set.some(c => corDe(c) === OUTRAS);
    el.innerHTML = vis.map(c => `<span><i style="background:${corDe(c)}"></i>${esc(DIC.c[c])}</span>`).join('') + (temOutras ? `<span><i style="background:${OUTRAS}"></i>Outras classes</span>` : '');
  }

  let metricaTec = 'h';
  $('#tecMetrica').onclick = e => { const b = e.target.closest('button'); if (!b) return; metricaTec = b.dataset.m;
    $('#tecMetrica').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); tecnicos(); };
  function tecnicos() {
    const L = feitas('t'), g = new Map();
    L.forEach(r => { const x = g.get(r.t) || { n: 0, min: 0, nt: 0, cl: new Map() }; x.n++; if (r.m != null) { x.min += r.m; x.nt++; }
      const v = metricaTec === 'h' ? (r.m || 0) / 60 : 1; x.cl.set(r.c, (x.cl.get(r.c) || 0) + v); g.set(r.t, x); });
    const it = [...g].map(([t, x]) => {
      const segs = [...x.cl].sort((a, b) => ordemClasse.indexOf(a[0]) - ordemClasse.indexOf(b[0])).map(([c, v]) => ({ v, cor: corDe(c), c }));
      const total = segs.reduce((s, z) => s + z.v, 0), top = [...x.cl].sort((a, b) => b[1] - a[1]).slice(0, 3);
      return { k: t, act: 't:' + t, nome: DIC.t[t], segs, total, txt: metricaTec === 'h' ? horas(x.min) : nf(x.n),
        tip: `<b>${esc(DIC.t[t])}</b>${nf(x.n)} manutenções · ${horas(x.min)}<br>Tempo médio: ${x.nt ? nf(x.min / x.nt) + ' min' : '-'}<br>${top.map(([c, v]) => `${esc(DIC.c[c])}: ${metricaTec === 'h' ? nf(v, 1) + ' h' : nf(v)}`).join('<br>')}` };
    }).filter(x => x.total > 0).sort((a, b) => b.total - a.total);
    barras($('#tecs'), it, { sel: F.t });
    legendaClasses($('#tecLeg'), it.flatMap(x => x.segs.map(s => s.c)));
  }

  function calor() {
    const L = feitas(), nc = new Map(), ne = new Map(), cel = new Map();
    L.forEach(r => { nc.set(r.c, (nc.get(r.c) || 0) + 1); ne.set(r.e, (ne.get(r.e) || 0) + 1); cel.set(r.c + '-' + r.e, (cel.get(r.c + '-' + r.e) || 0) + 1); });
    const cs = [...nc].sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]), es = [...ne].sort((a, b) => b[1] - a[1]).slice(0, 7).map(x => x[0]);
    const max = Math.max(1, ...cs.flatMap(c => es.map(e => cel.get(c + '-' + e) || 0)));
    const RAMPA = ['#e3f3e9', '#bfe3cd', '#8fcfa9', '#58b47f', '#2b8f5a', '#0b5d3b'];
    const el = $('#hm');
    if (!cs.length) { el.innerHTML = '<p class="vazio-g">Nada no filtro</p>'; return; }
    el.style.setProperty('--n', es.length);
    el.innerHTML = `<span></span>${es.map(e => `<span class="hm-x" title="${esc(DIC.e[e])}">${esc(DIC.e[e])}</span>`).join('')}` + cs.map(c => `<span class="hm-y">${esc(DIC.c[c])}</span>` + es.map(e => {
      const v = cel.get(c + '-' + e) || 0, cor = v ? RAMPA[Math.min(5, Math.floor(v / max * 5.999))] : '#f4f8f5';
      return `<i class="hm-c" data-act="ce:${c}-${e}" data-tip="${esc(`<b>${esc(DIC.c[c])}</b>${esc(DIC.e[e])}: ${nf(v)} manutenções`)}" style="background:${cor};color:${textoSobre(cor)}">${v ? nf(v) : ''}</i>`;
    }).join('')).join('');
  }

  function frotas() {
    const L = feitas('fr'), g = new Map();
    L.forEach(r => { const x = g.get(r.fr) || { n: 0, min: 0, e: new Map(), c: new Map() }; x.n++; x.min += r.m || 0; x.e.set(r.e, (x.e.get(r.e) || 0) + 1); x.c.set(r.c, (x.c.get(r.c) || 0) + 1); g.set(r.fr, x); });
    const top = m => [...m].sort((a, b) => b[1] - a[1])[0][0];
    const it = [...g].sort((a, b) => b[1].n - a[1].n).slice(0, 10).map(([fr, x]) => ({ k: fr, act: 'fr:' + fr, nome: `${fr} · ${DIC.e[top(x.e)]}`, v: x.n, cor: '#0e7049',
      txt: (() => { const mb = mtbf(R.filter(r => r.fr === fr && r.ab != null && r.ab >= F.de && r.ab <= F.ate && bate(r, 'fr'))); return mb ? `${nf(x.n)} · ${nf(mb.dias, 1)} d` : nf(x.n); })(),
      tip: `<b>Frota ${esc(fr)}</b>${esc(DIC.e[top(x.e)])}<br>${nf(x.n)} manutenções · ${horas(x.min)}<br>Mais comum: ${esc(DIC.c[top(x.c)])}<br>MTBF: ${(m => m ? nf(m.dias, 1) + ' dias' : '–')(mtbf(R.filter(r => r.fr === fr && r.ab != null && r.ab >= F.de && r.ab <= F.ate && bate(r, 'fr'))))} · MTTR: ${(m => m ? fmtDur(m.h) : '–')(mttr(L.filter(r => r.fr === fr)))}` }));
    barras($('#frotas'), it, { sel: F.fr });
  }

  function frentes() {
    const L = feitas('f'), g = new Map();
    L.forEach(r => { const x = g.get(r.f) || { n: 0, min: 0 }; x.n++; x.min += r.m || 0; g.set(r.f, x); });
    const it = [...g].sort((a, b) => b[1].n - a[1].n).slice(0, 10).map(([f, x]) => ({ k: f, act: 'f:' + f, nome: DIC.f[f], v: x.n, cor: '#1fa463', txt: nf(x.n),
      tip: `<b>${esc(DIC.f[f])}</b>${nf(x.n)} manutenções · ${horas(x.min)}` }));
    barras($('#frentes'), it, { sel: F.f });
  }

  function confiabilidade() {
    const ab = R.filter(r => r.ab != null && r.ab >= F.de && r.ab <= F.ate && bate(r, 'e') && falha(r)), L = feitas('e');
    const tipos = new Map(); ab.forEach(r => tipos.set(r.e, (tipos.get(r.e) || 0) + 1));
    const it = [...tipos].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([e, n]) => {
      const mb = mtbf(ab.filter(r => r.e === e)), mr = mttr(L.filter(r => r.e === e));
      return mb ? { k: e, act: 'e:' + e, nome: DIC.e[e], v: mb.dias, cor: '#0e7049', txt: `${nf(mb.dias, 1)} d · MTTR ${fmtDur(mr && mr.h)}`,
        tip: `<b>${esc(DIC.e[e])}</b>${nf(n)} falhas no período (${nf(mb.frotas)} frotas com 2+)<br>MTBF: ${nf(mb.dias, 1)} dias entre falhas<br>MTTR: ${fmtDur(mr && mr.h)} até resolver` } : null;
    }).filter(Boolean).sort((a, b) => a.v - b.v);
    barras($('#confi'), it, { sel: F.e });
  }

  function faixas(L) {
    const dur = [['Até 10 min', m => m <= 10], ['11–30 min', m => m <= 30], ['31–60 min', m => m <= 60], ['1–2 h', m => m <= 120], ['Mais de 2 h', () => true]];
    const cd = dur.map(([nome]) => ({ nome, v: 0 }));
    L.forEach(r => { if (r.m != null) cd[dur.findIndex(([, f]) => f(r.m))].v++; });
    colunas($('#dur'), cd, '#1fa463');
    const ld = [['Mesmo dia', d => d === 0], ['1 dia', d => d === 1], ['2–3', d => d <= 3], ['4–7', d => d <= 7], ['8–15', d => d <= 15], ['+15 dias', () => true]];
    const cl = ld.map(([nome]) => ({ nome, v: 0 }));
    L.forEach(r => { if (r.ab != null) cl[ld.findIndex(([, f]) => f(r.bx - r.ab))].v++; });
    colunas($('#lead'), cl, '#0e7049');
    const id = [['0–1 dia', d => d <= 1], ['2–3', d => d <= 3], ['4–7', d => d <= 7], ['8–15', d => d <= 15], ['+15 dias', () => true]];
    const ci = id.map(([nome]) => ({ nome, v: 0 }));
    R.forEach(r => { if (r.bx == null && r.ab != null && bate(r)) ci[id.findIndex(([, f]) => f(HOJE - r.ab))].v++; });
    colunas($('#idade'), ci, ['#f2c36b', '#e6a640', '#d9952b', '#b87418', '#8a520c']);
  }

  function tabela(L) {
    const ord = [...L].sort((a, b) => b.bx - a.bx), mostra = ord.slice(0, 80);
    $('#tabSub').textContent = L.length > 80 ? `As 80 mais recentes de ${nf(L.length)}. Exporte para ver todas.` : `${nf(L.length)} manutenção(ões)`;
    $('#linhas').innerHTML = mostra.map(r => `<tr><td data-l="Baixa">${dataBR(r.bx)}</td><td data-l="Frota">${esc(r.fr)}</td><td data-l="Equipamento">${esc(DIC.e[r.e])}</td><td data-l="Classe"><i class="pt" style="background:${corDe(r.c)}"></i>${esc(DIC.c[r.c])}</td><td data-l="Ocorrência">${esc(DIC.o[r.o])}</td><td data-l="Técnico">${esc(DIC.t[r.t])}</td><td data-l="Tempo">${r.m != null ? horas(r.m) : '-'}</td></tr>`).join('')
      || '<tr><td colspan="7" class="vazio">Nada no filtro</td></tr>';
    $('#btnExcel').onclick = () => exportar(ord);
  }
  async function exportar(L) {
    if (!window.XLSX) await new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'vendor/xlsx.mini.min.js'; s.onload = ok; s.onerror = () => erro(new Error('não consegui carregar o exportador')); document.head.appendChild(s); }).catch(e => aviso(e.message, 'erro'));
    if (!window.XLSX) return;
    const ws = XLSX.utils.json_to_sheet(L.map(r => ({ 'Abertura': r.ab != null ? dataBR(r.ab) : '', 'Baixa': dataBR(r.bx), 'Dias até a baixa': r.ab != null ? r.bx - r.ab : '', 'Frota': r.fr,
      'Equipamento': DIC.e[r.e], 'Frente': DIC.f[r.f], 'Classe': DIC.c[r.c], 'Ocorrência': DIC.o[r.o], 'Técnico': DIC.t[r.t], 'Tempo (min)': r.m ?? '' })));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Manutenções');
    XLSX.writeFile(wb, `Dashboard automação ${isoDe(F.de)} a ${isoDe(F.ate)}.xlsx`);
  }

  function cabecalho(L) {
    document.querySelectorAll('[data-per]').forEach(b => b.setAttribute('aria-pressed', b.dataset.per === F.per));
    $('#de').value = isoDe(F.de); $('#ate').value = isoDe(F.ate);
    const nomePer = F.per === 'safra' ? `safra (desde ${dataBR(SAFRA)})` : `${dataBR(F.de)} a ${dataBR(F.ate)}`;
    $('#resumo').textContent = `${nf(L.length)} manutenções feitas · ${nomePer} · dados de ${new Date(H.geradoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`;
    for (const [id, k] of [['#fc', 'c'], ['#ft', 't'], ['#fe', 'e'], ['#ff', 'f']]) $(id).value = F[k] == null ? '' : F[k];
    const ativos = Object.keys(DIMS).filter(k => F[k] != null);
    $('#chips').innerHTML = ativos.map(k => `<button class="chip" data-act="rm:${k}" aria-label="Remover filtro ${DIMS[k]}">${DIMS[k]}: <b>${esc(rotulo(k, F[k]))}</b> ×</button>`).join('')
      + (ativos.length || F.per !== 'safra' ? '<button class="chip limpar" data-act="limpar">Limpar filtros</button>' : '');
  }

  function desenhar() {
    const L = feitas();
    cabecalho(L); kpis(L); evolucao(); confiabilidade(); porClasse(); mosaico(); tecnicos(); calor(); frotas(); frentes(); faixas(L); tabela(L);
  }

  // ---------- início ----------
  document.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { periodo(b.dataset.per); desenhar(); });
  const mudarData = () => { const a = $('#de').value, b = $('#ate').value; if (!a || !b) return; F.per = 'livre'; F.de = diaDeIso(a); F.ate = diaDeIso(b); if (F.de > F.ate) [F.de, F.ate] = [F.ate, F.de]; desenhar(); };
  $('#de').onchange = $('#ate').onchange = mudarData;
  let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { mosaico(); evolucao(); }, 200); });
  preencherSelects(); periodo('safra'); desenhar();
})();
