// Exportar, importar e apagar os dados. O arquivo é uma cópia exata do que está salvo no aparelho.
import { el, lerJSON } from './util.js';
import { apagarTudo, hojeISO, ler, trocarTudo } from './store.js';
import { diaMes } from './plano.js';

const contar = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const resumo = (d) => `${contar(d.treinos.length, 'treino', 'treinos')} e ${contar(d.aulas.length, 'aula', 'aulas')}`;

// --- Conferência do arquivo ---
// Um arquivo estragado não pode travar o app, então cada campo é conferido antes de trocar os dados.
const texto = (v) => typeof v === 'string';
const numero = (v, min, max) => typeof v === 'number' && v >= min && v <= max;
const inteiro = (v, min, max) => Number.isInteger(v) && numero(v, min, max);
const data = (v) => texto(v) && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const objeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const falta = (v, ok) => v === undefined || ok(v); // campo que pode não existir

// Devolve o problema encontrado, ou null se o arquivo serve
export function conferir(d, ids, fases) {
  if (!objeto(d) || !objeto(d.perfil) || !Array.isArray(d.treinos) || !Array.isArray(d.aulas) || !objeto(d.fundamentos)) return 'Este arquivo não é um backup do Guarda.';
  if (inteiro(d.versao, 2, Infinity)) return 'Este backup veio de uma versão mais nova do app. Atualize o app e tente de novo.';
  const p = d.perfil, r = p.round, fund = (v) => v === '' || ids.includes(v);
  const unicos = (lista) => new Set(lista.map((x) => x.id)).size === lista.length;
  const certo = d.versao === 1
    && ['destro', 'canhoto'].includes(p.guarda)
    && inteiro(p.diaAula, 0, 6)
    && Array.isArray(p.diasCasa) && inteiro(p.diasCasa.length, 2, 3) && p.diasCasa.every((x) => inteiro(x, 0, 6) && x !== p.diaAula) && new Set(p.diasCasa).size === p.diasCasa.length
    && objeto(r) && inteiro(r.duracaoSeg, 10, 600) && inteiro(r.descansoSeg, 5, 600) && inteiro(r.rounds, 1, 12) && ['lenta', 'media', 'rapida'].includes(r.velocidadeChamadas)
    && typeof p.voz === 'boolean' && data(p.inicioPrograma)
    && falta(p.volumeBipes, (v) => numero(v, 0, 1)) && falta(p.avisoVozVisto, (v) => typeof v === 'boolean') && falta(p.videoSemana, data) && falta(p.espelho, (v) => ['metades', 'sobreposto'].includes(v))
    && inteiro(d.faseAtual, 1, fases) && falta(d.inicioFase, data) && falta(d.avisoFase, (v) => ['avancou', 'fim'].includes(v))
    && d.treinos.every((t) => objeto(t) && /^t-\d+$/.test(t.id) && data(t.data) && ['casa', 'livre'].includes(t.tipo) && inteiro(t.fase, 1, fases)
      && numero(t.duracaoMin, 0, 1440) && (t.nota === null || inteiro(t.nota, 1, 5)) && fund(t.dificuldade) && texto(t.anotacao)
      && falta(t.titulo, texto) && falta(t.treino, texto) && falta(t.plano, data) && falta(t.curto, (v) => typeof v === 'boolean') && falta(t.fundamento, fund))
    && d.aulas.every((a) => objeto(a) && /^a-\d+$/.test(a.id) && data(a.data) && texto(a.treinado) && texto(a.correcoes) && falta(a.fundamento, fund))
    && unicos(d.treinos) && unicos(d.aulas)
    && Object.entries(d.fundamentos).every(([id, f]) => ids.includes(id) && objeto(f) && ['aprendendo', 'praticando', 'firme'].includes(f.estado) && texto(f.anotacao)
      && texto(f.videoRef) && (f.videoRef === '' || /^https?:\/\//i.test(f.videoRef)) && falta(f.anotadoEm, data));
  return certo ? null : 'Este backup está incompleto ou foi alterado. Seus dados de agora não mudaram.';
}

export function exportar() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(ler(), null, 2)], { type: 'application/json' }));
  const link = el('a', { href: url, download: `guarda-backup-${hojeISO()}.json` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const abrirTela = (hash) => { location.hash = hash; window.dispatchEvent(new Event('hashchange')); }; // o endereço pode já ser esse

// Botão de escolher o arquivo e o painel que confirma antes de trocar os dados
export function importador(rotulo, classe = '') {
  const painel = el('div', { role: 'status' });
  const arquivo = el('input', { type: 'file', hidden: true, 'aria-label': 'Arquivo de backup', onchange: abrir });
  const avisar = (t) => painel.replaceChildren(el('p', { classe: 'erro' }, t));

  async function abrir() {
    const f = arquivo.files[0];
    arquivo.value = ''; // permite escolher o mesmo arquivo de novo
    if (!f) return;
    if (f.size > 5e6) { avisar('Este arquivo não é um backup do Guarda.'); return; }
    let novo;
    try { novo = JSON.parse(await f.text()); } catch { avisar('Este arquivo não é um backup do Guarda.'); return; }
    const [funds, programa] = await Promise.all([lerJSON('data/fundamentos.json'), lerJSON('data/programa.json')]);
    const problema = conferir(novo, funds.map((x) => x.id), programa.fases.length);
    if (problema) { avisar(problema); return; }

    const trocar = () => {
      try { trocarTudo(novo); } catch { avisar('Não há espaço no aparelho para este backup. Seus dados de agora não mudaram.'); return; }
      abrirTela('#/progresso');
    };
    const ultimo = [...novo.treinos, ...novo.aulas].map((x) => x.data).sort().at(-1);
    const atual = ler(), temDados = atual.treinos.length + atual.aulas.length + Object.keys(atual.fundamentos).length > 0;
    painel.replaceChildren(el('div', { classe: 'painel confirma' },
      el('p', {}, `O backup tem ${resumo(novo)}${ultimo ? `, até ${diaMes(ultimo)}/${ultimo.slice(0, 4)}` : ''}.`),
      temDados && el('p', {}, `Ele substitui o que está no app agora: ${resumo(atual)}.`),
      el('button', { type: 'button', classe: 'principal', onclick: trocar }, temDados ? 'Importar e substituir' : 'Importar'),
      el('button', { type: 'button', classe: 'discreto', onclick: () => painel.replaceChildren() }, 'Cancelar')));
    painel.querySelector('button').scrollIntoView({ block: 'center' });
  }
  return [el('button', { type: 'button', classe, onclick: () => arquivo.click() }, rotulo), arquivo, painel];
}

export function blocoBackup() {
  const feito = el('p', { classe: 'suave pequeno', role: 'status', hidden: true, style: 'margin:0' }, 'O arquivo vai para a pasta Downloads. Guarde uma cópia fora do celular, por exemplo no Google Drive.');
  const apagar = el('div');
  const perguntar = () => {
    apagar.replaceChildren(el('div', { classe: 'painel confirma', role: 'alertdialog', 'aria-label': 'Apagar tudo?' },
      el('p', {}, el('b', {}, 'Apagar tudo? '), `Você perde ${resumo(ler())}, as anotações e os ajustes. Sem um backup, não há como recuperar.`),
      el('button', { type: 'button', onclick: () => apagar.replaceChildren() }, 'Cancelar'),
      el('button', { type: 'button', classe: 'perigo', onclick: () => { apagarTudo(); abrirTela('#/hoje'); } }, 'Apagar tudo')));
    apagar.querySelector('button').focus();
    apagar.scrollIntoView({ block: 'center' });
  };
  return el('div', { classe: 'acoes' },
    el('button', { type: 'button', onclick: () => { exportar(); feito.hidden = false; } }, 'Exportar os dados'),
    feito,
    importador('Importar um backup'),
    el('button', { type: 'button', classe: 'discreto', onclick: perguntar }, 'Apagar tudo'),
    apagar);
}
