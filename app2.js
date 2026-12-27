function atualizarTudo() {
  const mesAtual = hojeISO().slice(0, 7);
  let atras = 0, prox7 = 0, mes = 0;
  const contInd = {
    gestante: 0, crianca: 0, hipertenso: 0,
    diabetico: 0, idoso: 0, acamado: 0,
    saude_mental: 0, preventivo: 0
  };

  dados.forEach(c => {
    const df = diffDias(c.proxima);
    if (df !== null && df < 0) atras++;
    else if (df !== null && df <= 7) prox7++;
    if (c.ultima && c.ultima.startsWith(mesAtual)) mes++;
    (c.conds || []).forEach(k => {
      if (contInd[k] !== undefined) contInd[k]++;
    });
  });

  document.getElementById('kTotal').textContent = dados.length;
  document.getElementById('kAtras').textContent = atras;
  document.getElementById('kProx').textContent = prox7;
  document.getElementById('kMes').textContent = mes;

  document.getElementById('resumoInd').innerHTML = `
    🤰 Gestantes: <b>${contInd.gestante}</b> &nbsp;|&nbsp;
    👶 Crianças &lt;2a: <b>${contInd.crianca}</b><br>
    ❤️ Hipertensos: <b>${contInd.hipertenso}</b> &nbsp;|&nbsp;
    🩸 Diabéticos: <b>${contInd.diabetico}</b><br>
    👴 Idosos: <b>${contInd.idoso}</b> &nbsp;|&nbsp;
    🛏️ Acamados: <b>${contInd.acamado}</b><br>
    🧠 Saúde Mental: <b>${contInd.saude_mental}</b> &nbsp;|&nbsp;
    🎗️ Preventivo/Mama: <b>${contInd.preventivo}</b>
  `;

  renderCidadaos();
  renderPrioridades();
  renderRoteiro();
}

function cardHTML(c) {
  const df = diffDias(c.proxima);
  let stTag = '<span class="tag">Sem prazo</span>';
  if (df !== null) {
    if (df < 0) stTag = `<span class="tag err">Atrasada ${Math.abs(df)}d</span>`;
    else if (df === 0) stTag = `<span class="tag warn">Vence Hoje</span>`;
    else if (df <= 7) stTag = `<span class="tag warn">Vence em ${df}d</span>`;
    else stTag = `<span class="tag ok">Em dia (${fmtData(c.proxima)})</span>`;
  }
  const tagsCond = (c.conds || []).map(k => `<span class="tag">${LABELS_COND[k] || k}</span>`).join('');
  const telLimpo = (c.tel || '').replace(/\D/g, '');
  const whatsBtn = telLimpo
    ? `<a href="https://wa.me/55${telLimpo}" target="_blank" style="text-decoration:none"><button type="button" class="b-sec">💬 WhatsApp</button></a>`
    : '';

  return `<div class="card">
    <h3><span>${c.nome}</span> ${stTag}</h3>
    <p>📍 ${c.rua || 'Sem endereço'}${c.num ? ', ' + c.num : ''}${c.bairro ? ' – ' + c.bairro : ''}${c.micro ? ' (MA ' + c.micro + ')' : ''}</p>
    <p>🗓️ Última: <b>${fmtData(c.ultima)}</b> &nbsp;|&nbsp; Próxima: <b>${fmtData(c.proxima)}</b></p>
    ${c.obs ? `<p>📝 ${c.obs}</p>` : ''}
    <div class="tags">${tagsCond}</div>
    <div class="btns">
      <button type="button" class="b-ok" onclick="visita('${c.id}')">✔ Visita Feita</button>
      <button type="button" class="b-sec" onclick="abrirModal('${c.id}')">✏️ Editar</button>
      ${whatsBtn}
    </div>
  </div>`;
}

