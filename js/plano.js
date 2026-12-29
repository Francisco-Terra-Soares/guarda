// O calendário do plano: o que fazer em cada dia, o que já foi feito e quando a fase avança.
// As datas são textos "2026-12-28" e as semanas vão de segunda a domingo.
import { hojeISO, ler, mudar, mudarFundamento } from './store.js';

export const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const META_FASE = 6; // treinos de casa para completar a fase
export const META_SEMANA = 2; // treinos para a semana contar na sequência

const utc = (iso) => { const [a, m, d] = iso.split('-').map(Number); return Date.UTC(a, m - 1, d); };
export const somar = (iso, n) => new Date(utc(iso) + n * 864e5).toISOString().slice(0, 10);
export const diaDaSemana = (iso) => new Date(utc(iso)).getUTCDay();
export const segunda = (iso) => somar(iso, -((diaDaSemana(iso) + 6) % 7));
const diasEntre = (de, ate) => Math.round((utc(ate) - utc(de)) / 864e5);
export const diaMes = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
export function quando(iso) {
  const n = diasEntre(hojeISO(), iso);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  return `${DIAS[diaDaSemana(iso)]}, ${diaMes(iso)}`;
}

export const ehCasa = (iso) => ler().perfil.diasCasa.includes(diaDaSemana(iso));
export const ehAula = (iso) => ler().perfil.diaAula === diaDaSemana(iso);

// Um treino adiantado ou recuperado guarda em `plano` o dia da semana a que ele pertence
export const feito = (iso) => ler().treinos.findLast((t) => t.tipo === 'casa' && (t.plano ?? t.data) === iso);
export const aulaDe = (iso) => ler().aulas.findLast((a) => a.data === iso);

export const faseAtual = (programa) => programa.fases.find((f) => f.fase === ler().faseAtual);

// Semanas desde o começo da fase, a partir de 0
const semanasNaFase = (iso) => Math.max(0, diasEntre(segunda(ler().inicioFase), segunda(iso)) / 7);

export function textoDaSemana(programa, iso = hojeISO()) {
  const fase = faseAtual(programa), n = semanasNaFase(iso), [de, ate] = fase.semanas;
  const semana = de + n <= ate ? `semana ${de + n} de ${programa.semanas.length}` : `${n + 1}ª semana na fase`;
  return `Fase ${fase.fase}, ${fase.titulo} · ${semana}`;
}

// A correção da última aula entra no primeiro treino de casa depois dela
function correcaoPara(iso) {
  const aula = ler().aulas.filter((a) => a.data < iso && diasEntre(a.data, iso) <= 7 && a.correcoes)
    .sort((a, b) => a.data.localeCompare(b.data)).at(-1);
  if (!aula) return null;
  // O treino de 10 minutos não tem técnica, então não gasta a correção
  if (ler().treinos.some((t) => t.tipo === 'casa' && !t.curto && t.data > aula.data && (t.plano ?? t.data) !== iso)) return null;
  for (let d = somar(aula.data, 1); d < iso; d = somar(d, 1)) if (d >= hojeISO() && ehCasa(d) && !feito(d)) return null;
  return aula;
}

// O treino de casa previsto para um dia, ou null. `treino` é null se o dia é de antes desta fase.
export function previsto(programa, iso) {
  const { perfil, inicioFase } = ler();
  if (!ehCasa(iso) || iso < perfil.inicioPrograma) return null;
  if (iso < inicioFase) return iso < hojeISO() ? { iso, treino: null, titulo: 'Treino de casa' } : null;
  const fase = faseAtual(programa), [de, ate] = fase.semanas;
  const semana = programa.semanas.find((s) => s.semana === de + (semanasNaFase(iso) % (ate - de + 1)));
  let ordem = 0;
  for (let d = segunda(iso); d < iso; d = somar(d, 1)) if (d >= inicioFase && ehCasa(d)) ordem++;
  const treino = fase.treinos.find((t) => t.id === semana.treinos[ordem % semana.treinos.length]);
  return { iso, treino, titulo: treino.titulo, correcao: iso >= hojeISO() ? correcaoPara(iso) : null };
}

// Troca a técnica do dia pelo que o professor corrigiu
export function comCorrecao(programa, funds, treino, correcao) {
  if (!correcao) return treino;
  const f = funds.find((x) => x.id === correcao.fundamento);
  const tecnica = f && programa.fases.flatMap((x) => x.treinos).flatMap((t) => t.blocos).find((b) => b.fundamento === f.id);
  return {
    ...treino,
    titulo: f ? `Correção do professor: ${f.nome}` : treino.titulo,
    blocos: treino.blocos.map((b) => (b.tipo === 'tecnica' ? { ...(tecnica ?? b), correcao: correcao.correcoes } : b)),
  };
}

