const DB_KEY = 'acs_territorio_v1';
let dados = JSON.parse(localStorage.getItem(DB_KEY) || '[]');
let filtroAtual = 'todos';

const LABELS_COND = {
  gestante: 'Gestante',
  crianca: 'Criança <2a',
  hipertenso: 'Hipertenso',
  diabetico: 'Diabético',
  idoso: 'Idoso',
  acamado: 'Acamado',
  saude_mental: 'Saúde Mental',
  preventivo: 'Preventivo/Mama'
};

function salvarDB() {
  localStorage.setItem(DB_KEY, JSON.stringify(dados));
  atualizarTudo();
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(window._tt);
  window._tt = setTimeout(() => t.style.display = 'none', 2800);
}

function mudarAba(aba, btn) {
  document.querySelectorAll('.sec').forEach(s => s.classList.remove('on'));
  document.getElementById('sec-' + aba).classList.add('on');
  document.querySelectorAll('nav button').forEach(b => b.classList.remove('on'));
  btn.classList.add('on');
  atualizarTudo();
}

function hojeISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split('T')[0];
}

function somarDiasISO(dataBaseISO, dias) {
  const base = dataBaseISO ? new Date(dataBaseISO + 'T12:00:00') : new Date();
  if (isNaN(base.getTime())) return '';
  base.setDate(base.getDate() + dias);
  return base.toISOString().split('T')[0];
}