function renderCidadaos() {
  const q = limparTexto(document.getElementById('busca').value);
  const lista = dados.filter(c => {
    const txt = limparTexto(`${c.nome} ${c.rua} ${c.bairro} ${c.doc} ${c.obs} ${(c.conds || []).join(' ')}`);
    if (q && !txt.includes(q)) return false;
    if (filtroAtual === 'todos') return true;
    if (filtroAtual === 'atrasados') {
      const df = diffDias(c.proxima);
      return df !== null && df < 0;
    }
    return (c.conds || []).includes(filtroAtual);
  }).sort((a, b) => (a.proxima || '9999').localeCompare(b.proxima || '9999'));

  document.getElementById('listaCidadaos').innerHTML = lista.length
    ? lista.map(cardHTML).join('')
    : '<p style="text-align:center;color:var(--sub);padding:20px">Nenhum cidadão encontrado.</p>';
}

function renderPrioridades() {
  const prio = dados.filter(c => {
    const df = diffDias(c.proxima);
    return df !== null && df <= 7;
  }).sort((a, b) => (a.proxima || '').localeCompare(b.proxima || '')).slice(0, 6);

  document.getElementById('listaPrioridades').innerHTML = prio.length
    ? prio.map(cardHTML).join('')
    : '<p style="color:var(--ok);font-weight:600">🎉 Nenhuma visita atrasada ou vencendo nos próximos 7 dias!</p>';
}

function renderRoteiro() {
  const pendentes = dados.filter(c => {
    const df = diffDias(c.proxima);
    return df === null || df <= 15;
  });
  const grupos = {};
  pendentes.forEach(c => {
    const r = (c.rua || 'Sem logradouro definido').trim();
    if (!grupos[r]) grupos[r] = [];
    grupos[r].push(c);
  });
  const ruas = Object.keys(grupos).sort();
  document.getElementById('listaRoteiro').innerHTML = ruas.length
    ? ruas.map(r => `<div style="margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid var(--bd)">
        <b style="color:var(--pri)">📍 ${r} (${grupos[r].length})</b>
        ${grupos[r].map(c => `<div style="font-size:13px;margin:4px 0 0 10px">• ${c.num ? 'Nº ' + c.num + ' – ' : ''}<b>${c.nome}</b> (${fmtData(c.proxima)})</div>`).join('')}
      </div>`).join('')
    : '<p>Nenhuma visita pendente para agrupar.</p>';
}

function visita(id) {
  const c = dados.find(x => x.id === id);
  if (!c) return;
  const hoje = hojeISO();
  c.ultima = hoje;
  c.proxima = calcularProximaVisita(hoje, c.conds, c.nasc);
  salvarDB();
  toast(`Visita registrada! Próxima agendada para ${fmtData(c.proxima)}.`);
}

function obterCondicoesForm() {
  return Array.from(document.querySelectorAll('#fConds input:checked')).map(i => i.value);
}

function recalcularPrazoForm() {
  const ultima = document.getElementById('fUltima').value || hojeISO();
  const nasc = document.getElementById('fNasc').value;
  const conds = obterCondicoesForm();
  document.getElementById('fProxima').value = calcularProximaVisita(ultima, conds, nasc);
}

function abrirModal(id = '') {
  const c = dados.find(x => x.id === id) || {};
  document.getElementById('mTitulo').textContent = id ? 'Editar Cidadão' : 'Novo Cidadão';
  document.getElementById('btnExcluir').style.display = id ? 'inline-flex' : 'none';
  document.getElementById('fId').value = c.id || '';
  document.getElementById('fNome').value = c.nome || '';
  document.getElementById('fDoc').value = c.doc || '';
  document.getElementById('fNasc').value = c.nasc || '';
  document.getElementById('fSexo').value = c.sexo || '';
  document.getElementById('fRaca').value = c.raca || '';
  document.getElementById('fTel').value = c.tel || '';
  document.getElementById('fMicro').value = c.micro || '';
  document.getElementById('fCep').value = c.cep || '';
  document.getElementById('fRua').value = c.rua || '';
  document.getElementById('fNum').value = c.num || '';
  document.getElementById('fBairro').value = c.bairro || '';
  document.getElementById('fUltima').value = c.ultima || hojeISO();
  document.getElementById('fObs').value = c.obs || '';
  document.querySelectorAll('#fConds input').forEach(ch => {
    ch.checked = (c.conds || []).includes(ch.value);
  });
  document.getElementById('fProxima').value = c.proxima || calcularProximaVisita(document.getElementById('fUltima').value, c.conds || [], c.nasc || '');
  document.getElementById('modal').classList.add('on');
}