// "Tenho só 10 minutos": 2 min + 3 rounds de 2 min com 30 s de descanso + 1 min
export const curto = (treino) => ({
  ...treino,
  blocos: [
    { ...treino.blocos.find((b) => b.tipo === 'aquecimento'), duracaoSeg: 120 },
    { ...treino.blocos.find((b) => b.tipo === 'sombra'), rounds: 3, duracaoSeg: 120, descansoSeg: 30 },
    { tipo: 'alongamento', duracaoSeg: 60, instrucoes: ['Ombros e peitoral', 'Panturrilha e respiração lenta'] },
  ],
});

export function proximoTreino(programa, depois = hojeISO()) {
  for (let i = 1; i <= 14; i++) {
    const p = previsto(programa, somar(depois, i));
    if (p && !feito(p.iso)) return p;
  }
  return null;
}

function treinosPorSemana() {
  const por = new Map();
  for (const t of ler().treinos) por.set(segunda(t.data), (por.get(segunda(t.data)) ?? 0) + 1);
  return por;
}

// As últimas `quantas` semanas, da mais antiga para a atual
export function ultimasSemanas(quantas) {
  const por = treinosPorSemana(), atual = segunda(hojeISO());
  return Array.from({ length: quantas }, (_, i) => {
    const inicio = somar(atual, -7 * (quantas - 1 - i));
    return { inicio, fim: somar(inicio, 6), treinos: por.get(inicio) ?? 0 };
  });
}

// Semanas seguidas com 2 treinos ou mais. A semana atual só entra quando chega lá.
export function sequencia() {
  const por = treinosPorSemana();
  const nesta = por.get(segunda(hojeISO())) ?? 0;
  let semanas = nesta >= META_SEMANA ? 1 : 0;
  for (let s = somar(segunda(hojeISO()), -7); (por.get(s) ?? 0) >= META_SEMANA; s = somar(s, -7)) semanas++;
  return { semanas, nesta };
}

// --- Dias ---
function primeiroDiaDeCasa() {
  for (let i = 0; i <= 7; i++) { const d = somar(hojeISO(), i); if (ehCasa(d) && !feito(d)) return d; }
  return hojeISO();
}

export function guardarDias(diaAula, diasCasa, comecar = false) {
  mudar((d) => {
    d.perfil.diaAula = diaAula;
    d.perfil.diasCasa = [...diasCasa].sort();
    if (comecar) d.perfil.inicioPrograma = hojeISO();
    if (comecar || d.inicioFase > hojeISO()) d.inicioFase = primeiroDiaDeCasa();
  });
}

// --- Fases ---
export function andamento(programa) {
  const d = ler(), fase = faseAtual(programa);
  const treinos = d.treinos.filter((t) => t.tipo === 'casa' && t.fase === fase.fase).length;
  const firmes = fase.fundamentos.filter((id) => d.fundamentos[id]?.estado === 'firme').length;
  return { treinos, firmes, total: fase.fundamentos.length, completa: treinos >= META_FASE && firmes === fase.fundamentos.length };
}

export function irParaFase(n) {
  mudar((d) => { d.faseAtual = n; d.inicioFase = primeiroDiaDeCasa(); delete d.avisoFase; });
}

// Avança só no momento em que a fase fica completa. Quem volta de propósito não é empurrado de novo.
function comAvanco(programa, fn) {
  const antes = andamento(programa).completa;
  const r = fn();
  if (!antes && andamento(programa).completa) {
    const n = ler().faseAtual, ultima = n === programa.fases.length;
    if (!ultima) irParaFase(n + 1);
    mudar((d) => { d.avisoFase = ultima ? 'fim' : 'avancou'; });
  }
  return r;
}

export const mudarEstado = (programa, id, estado) => comAvanco(programa, () => mudarFundamento(id, { estado }));

// --- Registros ---
const novoId = (letra, lista) => `${letra}-${String(Math.max(0, ...lista.map((x) => +x.id.slice(2) || 0)) + 1).padStart(3, '0')}`;

export function registrarTreino(programa, { tipo, segundos, ...resto }) {
  return comAvanco(programa, () => {
    const id = novoId('t', ler().treinos);
    mudar((d) => d.treinos.push({
      id, data: hojeISO(), tipo, fase: d.faseAtual, duracaoMin: Math.max(1, Math.round(segundos / 60)),
      nota: null, dificuldade: '', anotacao: '', ...resto,
    }));
    return id;
  });
}

export function guardarAula(id, campos) {
  mudar((d) => {
    const aula = d.aulas.find((a) => a.id === id);
    if (aula) Object.assign(aula, campos);
    else d.aulas.push({ id: novoId('a', d.aulas), ...campos });
  });
}
