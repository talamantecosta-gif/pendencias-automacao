/* Perguntas da vistoria e o relatório (HTML para imprimir/PDF). Usado no celular (checklist.js) e no PC (vistorias.js). */
(function (raiz) {
  'use strict';
  const COLABORADORES = ['4823 FRANCISCO MAURICIO DE LIMA ANDRADE', '4567 DOUGLAS MIRANDA DE OLIVEIRA', '8282 Kenny Andherson dos Santos Alves', '7751 Marcos Vinicius Lima da Silva',
    '5540 JOAO VICTOR', '5746 VALMIR MELO DA SILVA', '8102 Bruno Henrique Vicente da Silva', '6822 JOSE RODRIGO MATEUS PEREIRA'];
  const SN = ['SIM', 'NÃO'];
  // obr: true = obrigatória sempre que aparece | 'resolvida' = só se a pendência foi resolvida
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
  const visivel = (f, V) => !f.showIf || (V[f.showIf[0]] === f.showIf[1] && visivel(CAMPOS.find(x => x.name === f.showIf[0]), V));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dataBR = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '-';
  const resumoResolvida = v => v.pendencia_resolvida === 'SIM' ? 'Resolvida' : v.pendencia_resolvida === 'NÃO' ? 'Não resolvida' : '-';

  // Relatório completo em HTML (A4): capa com o índice + uma vistoria por página, cada pergunta com a resposta e a foto.
  // foto(v, campo) → endereço da imagem (data: ou file:) ou null.
  function htmlRelatorio(lista, { titulo = 'Vistorias dos equipamentos de automação', subtitulo = '', foto = () => null, rodape = 'COA · Bioenergética Aroeira' } = {}) {
    const capa = `<section class="capa"><div class="marca">Bioenergética Aroeira · COA</div><h1>${esc(titulo)}</h1><p class="sub">${esc(subtitulo)}</p>
      <table class="indice"><thead><tr><th>#</th><th>Frota</th><th>Data</th><th>Colaborador</th><th>Pendência</th><th>Situação</th></tr></thead><tbody>
      ${lista.map((v, i) => `<tr><td>${i + 1}</td><td><b>${esc(v.frota)}</b></td><td>${dataBR(v.data)} ${esc(v.horario_inicio || '')}</td><td>${esc(String(v.colaborador || '').replace(/^\d+\s*/, ''))}</td><td>${esc(v.descricao_pendencia || '')}</td><td>${resumoResolvida(v)}</td></tr>`).join('')}
      </tbody></table></section>`;
    const paginas = lista.map((v, i) => {
      let html = '', sec = null, aberta = false;
      FIELDS.forEach(f => {
        if (f.section) { sec = f.section; return; }
        if (!visivel(f, v)) return;
        if (sec) { html += (aberta ? '</div>' : '') + `<div class="secao"><h3>${esc(sec)}</h3>`; aberta = true; sec = null; }
        if (f.type === 'file') {
          const src = v.fotos && v.fotos[f.name] ? foto(v, f.name) : null;
          html += `<div class="q foto"><div class="p">${esc(f.label)}</div>${src ? `<img src="${esc(src)}" alt="">` : `<div class="r vazio">${v.fotos && v.fotos[f.name] ? 'Foto não disponível aqui' : 'Sem foto'}</div>`}</div>`;
        } else {
          const r = f.name === 'data' ? dataBR(v[f.name]) : v[f.name];
          html += `<div class="q"><div class="p">${esc(f.label)}</div><div class="r${r == null || r === '' ? ' vazio' : ''}">${r == null || r === '' ? '—' : esc(r)}</div></div>`;
        }
      });
      if (aberta) html += '</div>';
      return `<section class="vistoria"><header><div><span class="n">${i + 1} de ${lista.length}</span><h2>Frota ${esc(v.frota)}</h2>
        <p>${dataBR(v.data)} · ${esc(v.horario_inicio || '')}–${esc(v.horario_encerramento || '')} · ${esc(v.colaborador || '')}${v.usuario ? ' · enviado por ' + esc(v.usuario) : ''}</p></div>
        <span class="sit ${v.pendencia_resolvida === 'SIM' ? 'ok' : 'nao'}">${resumoResolvida(v)}</span></header>${html}</section>`;
    }).join('');
    return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>
      @page { size: A4; margin: 14mm 13mm 16mm; }
      * { box-sizing: border-box; } body { font: 10.5pt/1.4 'Segoe UI', Arial, sans-serif; color: #10231a; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .capa { page-break-after: always; } .marca { color: #0b5d3b; font-weight: 700; font-size: 10pt; }
      h1 { font-size: 22pt; margin: 6mm 0 1mm; color: #0b5d3b; } .sub { color: #5b6f63; margin: 0 0 6mm; }
      .indice { width: 100%; border-collapse: collapse; font-size: 9pt; } .indice th { background: #e9f6ee; color: #0b5d3b; text-align: left; padding: 4px 6px; }
      .indice td { border-bottom: 1px solid #e1ebe4; padding: 4px 6px; vertical-align: top; }
      .vistoria { page-break-after: always; } .vistoria:last-child { page-break-after: auto; }
      .vistoria > header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0b5d3b; padding-bottom: 3mm; margin-bottom: 3mm; }
      .vistoria h2 { margin: 0; font-size: 17pt; color: #0b5d3b; } .vistoria header p { margin: 1mm 0 0; color: #5b6f63; font-size: 9.5pt; } .n { color: #5b6f63; font-size: 8.5pt; }
      .sit { font-weight: 700; font-size: 9.5pt; padding: 2px 10px; border-radius: 99px; white-space: nowrap; } .sit.ok { background: #e9f6ee; color: #0b5d3b; } .sit.nao { background: #fbeed8; color: #8a5a14; }
      .secao { margin-top: 3mm; } .secao h3 { font-size: 11pt; color: #0b5d3b; margin: 0 0 1.5mm; padding: 1.5mm 2mm; background: #f4f8f5; border-radius: 4px; break-after: avoid; }
      .q { display: grid; grid-template-columns: 58mm 1fr; gap: 3mm; padding: 1.2mm 2mm; border-bottom: 1px solid #edf2ee; break-inside: avoid; }
      .p { color: #5b6f63; } .r { font-weight: 600; white-space: pre-wrap; } .vazio { color: #9aa8a0; font-weight: 400; }
      .q.foto img { max-width: 100%; max-height: 72mm; border-radius: 3px; object-fit: contain; justify-self: start; }
      @media screen { body { background: #e7ece9; } .capa, .vistoria { background: #fff; max-width: 190mm; margin: 6mm auto; padding: 10mm; box-shadow: 0 2px 10px rgba(0,0,0,.1); } }
    </style></head><body>${capa}${paginas}</body></html>`;
  }

  const api = { COLABORADORES, FIELDS, CAMPOS, FOTOS, visivel, htmlRelatorio, dataBR };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Vistoria = api;
})(typeof window !== 'undefined' ? window : globalThis);
