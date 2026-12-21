/* Checklist de vistoria dos equipamentos de automação (Supabase).
   Separado dos apontamentos do painel: dados e fotos vão para o Supabase (tabela registro_pendencias, bucket fotos-pendencias).
   Funciona sem internet: salva no aparelho (IndexedDB) e envia quando houver sinal. */
(async function () {
  'use strict';
  const P = window.Painel, { $, esc, aviso } = P;
  const S = await P.exigirLogin();
  P.menuUsuario($('#btnUsuario'));

  // ---------- Supabase (cliente mínimo via REST: leve e sem biblioteca) ----------
  const SB_URL = 'https://duskhimrksbxubfgmypx.supabase.co', SB_KEY = 'sb_publishable_yyLK78Rx4RgdIAzMO3HlIw_S9b9fd5z';
  const TABELA = 'registro_pendencias', BUCKET = 'fotos-pendencias', CHAVE_SESSAO = 'chk-sessao-sb';
  let sb = null; try { sb = JSON.parse(localStorage.getItem(CHAVE_SESSAO)); } catch (e) {}
  const guardar = s => { sb = s; try { s ? localStorage.setItem(CHAVE_SESSAO, JSON.stringify(s)) : localStorage.removeItem(CHAVE_SESSAO); } catch (e) {} };
  async function auth(grant, corpo) {
    const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(/invalid/i.test(j.error_description || j.msg || '') ? 'E-mail ou senha incorretos' : (j.error_description || j.msg || 'Falha no login (' + r.status + ')'));
    guardar({ access: j.access_token, refresh: j.refresh_token, expira: Date.now() + (j.expires_in || 3600) * 1000, email: j.user && j.user.email });
  }
  async function token() {
    if (!sb) throw new Error('Entre com seu e-mail da vistoria');
    if (Date.now() > sb.expira - 60000) {
      try { await auth('refresh_token', { refresh_token: sb.refresh }); }
      catch (e) { if (navigator.onLine) { guardar(null); mostrarLogin(); } throw new Error('Sessão da vistoria expirou: entre de novo'); }
    }
    return sb.access;
  }
  async function api(caminho, opt = {}) {
    const r = await fetch(SB_URL + caminho, { ...opt, headers: { apikey: SB_KEY, Authorization: 'Bearer ' + await token(), ...(opt.headers || {}) } });
    if (r.status === 401) { guardar(null); mostrarLogin(); throw new Error('Sessão da vistoria expirou: entre de novo'); }
    if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 160)}`);
    return r;
  }
  const urlPublica = c => `${SB_URL}/storage/v1/object/public/${BUCKET}/${c}`;
  const caminhoDaUrl = u => { const m = String(u).match(new RegExp(`/object/(?:public|sign)/${BUCKET}/([^?]+)`)); return m ? decodeURIComponent(m[1]) : null; };
  // link para ver a foto: assinado (funciona com o bucket público ou privado); se não der, o link gravado
  async function linkFoto(u) {
    const c = caminhoDaUrl(u); if (!c) return u;
    try { const j = await (await api(`/storage/v1/object/sign/${BUCKET}/${c}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"expiresIn":3600}' })).json(); return SB_URL + '/storage/v1' + j.signedURL; }
    catch (e) { return u; }
  }

  // ---------- perguntas (nomes = colunas da tabela; não mudar) ----------
  const COLABORADORES = ['4823 FRANCISCO MAURICIO DE LIMA ANDRADE', '4567 DOUGLAS MIRANDA DE OLIVEIRA', '8282 Kenny Andherson dos Santos Alves', '7751 Marcos Vinicius Lima da Silva',
    '5540 JOAO VICTOR', '5746 VALMIR MELO DA SILVA', '8102 Bruno Henrique Vicente da Silva', '6822 JOSE RODRIGO MATEUS PEREIRA'];
  const SN = ['SIM', 'NÃO'];
  // obr: true = sempre que a pergunta aparece | 'resolvida' = só se a pendência foi resolvida
  const FIELDS = [
    { section: '1. Registro da frota' },
    { name: 'frota', label: 'Frota', type: 'number', obr: true },
    { name: 'foto_frota', label: 'Foto da frota', type: 'file', obr: true },
    { name: 'data', label: 'Data', type: 'date', obr: true },
    { name: 'horario_inicio', label: 'Horário de início', type: 'time', obr: true },
    { name: 'colaborador', label: 'Colaborador', type: 'select', opts: COLABORADORES, obr: true },
    { name: 'km_horimetro', label: 'KM ou horímetro', type: 'text', obr: true, mode: 'decimal' },
    { name: 'foto_km_horimetro', label: 'Foto do KM ou horímetro', type: 'file', obr: true },
    { name: 'descricao_pendencia', label: 'Descrição da pendência', type: 'textarea', obr: true },
    { section: '2. Periféricos — Trimble' },
    { name: 'tem_trimble', label: 'Equipamento tem Trimble?', type: 'radio', opts: SN, obr: true },
    { name: 'trimble_funcionando', label: 'Trimble está funcionando?', type: 'radio', opts: SN, showIf: ['tem_trimble', 'SIM'], obr: true },
    { name: 'serial_trimble_duo', label: 'Serial Trimble Duo', type: 'text', showIf: ['tem_trimble', 'SIM'] },
    { name: 'foto_serial_trimble_duo', label: 'Foto do serial Trimble Duo', type: 'file', showIf: ['tem_trimble', 'SIM'], obr: true },
    { name: 'serial_vmov', label: 'Serial VMOV', type: 'text', showIf: ['tem_trimble', 'SIM'], obr: true },
    { name: 'foto_serial_vmov', label: 'Foto do serial VMOV', type: 'file', showIf: ['tem_trimble', 'SIM'], obr: true },
    { name: 'imagem_camera_1', label: 'Imagem câmera 1', type: 'file', showIf: ['tem_trimble', 'SIM'], obr: true },
    { name: 'imagem_camera_2', label: 'Imagem câmera 2', type: 'file', showIf: ['tem_trimble', 'SIM'], obr: true },
    { name: 'imagem_camera_3', label: 'Imagem câmera 3', type: 'file', showIf: ['tem_trimble', 'SIM'] },
    { name: 'imagem_camera_4', label: 'Imagem câmera 4', type: 'file', showIf: ['tem_trimble', 'SIM'] },
    { name: 'imagem_camera_5', label: 'Imagem câmera 5', type: 'file', showIf: ['tem_trimble', 'SIM'] },
    { section: '3. Chip de abastecimento' },
    { name: 'tem_chip_abastecimento', label: 'Equipamento tem chip de abastecimento?', type: 'radio', opts: SN, obr: true },
    { name: 'imagem_chip', label: 'Imagem do chip', type: 'file', showIf: ['tem_chip_abastecimento', 'SIM'], obr: true },
    { name: 'funcionamento_chip', label: 'Funcionamento do chip', type: 'radio', opts: ['OK', 'NÃO FAZ LEITURA', 'NÃO RECONHECE DATAPASS', 'NÃO ESTOU COM PROGRAMADOR EM MÃOS'], showIf: ['tem_chip_abastecimento', 'SIM'], obr: true },
    { section: '4. Solinftec' },
    { name: 'tem_solinftec', label: 'Equipamento tem Solinftec?', type: 'radio', opts: SN, obr: true },
    { name: 'antenas_solinftec_funcionando', label: 'Antenas Solinftec funcionando?', type: 'radio', opts: ['OK', 'AVARIA'], showIf: ['tem_solinftec', 'SIM'], obr: true },
    { name: 'foto_antenas_solinftec', label: 'Foto das antenas Solinftec', type: 'file', showIf: ['tem_solinftec', 'SIM'], obr: true },
    { name: 'tela_solinftec_funcionando', label: 'Tela Solinftec está funcionando?', type: 'radio', opts: SN, showIf: ['tem_solinftec', 'SIM'], obr: true },
    { name: 'serial_tela_solinftec', label: 'Serial da tela Solinftec', type: 'text', showIf: ['tem_solinftec', 'SIM'], obr: true },
    { name: 'foto_tela_serial_solinftec', label: 'Foto do serial da tela Solinftec', type: 'file', showIf: ['tem_solinftec', 'SIM'], obr: true },
    { name: 'foto_estado_geral_tela_solinftec', label: 'Foto do estado geral da tela Solinftec', type: 'file', showIf: ['tem_solinftec', 'SIM'], obr: true },
    { name: 'bordo_funcionando', label: 'Bordo está funcionando?', type: 'radio', opts: SN, showIf: ['tem_solinftec', 'SIM'], obr: true },
    { name: 'serial_bordo', label: 'Serial do bordo', type: 'text', showIf: ['tem_solinftec', 'SIM'], obr: true },
    { name: 'foto_serial_bordo', label: 'Foto do serial do bordo', type: 'file', showIf: ['tem_solinftec', 'SIM'], obr: true },
    { name: 'tem_cartao_sd_cf', label: 'Está com cartão SD ou CF?', type: 'radio', opts: SN, showIf: ['tem_solinftec', 'SIM'], obr: true },
    { name: 'foto_cartao_sd_cf', label: 'Foto do cartão SD ou CF', type: 'file', showIf: ['tem_cartao_sd_cf', 'SIM'], obr: true },
    { name: 'instalacao_solinftec_organizada', label: 'Instalação Solinftec organizada?', type: 'radio', opts: SN, showIf: ['tem_solinftec', 'SIM'], obr: true },
    { name: 'foto_organizacao_solinftec', label: 'Foto da organização Solinftec', type: 'file', showIf: ['tem_solinftec', 'SIM'], obr: true },
    { section: '5. Rádio comunicação' },
    { name: 'tem_radio', label: 'Equipamento tem rádio comunicação?', type: 'radio', opts: SN, obr: true },
    { name: 'radio_funcionando', label: 'Rádio está funcionando?', type: 'radio', opts: SN, showIf: ['tem_radio', 'SIM'], obr: true },
    { name: 'serial_radio', label: 'Serial do rádio', type: 'text', showIf: ['tem_radio', 'SIM'] },
    { name: 'foto_serial_radio', label: 'Foto do serial do rádio', type: 'file', showIf: ['tem_radio', 'SIM'], obr: true },
    { name: 'instalacao_radio_organizada', label: 'Instalação do rádio organizada?', type: 'radio', opts: SN, showIf: ['tem_radio', 'SIM'], obr: true },
    { name: 'foto_organizacao_radio', label: 'Foto da organização do rádio', type: 'file', showIf: ['tem_radio', 'SIM'] },
    { section: '6. Piloto automático' },
    { name: 'tem_piloto_automatico', label: 'Equipamento possui piloto automático?', type: 'radio', opts: SN, obr: true },
    { name: 'piloto_funcionando', label: 'Piloto está funcionando?', type: 'radio', opts: ['OK', 'AVARIA'], showIf: ['tem_piloto_automatico', 'SIM'], obr: true },
    { name: 'serial_tela_piloto', label: 'Serial da tela do piloto', type: 'text', showIf: ['tem_piloto_automatico', 'SIM'], obr: true },
    { name: 'foto_serial_tela_piloto', label: 'Foto do serial da tela do piloto', type: 'file', showIf: ['tem_piloto_automatico', 'SIM'], obr: true },
    { name: 'serial_receptor', label: 'Serial do receptor', type: 'text', showIf: ['tem_piloto_automatico', 'SIM'], obr: true },
    { name: 'foto_serial_receptor', label: 'Foto do serial do receptor', type: 'file', showIf: ['tem_piloto_automatico', 'SIM'], obr: true },
    { section: '7. Registro e encerramento' },
    { name: 'foto_pendencia_antes', label: 'Foto da pendência (antes)', type: 'file', obr: true },
    { name: 'pendencia_resolvida', label: 'A pendência foi resolvida?', type: 'radio', opts: SN, obr: true },
    { name: 'resolutiva', label: 'Resolutiva (o que foi realizado)', type: 'textarea', obr: 'resolvida' },
    { name: 'identificacao_avarias', label: 'Avarias que ficaram pendentes', type: 'textarea', obr: true, dica: 'Se não ficou nenhuma, escreva "Nenhuma".' },
    { name: 'gasto_item_manutencao', label: 'Foi gasto algum item na manutenção?', type: 'radio', opts: SN, obr: true },
    { name: 'quais_itens_gastos', label: 'Quais itens foram gastos?', type: 'textarea', showIf: ['gasto_item_manutencao', 'SIM'], obr: true },
    { name: 'foto_pendencia_depois', label: 'Foto depois da resolutiva', type: 'file', obr: 'resolvida' },
    { name: 'horario_encerramento', label: 'Horário de encerramento', type: 'time', obr: true }
  ];
  const CAMPOS = FIELDS.filter(f => f.name), FOTOS = CAMPOS.filter(f => f.type === 'file');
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
  // compressão: máx. 1024 px, JPEG 0,72
  const comprimir = arq => new Promise((ok, erro) => {
    const img = new Image(), u = URL.createObjectURL(arq);
    img.onload = () => { const e = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * e); c.height = Math.round(img.height * e); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(b => b ? ok(b) : erro(new Error('Não consegui processar a foto')), 'image/jpeg', 0.72); };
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
    if (navigator.onLine && sb) { aviso('Vistoria salva. Enviando…'); sincronizar(); }
    else aviso(sb ? 'Sem internet: vistoria salva no aparelho. Envie em "Fila" quando tiver sinal.' : 'Vistoria salva no aparelho. Entre com seu e-mail da vistoria para enviar.', 'ok', 6000);
  };

  // ---------- fila e envio ----------
  let enviando = false;
  async function contarFila() { const n = (await fila.todos()).length; $('#nFila').textContent = n; $('#nFila').hidden = !n; if (aba === 'fila') desenharFila(); return n; }
  async function desenharFila() {
    const L = await fila.todos();
    $('#listaFila').innerHTML = L.length ? L.map(i => `<div class="item-fila"><div><b>Frota ${esc(i.payload.frota)}</b><small>${P.fmtDataHora(i.salvoEm)} · ${Object.keys(i.fotos).length} foto(s) · ${esc(i.usuario || '')}</small>${i.erro ? `<small class="erro-txt">${esc(i.erro)}</small>` : ''}</div><button class="btn perigo-borda" data-tirar="${i.localId}">Excluir</button></div>`).join('')
      : '<p class="vazio">Nenhuma vistoria esperando envio.</p>';
    $('#listaFila').querySelectorAll('[data-tirar]').forEach(b => b.onclick = async () => {
      if (await P.confirmar('Excluir esta vistoria?', 'Ela ainda não foi enviada e será apagada do aparelho, com as fotos.', 'Excluir')) { await fila.tirar(+b.dataset.tirar); contarFila(); }
    });
  }
  async function sincronizar() {
    if (enviando) return; if (!navigator.onLine) return aviso('Sem internet agora', 'erro');
    if (!sb) { mostrarLogin(); return aviso('Entre com seu e-mail da vistoria para enviar', 'erro'); }
    enviando = true; $('#btnSinc').disabled = true; $('#btnSinc').textContent = 'Enviando…';
    let ok = 0, falhas = 0;
    for (const item of await fila.todos()) {
      try {
        const p = { ...item.payload, usuario_email: sb.email || null };
        for (const [campo, blob] of Object.entries(item.fotos)) {
          const c = `frota_${p.frota}/${item.uid}_${campo}.jpg`; // nome fixo por vistoria: reenviar não duplica a foto
          await api(`/storage/v1/object/${BUCKET}/${c}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }, body: blob });
          p[campo] = urlPublica(c);
        }
        // se a internet caiu depois de gravar da última vez, não grava de novo
        const ja = await (await api(`/rest/v1/${TABELA}?select=frota&foto_frota=eq.${encodeURIComponent(p.foto_frota)}&limit=1`)).json();
        if (!ja.length) await api(`/rest/v1/${TABELA}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(p) });
        await fila.tirar(item.localId); ok++;
      } catch (err) {
        falhas++; await tx('fila', 'readwrite', s => s.put({ ...item, erro: err.message }));
        if (/expirou/.test(err.message)) break;
      }
    }
    enviando = false; $('#btnSinc').disabled = false; $('#btnSinc').textContent = 'Sincronizar agora';
    await contarFila();
    if (ok) aviso(`${ok} vistoria(s) enviada(s).`, 'ok', 5000);
    if (falhas) aviso(`${falhas} não foram enviadas. Veja o motivo na Fila e tente de novo.`, 'erro', 7000);
    if (ok && aba === 'consultar') consultar();
  }
  $('#btnSinc').onclick = sincronizar;
  addEventListener('online', () => { rede(); fila.todos().then(L => L.length && sb && sincronizar()); });
  addEventListener('offline', rede);
  function rede() { const on = navigator.onLine; $('#rede').textContent = on ? 'Online' : 'Offline'; $('#rede').className = 'rede ' + (on ? 'on' : 'off'); }

  // ---------- consultar ----------
  let REG = [];
  async function consultar() {
    if (!sb) return mostrarLogin();
    $('#listaReg').innerHTML = '<p class="vazio">Carregando…</p>';
    try { REG = await (await api(`/rest/v1/${TABELA}?select=*&order=created_at.desc&limit=100`)).json(); desenharReg(); }
    catch (err) { $('#listaReg').innerHTML = `<p class="vazio">${esc(navigator.onLine ? err.message : 'Sem internet: a consulta precisa de sinal.')}</p>`; }
  }
  const fmtData = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '-';
  const marca = (v, ok) => v ? `<span class="tag ${v === ok ? 'ok' : 'av'}">${esc(v)}</span>` : '';
  function desenharReg() {
    const q = $('#buscaReg').value.trim(), L = REG.filter(r => !q || String(r.frota).includes(q));
    $('#listaReg').innerHTML = L.length ? L.map((r, i) => `<button class="item-reg" data-i="${REG.indexOf(r)}"><div><b>Frota ${esc(r.frota)}</b><small>${fmtData(r.data)} ${esc(r.horario_inicio || '')} · ${esc(String(r.colaborador || '').replace(/^\d+\s*/, ''))}</small><small class="desc">${esc(r.descricao_pendencia || '')}</small></div>${marca(r.pendencia_resolvida === 'SIM' ? 'Resolvida' : r.pendencia_resolvida === 'NÃO' ? 'Não resolvida' : '', 'Resolvida')}</button>`).join('')
      : '<p class="vazio">Nenhuma vistoria encontrada.</p>';
    $('#listaReg').querySelectorAll('[data-i]').forEach(b => b.onclick = () => detalhe(REG[+b.dataset.i]));
    $('#resumoReg').textContent = `${L.length} de ${REG.length} vistoria(s) mais recentes`;
  }
  $('#buscaReg').oninput = desenharReg;
  $('#btnAtualizarReg').onclick = consultar;
  async function detalhe(r) {
    const f = document.createElement('div'); f.className = 'fundo-janela'; f.style.zIndex = 2500;
    const linhas = []; let sec = '';
    FIELDS.forEach(x => { if (x.section) { sec = x.section; return; } const v = r[x.name]; if (x.type === 'file' || v == null || v === '') return;
      if (sec) { linhas.push(`<dt class="sec">${esc(sec)}</dt>`); sec = ''; } linhas.push(`<dt>${esc(x.label)}</dt><dd>${esc(x.name === 'data' ? fmtData(v) : v)}</dd>`); });
    const fotos = FOTOS.filter(x => /^https?:/.test(String(r[x.name] || '')));
    f.innerHTML = `<div class="janela larga" role="dialog" aria-modal="true"><header><div><h2>Frota ${esc(r.frota)}</h2><p>${fmtData(r.data)} · ${esc(r.colaborador || '')}${r.usuario_email ? ' · ' + esc(r.usuario_email) : ''}</p></div><button class="fechar" aria-label="Fechar">×</button></header>
      <div class="corpo">${fotos.length ? `<div class="galeria">${fotos.map(x => `<a target="_blank" rel="noopener" data-f="${x.name}"><span class="carregando"></span><small>${esc(x.label)}</small></a>`).join('')}</div>` : ''}<dl class="ficha">${linhas.join('')}</dl></div></div>`;
    document.body.appendChild(f);
    const fechar = () => f.remove(); f.querySelector('.fechar').onclick = fechar; f.onclick = e => { if (e.target === f) fechar(); };
    for (const x of fotos) { const u = await linkFoto(r[x.name]), a = f.querySelector(`[data-f="${x.name}"]`); if (!a) break; a.href = u; a.querySelector('span').outerHTML = `<img src="${esc(u)}" alt="${esc(x.label)}" loading="lazy">`; }
  }
  $('#btnCsv').onclick = () => {
    const q = $('#buscaReg').value.trim(), L = REG.filter(r => !q || String(r.frota).includes(q));
    if (!L.length) return aviso('Nada para exportar', 'erro');
    const cols = ['created_at', ...CAMPOS.map(f => f.name), 'usuario_email'], cel = v => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
    const csv = '\uFEFF' + [cols.join(';'), ...L.map(r => cols.map(c => cel(r[c])).join(';'))].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `vistorias-automacao-${hoje()}.csv`; a.click();
  };

  // ---------- login da vistoria (Supabase) ----------
  function mostrarLogin() {
    $('#loginSb').hidden = !!sb; $('#contaSb').hidden = !sb;
    if (sb) $('#contaSb b').textContent = sb.email || '';
  }
  $('#formSb').onsubmit = async e => {
    e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true; $('#erroSb').hidden = true;
    try { await auth('password', { email: e.target.email.value.trim(), password: e.target.senha.value }); e.target.senha.value = ''; mostrarLogin(); aviso('Conectado à vistoria'); if ((await fila.todos()).length) sincronizar(); if (aba === 'consultar') consultar(); }
    catch (err) { $('#erroSb').textContent = navigator.onLine ? err.message : 'Sem internet: o primeiro acesso precisa de sinal.'; $('#erroSb').hidden = false; }
    b.disabled = false;
  };
  $('#sairSb').onclick = () => { guardar(null); mostrarLogin(); };

  // ---------- abas ----------
  let aba = 'novo';
  function irPara(a) {
    aba = a; document.querySelectorAll('[data-aba]').forEach(b => b.setAttribute('aria-selected', b.dataset.aba === a));
    document.querySelectorAll('.painel-aba').forEach(p => p.hidden = p.id !== 'aba-' + a);
    if (a === 'fila') desenharFila(); if (a === 'consultar' && !REG.length) consultar();
  }
  document.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => irPara(b.dataset.aba));

  // ---------- início: retoma o rascunho (com fotos) se o celular fechou a página ----------
  const r0 = await rasc.ler().catch(() => null);
  const url = new URLSearchParams(location.search);
  if (r0 && r0.V && (Object.keys(r0.F || {}).length || r0.V.frota)) { V = r0.V; F = r0.F || {}; preencher(); infoFrota(); aviso('Continuando a vistoria que estava preenchendo'); }
  else novo(url.get('frota') ? { frota: url.get('frota'), descricao_pendencia: url.get('desc') || '' } : null);
  rede(); mostrarLogin(); contarFila(); irPara(url.get('aba') || 'novo');
})();
