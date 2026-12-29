// Dados do usuário. Tudo fica em uma única chave do localStorage.
const CHAVE = 'guarda:v1';

export const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const padrao = () => ({
  versao: 1,
  perfil: {
    guarda: 'destro',
    diaAula: null,
    diasCasa: [],
    round: { duracaoSeg: 120, descansoSeg: 45, rounds: 3, velocidadeChamadas: 'lenta' },
    voz: true,
    volumeBipes: 0.8,
    inicioPrograma: hojeISO(),
  },
  faseAtual: 1,
  inicioFase: hojeISO(),
  treinos: [],
  aulas: [],
  fundamentos: {},
});

// Completa campos que ainda não existiam quando o dado foi salvo
function completar(salvo) {
  const p = padrao();
  for (const t of salvo.treinos ?? []) t.titulo ??= t.tipo === 'livre' ? 'Timer livre' : 'Treino em casa';
  return { ...p, ...salvo, perfil: { ...p.perfil, ...salvo.perfil, round: { ...p.perfil.round, ...salvo.perfil?.round } } };
}

function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (salvo && salvo.versao === 1) return completar(salvo);
  } catch { /* dado ilegível: começa do zero sem apagar o que está salvo */ }
  return padrao();
}

let dados = carregar();

export const ler = () => dados;

export function mudar(fn) {
  fn(dados);
  localStorage.setItem(CHAVE, JSON.stringify(dados));
}

// Usado pelo backup. Se não couber no aparelho, dá erro antes de trocar qualquer coisa.
export function trocarTudo(novo) {
  const completo = completar(novo);
  localStorage.setItem(CHAVE, JSON.stringify(completo));
  dados = completo;
}
export function apagarTudo() {
  localStorage.removeItem(CHAVE);
  dados = padrao();
}

export const fundamento = (id) =>
  dados.fundamentos[id] ?? { estado: 'aprendendo', anotacao: '', videoRef: '' };

export function mudarFundamento(id, campos) {
  mudar((d) => { d.fundamentos[id] = { ...fundamento(id), ...campos }; });
}

export const canhoto = () => dados.perfil.guarda === 'canhoto';