function fecharModal() {
  document.getElementById('modal').classList.remove('on');
}

function salvarCidadao() {
  const nome = document.getElementById('fNome').value.trim();
  if (!nome) return alert('Informe o nome do cidadão.');
  const id = document.getElementById('fId').value;
  const conds = obterCondicoesForm();
  const nasc = document.getElementById('fNasc').value;
  const ultima = document.getElementById('fUltima').value;
  const proxima = document.getElementById('fProxima').value || calcularProximaVisita(ultima, conds, nasc);

  const obj = {
    id: id || Date.now().toString(36),
    nome,
    doc: document.getElementById('fDoc').value.trim(),
    nasc,
    sexo: document.getElementById('fSexo').value,
    raca: document.getElementById('fRaca').value,
    tel: document.getElementById('fTel').value.trim(),
    micro: document.getElementById('fMicro').value.trim(),
    cep: document.getElementById('fCep').value.trim(),
    rua: document.getElementById('fRua').value.trim(),
    num: document.getElementById('fNum').value.trim(),
    bairro: document.getElementById('fBairro').value.trim(),
    ultima,
    proxima,
    conds,
    obs: document.getElementById('fObs').value.trim()
  };
  if (id) {
    const idx = dados.findIndex(x => x.id === id);
    dados[idx] = obj;
  } else {
    dados.push(obj);
  }
  fecharModal();
  salvarDB();
  toast('Cadastro salvo!');
}

function excluirCidadao() {
  const id = document.getElementById('fId').value;
  if (!id) return;
  if (confirm('Deseja excluir este cadastro?')) {
    dados = dados.filter(x => x.id !== id);
    fecharModal();
    salvarDB();
    toast('Cadastro excluído.');
  }
}

async function buscarCEP(cep) {
  const v = cep.replace(/\D/g, '');
  if (v.length !== 8 || !navigator.onLine) return;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${v}/json/`);
    const j = await r.json();
    if (!j.erro) {
      document.getElementById('fRua').value = j.logradouro || '';
      document.getElementById('fBairro').value = j.bairro || '';
      toast('Endereço preenchido via CEP!');
    }
  } catch (e) {}
}

function exportarJSON() {
  const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `backup_acs_${hojeISO()}.json`;
  a.click();
}

function processarArquivoJSON(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = ev => {
    try {
      const arr = JSON.parse(ev.target.result);
      if (Array.isArray(arr)) {
        dados = arr;
        salvarDB();
        toast(`Backup restaurado (${arr.length} registros)!`);
      } else {
        alert('O arquivo JSON não contém uma lista válida.');
      }
    } catch (err) {
      alert('Erro ao ler arquivo JSON: ' + err.message);
    } finally {
      input.value = '';
    }
  };
  r.readAsText(f);
}

function limparTudo() {
  if (confirm('Tem certeza que deseja apagar TODOS os cadastros deste aparelho?')) {
    dados = [];
    salvarDB();
    toast('Dados apagados.');
  }
}

document.getElementById('busca').addEventListener('input', renderCidadaos);
document.querySelectorAll('#filtros button').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('#filtros button').forEach(x => x.classList.remove('on'));
    b.classList.add('on');
    filtroAtual = b.dataset.f;
    renderCidadaos();
  };
});

window.addEventListener('online', () => document.getElementById('stOffline').textContent = 'Online • Sincronizado');
window.addEventListener('offline', () => document.getElementById('stOffline').textContent = 'Modo Offline Ativo');
if (!navigator.onLine) document.getElementById('stOffline').textContent = 'Modo Offline Ativo';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

atualizarTudo();