function calcularPrazoDias(conds = [], nascISO = '') {
  const c = conds || [];
  let idadeAnos = null;
  if (nascISO) {
    const nasc = new Date(nascISO + 'T12:00:00');
    if (!isNaN(nasc.getTime())) {
      idadeAnos = (Date.now() - nasc.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    }
  }
  if (c.includes('gestante')) return 30;
  if (c.includes('crianca') || (idadeAnos !== null && idadeAnos < 2)) return 30;
  if (
    c.includes('hipertenso') ||
    c.includes('diabetico') ||
    c.includes('acamado') ||
    c.includes('idoso') ||
    c.includes('saude_mental') ||
    (idadeAnos !== null && idadeAnos >= 60)
  ) {
    return 90;
  }
  return 180;
}

function calcularProximaVisita(ultimaISO, conds = [], nascISO = '') {
  const dias = calcularPrazoDias(conds, nascISO);
  const base = ultimaISO || hojeISO();
  return somarDiasISO(base, dias);
}

function diffDias(dataStr) {
  if (!dataStr) return null;
  const h = new Date(hojeISO() + 'T00:00:00');
  const d = new Date(dataStr + 'T00:00:00');
  if (isNaN(d.getTime())) return null;
  return Math.round((d - h) / 86400000);
}

function fmtData(d) {
  if (!d) return '—';
  const p = d.split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : d;
}

function normalizarData(str) {
  if (!str) return '';
  str = str.trim().split(' ')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return '';
}

function limparTexto(s) {
  return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function processarArquivoCSV(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = ev => {
    try {
      importarTextoCSV(ev.target.result);
    } catch (err) {
      alert('Erro ao ler CSV: ' + err.message);
    } finally {
      input.value = '';
    }
  };
  r.readAsText(f, 'ISO-8859-1');
}

function parseLinhaCSV(linha, sep) {
  const res = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === sep && !inQuotes) {
      res.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  res.push(cur.trim());
  return res;
}

function importarTextoCSV(txt) {
  const linhas = txt.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (linhas.length < 2) return toast('Arquivo CSV vazio ou inválido.');

  const sep = (linhas[0].split(';').length >= linhas[0].split(',').length) ? ';' : ',';
  const cab = parseLinhaCSV(linhas[0], sep).map(limparTexto);

  const acharCol = (termos) => cab.findIndex(c => termos.some(t => c === t || c.includes(t)));

  const idxNome = acharCol(['nome', 'cidadao']);
  const idxDoc = acharCol(['cpf', 'cns', 'cartao sus', 'documento']);
  const idxNasc = acharCol(['nascimento', 'dt_nasc', 'data nasc']);
  const idxSexo = acharCol(['sexo', 'genero']);
  const idxRaca = acharCol(['raca', 'cor']);
  const idxTel = acharCol(['telefone', 'celular', 'contato']);
  const idxMicro = acharCol(['microarea', 'micro']);
  const idxRua = acharCol(['logradouro', 'endereco', 'rua']);
  const idxNum = acharCol(['numero', 'num']);
  const idxBairro = acharCol(['bairro']);
  const idxCond = acharCol(['condic', 'marcador', 'agravo', 'problema']);
  const idxUlt = acharCol(['ultima visita', 'dt_visita', 'data visita']);
  const idxProx = acharCol(['proxima', 'prazo']);

  let novos = 0, atualizados = 0;

  for (let i = 1; i < linhas.length; i++) {
    const col = parseLinhaCSV(linhas[i], sep);
    const nome = (idxNome >= 0 ? col[idxNome] : col[0] || '').trim();
    if (!nome || limparTexto(nome) === 'total' || nome.length < 3) continue;

    const doc = idxDoc >= 0 ? col[idxDoc].replace(/\D/g, '') : '';
    const nasc = idxNasc >= 0 ? normalizarData(col[idxNasc]) : '';
    const sexo = idxSexo >= 0 ? col[idxSexo] : '';
    const raca = idxRaca >= 0 ? col[idxRaca] : '';
    const tel = idxTel >= 0 ? col[idxTel] : '';
    const micro = idxMicro >= 0 ? col[idxMicro] : '';
    const rua = idxRua >= 0 ? col[idxRua] : '';
    const num = idxNum >= 0 ? col[idxNum] : '';
    const bairro = idxBairro >= 0 ? col[idxBairro] : '';
    const ultima = idxUlt >= 0 ? normalizarData(col[idxUlt]) : '';
    let proxima = idxProx >= 0 ? normalizarData(col[idxProx]) : '';

    const textoBuscaCond = limparTexto((idxCond >= 0 ? col[idxCond] : '') + ' ' + col.join(' '));
    const conds = [];
    if (textoBuscaCond.includes('gestant')) conds.push('gestante');
    if (textoBuscaCond.includes('crianca') || textoBuscaCond.includes('puericultura')) conds.push('crianca');
    if (textoBuscaCond.includes('hipertens') || textoBuscaCond.includes('has')) conds.push('hipertenso');
    if (textoBuscaCond.includes('diabet') || textoBuscaCond.includes('dm')) conds.push('diabetico');
    if (textoBuscaCond.includes('idoso')) conds.push('idoso');
    if (textoBuscaCond.includes('acamad') || textoBuscaCond.includes('domiciliad')) conds.push('acamado');
    if (textoBuscaCond.includes('mental') || textoBuscaCond.includes('psico')) conds.push('saude_mental');
    if (textoBuscaCond.includes('preventiv') || textoBuscaCond.includes('citopat') || textoBuscaCond.includes('mamograf')) conds.push('preventivo');

    if (nasc) {
      const idade = (Date.now() - new Date(nasc + 'T12:00:00').getTime()) / (1000 * 60 * 60 * 24 * 365.25);
      if (idade < 2 && !conds.includes('crianca')) conds.push('crianca');
      if (idade >= 60 && !conds.includes('idoso')) conds.push('idoso');
    }

    if (!proxima) {
      proxima = calcularProximaVisita(ultima || hojeISO(), conds, nasc);
    }

    const existe = dados.find(x =>
      (doc && x.doc && x.doc.replace(/\D/g, '') === doc) ||
      (limparTexto(x.nome) === limparTexto(nome) && (!nasc || !x.nasc || x.nasc === nasc))
    );

    if (existe) {
      existe.nome = nome;
      if (doc) existe.doc = doc;
      if (nasc) existe.nasc = nasc;
      if (sexo) existe.sexo = sexo;
      if (raca) existe.raca = raca;
      if (tel) existe.tel = tel;
      if (micro) existe.micro = micro;
      if (rua) existe.rua = rua;
      if (num) existe.num = num;
      if (bairro) existe.bairro = bairro;
      if (ultima) existe.ultima = ultima;
      if (proxima) existe.proxima = proxima;
      existe.conds = Array.from(new Set([...(existe.conds || []), ...conds]));
      atualizados++;
    } else {
      dados.push({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        nome, doc, nasc, sexo, raca, tel, micro,
        cep: '', rua, num, bairro,
        ultima, proxima, conds, obs: ''
      });
      novos++;
    }
  }
  salvarDB();
  toast(`CSV importado: ${novos} novos, ${atualizados} atualizados!`);
}
