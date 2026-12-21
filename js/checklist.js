/* Vistoria dos equipamentos de automação.
   Separada dos apontamentos: vai criptografada pelo GitHub (pasta vistorias/) e o PC do COA guarda tudo no OneDrive
   (planilha + fotos + PDF a cada 50 vistorias) e limpa o GitHub. Funciona sem internet (fila no aparelho). */
(async function () {
  'use strict';
  const P = window.Painel, { $, esc, aviso } = P, C = window.Cripto, VS = window.Vistoria;
  const S = await P.exigirLogin();
  P.menuUsuario($('#btnUsuario'));
  const { COLABORADORES, FIELDS, CAMPOS, FOTOS } = VS;
  const numero = {}; CAMPOS.forEach((f, i) => numero[f.name] = i + 1);

  // ---------- banco no aparelho (fila + rascunho com as fotos) ----------
  const db = await new Promise((ok, erro) => {
    const r = indexedDB.open('PendenciasOfflineDB', 2);
    r.onupgradeneeded = () => { const d = r.result;
      if (!d.objectStoreNames.contains('fila')) d.createObjectStore('fila', { keyPath: 'localId', autoIncrement: true });
      if (!d.objectStoreNames.contains('rascunho')) d.createObjectStore('rascunho'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
  });
  const tx = (st, modo, fn) => new Promise((ok, erro) => { const t = db.transaction(st, modo), r = fn(t.objectStore(st)); t.oncomplete = () => ok(r && r.result); t.onerror = () => erro(t.error); });
  const fila = { todos: () => tx('fila', 'readonly', s => s.getAll()), por: x => tx('fila', 'readwrite', s => s.add(x)), tirar: id => tx('fila', 'readwrite', s => s.delete(id)) };
  const rasc = { ler: () => tx('rascunho', 'readonly', s => s.get('atual')), gravar: v => tx('rascunho', 'readwrite', s => s.put(v, 'atual')), limpar: () => tx('rascunho', 'readwrite', s => s.delete('atual')) };

  // ---------- formulário ----------
  const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${P.p2(d.getMonth() + 1)}-${P.p2(d.getDate())}`; };
  const agora = () => { const d = new Date(); return `${P.p2(d.getHours())}:${P.p2(d.getMinutes())}`; };
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const meuColaborador = () => { const t = norm(S.nome).split(/\s+/).filter(Boolean); return COLABORADORES.find(c => t.length && t.every(x => norm(c).split(/\s+/).includes(x))) || ''; };
  let V = {}, F = {}; // valores e fotos (Blob)
  const form = $('#formChk');

  function campoHtml(f) {
    const id = 'c_' + f.name, rot = `<span class="num">${numero[f.name]}.</span> ${esc(f.label)}<i class="obr" hidden> *</i>`;
    if (f.type === 'radio') return `<fieldset class="campo" data-c="${f.name}"><legend>${rot}</legend><div class="opcoes">${f.opts.map(o => `<label><input type="radio" name="${f.name}" value="${esc(o)}"><span>${esc(o)}</span></label>`).join('')}</div></fieldset>`;
    let ent;
    if (f.type === 'file') ent = `<div class="foto-campo"><label class="btn tirar"><input type="file" accept="image/*" capture="environment" data-foto="${f.name}" hidden>Tirar foto</label><span class="estado-foto">Sem foto</span></div>`;
    else if (f.type === 'select') ent = `<select id="${id}" name="${f.name}"><option value="">Escolha</option>${f.opts.map(o => `<option>${esc(o)}</option>`).join('')}</select>`;
    else if (f.type === 'textarea') ent = `<textarea id="${id}" name="${f.name}" rows="3"></textarea>`;
    else ent = `<input id="${id}" name="${f.name}" type="${f.type === 'number' ? 'text' : f.type}" ${f.type === 'number' ? 'inputmode="numeric" pattern="[0-9]*" list="frotas"' : f.mode ? `inputmode="${f.mode}"` : ''}>`;
    return `<div class="campo" data-c="${f.name}"><label for="${id}">${rot}</label>${ent}${f.dica ? `<small class="dica">${esc(f.dica)}</small>` : ''}<p class="erro-campo" hidden></p></div>`;
  }
  let html = '', aberta = false;
  FIELDS.forEach(f => { if (f.section) { html += (aberta ? '</section>' : '') + `<section class="secao"><h2>${esc(f.section)}</h2>`; aberta = true; } else html += campoHtml(f); });
  form.innerHTML = html + '</section><p class="erro-geral" id="erroGeral" hidden></p><div class="botoes-form"><button type="submit" class="btn primario" id="btnSalvar">Salvar vistoria</button><button type="button" class="btn" id="btnLimpar">Limpar</button></div>';

  const visivel = f => !f.showIf || (V[f.showIf[0]] === f.showIf[1] && visivel(CAMPOS.find(x => x.name === f.showIf[0])));
  const obrigatorio = f => visivel(f) && (f.obr === true || (f.obr === 'resolvida' && V.pendencia_resolvida === 'SIM'));
  function atualizar() {
    CAMPOS.forEach(f => { const el = form.querySelector(`[data-c="${f.name}"]`); el.hidden = !visivel(f); el.querySelector('.obr').hidden = !obrigatorio(f); });
    $('#progresso').textContent = progresso();
  }
  const preenchido = f => f.type === 'file' ? !!F[f.name] : String(V[f.name] ?? '').trim() !== '';
  function progresso() { const obr = CAMPOS.filter(obrigatorio), ok = obr.filter(preenchido).length; return `${ok} de ${obr.length} obrigatórias · ${Object.keys(F).length} foto(s)`; }

  function preencher() {
    CAMPOS.forEach(f => {
      if (f.type === 'file') { const est = form.querySelector(`[data-c="${f.name}"] .estado-foto`); mostrarFoto(f.name, est); return; }
      if (f.type === 'radio') form.querySelectorAll(`input[name="${f.name}"]`).forEach(r => r.checked = r.value === V[f.name]);
      else { const el = form.querySelector(`[name="${f.name}"]`); if (el) el.value = V[f.name] ?? ''; }
    });
    atualizar();
  }
  function mostrarFoto(nome, est) {
    const b = F[nome], cx = est.parentElement;
    cx.querySelector('img') && cx.querySelector('img').remove(); cx.querySelector('.tirar-x') && cx.querySelector('.tirar-x').remove();
    if (!b) { est.textContent = 'Sem foto'; est.className = 'estado-foto'; cx.querySelector('.tirar').lastChild.textContent = 'Tirar foto'; return; }
    est.textContent = `Pronta (${Math.round(b.size / 1024)} KB)`; est.className = 'estado-foto pronta';
    cx.querySelector('.tirar').lastChild.textContent = 'Trocar';
    const img = document.createElement('img'); img.src = URL.createObjectURL(b); img.alt = ''; cx.prepend(img);
    const x = document.createElement('button'); x.type = 'button'; x.className = 'tirar-x'; x.setAttribute('aria-label', 'Remover foto'); x.textContent = '×';
    x.onclick = () => { delete F[nome]; mostrarFoto(nome, est); salvarRascunho(); atualizar(); }; cx.appendChild(x);
  }
  // compressão: máx. 1024 px, JPEG 0,5
  const comprimir = arq => new Promise((ok, erro) => {
    const img = new Image(), u = URL.createObjectURL(arq);
    img.onload = () => { const e = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * e); c.height = Math.round(img.height * e); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(b => b ? ok(b) : erro(new Error('Não consegui processar a foto')), 'image/jpeg', 0.5); }; // ~50–80 KB, ainda dá para ler os seriais
    img.onerror = () => erro(new Error('Imagem inválida')); img.src = u;
  });

  let tRasc; const salvarRascunho = () => { clearTimeout(tRasc); tRasc = setTimeout(() => rasc.gravar({ V, F }).catch(() => {}), 400); };
  form.addEventListener('input', e => {
    const n = e.target.name; if (!n) return;
    V[n] = e.target.type === 'radio' ? (e.target.checked ? e.target.value : V[n]) : e.target.value;
    const c = e.target.closest('.campo'); if (c) { c.classList.remove('com-erro'); c.querySelector('.erro-campo') && (c.querySelector('.erro-campo').hidden = true); }
    atualizar(); salvarRascunho();
    if (n === 'frota') infoFrota();
  });
  form.addEventListener('change', async e => {
    const nome = e.target.dataset.foto; if (!nome || !e.target.files[0]) return;
    const est = e.target.closest('.foto-campo').querySelector('.estado-foto'); est.textContent = 'Processando…';
    try { F[nome] = await comprimir(e.target.files[0]); mostrarFoto(nome, est); e.target.closest('.campo').classList.remove('com-erro'); salvarRascunho(); atualizar(); }
    catch (err) { est.textContent = err.message; }
    e.target.value = '';
  });
  // frota: sugestões e tipo do equipamento (lista da frota que o painel já tem)
  let frotaInfo = {};
  P.lerCifrado('dados/pendencias.enc').then(d => {
    (d.frota || []).forEach(f => frotaInfo[f[0]] = f[1] + (f[2] ? ' · ' + f[2] : ''));
    $('#frotas').innerHTML = Object.keys(frotaInfo).sort().map(k => `<option value="${esc(k)}">${esc(frotaInfo[k])}</option>`).join('');
    infoFrota();
  }).catch(() => {});
  function infoFrota() {
    const c = form.querySelector('[data-c="frota"]'); let i = c.querySelector('.info-frota');
    if (!i) { i = document.createElement('small'); i.className = 'info-frota'; c.querySelector('input').after(i); }
    i.textContent = frotaInfo[String(V.frota || '').trim()] || '';
  }

  function novo(manter) {
    V = { data: hoje(), horario_inicio: agora(), colaborador: meuColaborador(), ...(manter || {}) }; F = {};
    preencher(); infoFrota();
  }
  $('#btnLimpar').onclick = async () => { if (await P.confirmar('Limpar a vistoria?', 'O que foi preenchido e as fotos desta vistoria serão apagados.', 'Limpar')) { await rasc.limpar(); novo(); window.scrollTo(0, 0); } };

  form.onsubmit = async e => {
    e.preventDefault();
    if (!V.horario_encerramento) { V.horario_encerramento = agora(); preencher(); }
    form.querySelectorAll('.com-erro').forEach(x => x.classList.remove('com-erro'));
    const faltam = CAMPOS.filter(f => obrigatorio(f) && !preenchido(f));
    if (faltam.length) {
      faltam.forEach(f => { const c = form.querySelector(`[data-c="${f.name}"]`); c.classList.add('com-erro'); const p = c.querySelector('.erro-campo'); if (p) { p.textContent = f.type === 'file' ? 'Tire a foto' : 'Preencha este campo'; p.hidden = false; } });
      $('#erroGeral').textContent = `Faltam ${faltam.length} item(ns) obrigatório(s), marcados em vermelho.`; $('#erroGeral').hidden = false;
      form.querySelector(`[data-c="${faltam[0].name}"]`).scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
    }
    $('#erroGeral').hidden = true;
    if (!/^\d+$/.test(String(V.frota).trim())) return aviso('Frota deve ter só números', 'erro');
    // só vai o que está visível; o resto vai vazio
    const payload = {};
    CAMPOS.forEach(f => { if (f.type === 'file') return; const v = visivel(f) ? String(V[f.name] ?? '').trim() : ''; payload[f.name] = v === '' ? null : v; });
    payload.frota = Number(payload.frota);
    const fotos = {}; FOTOS.forEach(f => { if (visivel(f) && F[f.name]) fotos[f.name] = F[f.name]; });
    const item = { uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), payload, fotos, salvoEm: new Date().toISOString(), usuario: S.nome };
    try { await fila.por(item); } catch (err) { return aviso('Não consegui salvar no aparelho: ' + err.message, 'erro', 6000); }
    await rasc.limpar(); novo(); window.scrollTo(0, 0); contarFila();
    if (navigator.onLine) { aviso('Vistoria salva. Enviando…'); sincronizar(); }
    else aviso('Sem internet: vistoria salva no aparelho. Ela é enviada quando o sinal voltar.', 'ok', 6000);
  };

  // ---------- fila e envio (GitHub, criptografado; um commit por vistoria) ----------
  let enviando = false;
  const dataUrl = b => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => erro(r.error); r.readAsDataURL(b); });
  const idDe = item => { const p = item.payload, t = String(p.data || '').replace(/-/g, '') + '-' + String(p.horario_inicio || '').replace(':', ''); return `${t}-${p.frota}-${item.uid.slice(-5)}`; };
  async function contarFila() { const n = (await fila.todos()).length; $('#nFila').textContent = n; $('#nFila').hidden = !n; if (aba === 'fila') desenharFila(); return n; }
  async function desenharFila() {
    const L = await fila.todos();
    $('#listaFila').innerHTML = L.length ? L.map(i => `<div class="item-fila"><div><b>Frota ${esc(i.payload.frota)}</b><small>${P.fmtDataHora(i.salvoEm)} · ${Object.keys(i.fotos).length} foto(s) · ${esc(i.usuario || '')}</small>${i.erro ? `<small class="erro-txt">${esc(i.erro)}</small>` : ''}</div><button class="btn perigo-borda" data-tirar="${i.localId}">Excluir</button></div>`).join('')
      : '<p class="vazio">Nenhuma vistoria esperando envio.</p>';
    $('#listaFila').querySelectorAll('[data-tirar]').forEach(b => b.onclick = async () => {
      if (await P.confirmar('Excluir esta vistoria?', 'Ela ainda não foi enviada e será apagada do aparelho, com as fotos.', 'Excluir')) { await fila.tirar(+b.dataset.tirar); contarFila(); }
    });
  }
  const RECENTES = 'chk-enviadas';
  const recentes = () => { try { return JSON.parse(localStorage.getItem(RECENTES)) || []; } catch (e) { return []; } };
  async function sincronizar() {
    if (enviando) return; if (!navigator.onLine) return aviso('Sem internet agora', 'erro');
    enviando = true; $('#btnSinc').disabled = true; $('#btnSinc').textContent = 'Enviando…';
    let ok = 0, falhas = 0;
    for (const item of await fila.todos()) {
      try {
        const id = idDe(item), arquivos = [], fotos = {};
        for (const [campo, blob] of Object.entries(item.fotos)) {
          const caminho = `vistorias/${id}/${campo}.enc`;
          arquivos.push({ caminho, conteudo: await C.cifrar(S.chave, { img: await dataUrl(blob) }) }); fotos[campo] = caminho;
        }
        const v = { ...item.payload, id, usuario: item.usuario || S.nome, salvoEm: item.salvoEm, enviadoEm: new Date().toISOString(), fotos };
        arquivos.push({ caminho: `vistorias/${id}.enc`, conteudo: await C.cifrar(S.chave, v) }); // mesmo caminho: reenviar não duplica
        await P.ghCommit(arquivos, `Vistoria frota ${v.frota} – ${v.usuario}`);
        await fila.tirar(item.localId); ok++;
        try { localStorage.setItem(RECENTES, JSON.stringify([v, ...recentes().filter(x => x.id !== id)].slice(0, 30))); } catch (e) {}
      } catch (err) { falhas++; await tx('fila', 'readwrite', s => s.put({ ...item, erro: err.message })); }
    }
    enviando = false; $('#btnSinc').disabled = false; $('#btnSinc').textContent = 'Sincronizar agora';
    await contarFila();
    if (ok) aviso(`${ok} vistoria(s) enviada(s).`, 'ok', 5000);
    if (falhas) aviso(`${falhas} não foram enviadas. Veja o motivo na Fila e tente de novo.`, 'erro', 7000);
    if (ok && aba === 'consultar') consultar();
  }
  $('#btnSinc').onclick = sincronizar;
  addEventListener('online', () => { rede(); fila.todos().then(L => L.length && sincronizar()); });
  addEventListener('offline', rede);
  function rede() { const on = navigator.onLine; $('#rede').textContent = on ? 'Online' : 'Offline'; $('#rede').className = 'rede ' + (on ? 'on' : 'off'); }

  // ---------- consultar (índice que o PC publica + as que este celular acabou de enviar) ----------
  let REG = [], infoIndice = '';
  async function consultar() {
    $('#listaReg').innerHTML = '<p class="vazio">Carregando…</p>';
    let ind = { vistorias: [] };
    try { ind = await P.lerCifrado('dados/vistorias.enc'); } catch (e) { /* PC ainda não publicou nenhuma */ }
    const ids = new Set((ind.vistorias || []).map(v => v.id));
    REG = [...(ind.vistorias || []), ...recentes().filter(v => !ids.has(v.id)).map(v => ({ ...v, recente: true }))]
      .sort((a, b) => String(b.data + b.horario_inicio).localeCompare(String(a.data + a.horario_inicio)));
    infoIndice = '';
    desenharReg();
  }
  const fmtData = d => VS.dataBR(d);
  const marca = (v, ok) => v ? `<span class="tag ${v === ok ? 'ok' : 'av'}">${esc(v)}</span>` : '';
  const filtrados = () => { const q = $('#buscaReg').value.trim(); return REG.filter(r => !q || String(r.frota).includes(q)); };
  function desenharReg() {
    const L = filtrados();
    $('#listaReg').innerHTML = L.length ? L.slice(0, 200).map(r => `<button class="item-reg" data-id="${esc(r.id)}"><div><b>Frota ${esc(r.frota)}</b><small>${fmtData(r.data)} ${esc(r.horario_inicio || '')} · ${esc(String(r.colaborador || '').replace(/^\d+\s*/, ''))}${r.pdf ? ' · no histórico' : ''}${r.recente ? ' · chegando ao PC' : ''}</small><small class="desc">${esc(r.descricao_pendencia || '')}</small></div>${marca(r.pendencia_resolvida === 'SIM' ? 'Resolvida' : r.pendencia_resolvida === 'NÃO' ? 'Não resolvida' : '', 'Resolvida')}</button>`).join('')
      : '<p class="vazio">Nenhuma vistoria encontrada.</p>';
    $('#listaReg').querySelectorAll('[data-id]').forEach(b => b.onclick = () => detalhe(REG.find(r => r.id === b.dataset.id)));
    $('#resumoReg').textContent = `${L.length} vistoria(s)${L.length > 200 ? ' (mostrando as 200 mais recentes)' : ''}${infoIndice}`;
  }
  $('#buscaReg').oninput = desenharReg;
  $('#btnAtualizarReg').onclick = consultar;
  async function detalhe(r) {
    const f = document.createElement('div'); f.className = 'fundo-janela'; f.style.zIndex = 2500;
    const linhas = []; let sec = '';
    FIELDS.forEach(x => { if (x.section) { sec = x.section; return; } const v = r[x.name]; if (x.type === 'file' || v == null || v === '' || !VS.visivel(x, r)) return;
      if (sec) { linhas.push(`<dt class="sec">${esc(sec)}</dt>`); sec = ''; } linhas.push(`<dt>${esc(x.label)}</dt><dd>${esc(x.name === 'data' ? fmtData(v) : v)}</dd>`); });
    const fotos = FOTOS.filter(x => r.fotos && r.fotos[x.name]);
    f.innerHTML = `<div class="janela larga" role="dialog" aria-modal="true"><header><div><h2>Frota ${esc(r.frota)}</h2><p>${fmtData(r.data)} · ${esc(r.colaborador || '')}${r.usuario ? ' · ' + esc(r.usuario) : ''}</p></div><button class="fechar" aria-label="Fechar">×</button></header>
      <div class="corpo"><div class="botoes"><button class="btn primario" data-pdf>Exportar PDF desta vistoria</button></div>
      ${r.pdf ? `<p class="aviso-arq">Salva no Histórico de Checklist: <b>${esc(r.pdf)}</b>${r.arquivada ? '<br>As fotos estão no PDF e na pasta Fotos do PC.' : ''}</p>` : ''}
      ${r.arquivada ? '' : fotos.length ? `<div class="galeria">${fotos.map(x => `<a data-f="${x.name}"><span class="carregando"></span><small>${esc(x.label)}</small></a>`).join('')}</div>` : ''}
      <dl class="ficha">${linhas.join('')}</dl></div></div>`;
    document.body.appendChild(f);
    const fechar = () => f.remove(); f.querySelector('.fechar').onclick = fechar; f.onclick = e => { if (e.target === f) fechar(); };
    f.querySelector('[data-pdf]').onclick = () => exportarPdf([r]);
    if (r.arquivada) return;
    for (const x of fotos) {
      const a = f.querySelector(`[data-f="${x.name}"]`); if (!a || !document.body.contains(f)) break;
      try { const u = await P.carregarFoto(r.fotos[x.name]); a.href = u; a.target = '_blank'; a.querySelector('span').outerHTML = `<img src="${u}" alt="${esc(x.label)}">`; }
      catch (e) { a.querySelector('span').outerHTML = '<span class="carregando sem">Sem acesso agora</span>'; }
    }
  }
  $('#btnCsv').onclick = () => {
    const L = filtrados(); if (!L.length) return aviso('Nada para exportar', 'erro');
    const cols = ['id', 'usuario', 'enviadoEm', ...CAMPOS.map(f => f.name)], cel = v => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
    const csv = '\uFEFF' + [cols.join(';'), ...L.map(r => cols.map(c => cel(FOTOS.some(x => x.name === c) ? (r.fotos && r.fotos[c] ? (r.arquivada ? 'no PC' : 'sim') : '') : r[c])).join(';'))].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `vistorias-automacao-${hoje()}.csv`; a.click();
  };
  // PDF completo (respostas + fotos de cada pergunta): monta o relatório e abre a impressão → "Salvar como PDF"
  async function exportarPdf(L) {
    if (!L.length) return aviso('Nada para exportar', 'erro');
    if (L.length > 30 && !await P.confirmar(`Exportar ${L.length} vistorias?`, 'Com muitas vistorias o PDF demora para montar. Dá para filtrar por frota antes.', 'Exportar')) return;
    const w = window.open('', '_blank'); if (!w) return aviso('Libere as janelas (pop-up) deste site para exportar', 'erro', 6000);
    w.document.write('<p style="font:16px sans-serif;padding:24px">Montando o PDF… carregando as fotos.</p>');
    const fotos = {};
    for (const v of L) if (!v.arquivada) for (const [c, cam] of Object.entries(v.fotos || {})) { try { fotos[v.id + c] = await P.carregarFoto(cam); } catch (e) {} }
    const html = VS.htmlRelatorio(L, { subtitulo: `${L.length} vistoria(s) · exportado em ${P.fmtDataHora(new Date())} por ${S.nome}`, foto: (v, c) => fotos[v.id + c] || null });
    w.document.open(); w.document.write(html); w.document.close();
    const imprimir = () => setTimeout(() => { w.focus(); w.print(); }, 400);
    if (w.document.readyState === 'complete') imprimir(); else w.onload = imprimir;
  }
  $('#btnPdf').onclick = () => exportarPdf(filtrados());

  // ---------- abas ----------
  let aba = 'novo';
  function irPara(a) {
    aba = a; document.querySelectorAll('[data-aba]').forEach(b => b.setAttribute('aria-selected', b.dataset.aba === a));
    document.querySelectorAll('.painel-aba').forEach(p => p.hidden = p.id !== 'aba-' + a);
    if (a === 'fila') desenharFila(); if (a === 'consultar') consultar();
  }
  document.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => irPara(b.dataset.aba));

  // ---------- início: retoma o rascunho (com fotos) se o celular fechou a página ----------
  const r0 = await rasc.ler().catch(() => null);
  const url = new URLSearchParams(location.search);
  if (r0 && r0.V && (Object.keys(r0.F || {}).length || r0.V.frota)) { V = r0.V; F = r0.F || {}; preencher(); infoFrota(); aviso('Continuando a vistoria que estava preenchendo'); }
  else novo(url.get('frota') ? { frota: url.get('frota'), descricao_pendencia: url.get('desc') || '' } : null);
  rede(); contarFila(); irPara(url.get('aba') || 'novo');
  if (navigator.onLine) fila.todos().then(L => L.length && sincronizar());
})();
