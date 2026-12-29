// Escolhas de round, usadas antes do treino, no timer livre e nos Ajustes.
import { el, opcoes } from '../util.js';
import { ler, mudar } from '../store.js';

const guardar = (campo, aoMudar) => (v) => { mudar((d) => { d.perfil.round[campo] = v; }); aoMudar?.(); };
const campo = (rotulo, controle) => el('div', { classe: 'campo' }, el('span', { classe: 'rotulo' }, rotulo), controle);

export function contador(rotulo, valor, min, max, aoMudar) {
  const n = el('output', {}, String(valor));
  const mais = el('button', { type: 'button', 'aria-label': `Mais ${rotulo}`, onclick: () => ir(1) }, '+');
  const menos = el('button', { type: 'button', 'aria-label': `Menos ${rotulo}`, onclick: () => ir(-1) }, '−');
  function ir(d) {
    valor = Math.min(max, Math.max(min, valor + d));
    n.textContent = String(valor);
    menos.disabled = valor === min; mais.disabled = valor === max;
    if (d) aoMudar(valor);
  }
  ir(0);
  return el('div', { classe: 'contador' }, menos, n, mais);
}

export const velocidadeChamadas = () =>
  campo('Velocidade das chamadas', opcoes('Velocidade das chamadas', [['lenta', 'Lenta'], ['media', 'Média'], ['rapida', 'Rápida']], ler().perfil.round.velocidadeChamadas, guardar('velocidadeChamadas')));

// `rounds`: { valor, aoMudar } quando o número de rounds vale só para este treino
export function ajustesRound({ rounds, chamadas = true, aoMudar } = {}) {
  const r = ler().perfil.round;
  return el('div', { classe: 'campos' },
    campo('Rounds', contador('rounds', rounds?.valor ?? r.rounds, 1, 12, rounds?.aoMudar ?? guardar('rounds', aoMudar))),
    campo('Duração do round', opcoes('Duração do round', [[60, '1 min'], [120, '2 min'], [180, '3 min']], r.duracaoSeg, guardar('duracaoSeg', aoMudar))),
    campo('Descanso', opcoes('Descanso', [[30, '30 s'], [45, '45 s'], [60, '60 s']], r.descansoSeg, guardar('descansoSeg', aoMudar))),
    chamadas && velocidadeChamadas());
}
