// Escolha do dia da aula e dos dias de treino em casa. Usada nas boas-vindas e nos Ajustes.
import { el } from './util.js';
import { DIAS } from './plano.js';

const ORDEM = [1, 2, 3, 4, 5, 6, 0]; // a semana do app começa na segunda
const MIN = 2, MAX = 3;

// `aoMudar(aula, casa, valido)` é chamado a cada toque
export function escolherDias(aula, casa, aoMudar) {
  casa = new Set(casa);
  const linha = (rotulo, aoTocar) => el('div', { classe: 'dias', role: 'group', 'aria-label': rotulo },
    ORDEM.map((d) => el('button', { type: 'button', 'data-dia': String(d), 'aria-label': DIAS[d], onclick: () => { aoTocar(d); pintar(); aoMudar(aula, [...casa], valido()); } }, DIAS[d].slice(0, 3))));
  const linhaAula = linha('Dia da aula com o professor', (d) => { aula = d; casa.delete(d); });
  const linhaCasa = linha('Dias de treino em casa', (d) => { if (!casa.delete(d)) casa.add(d); });
  const dica = el('p', { classe: 'suave pequeno', role: 'status', style: 'margin:8px 0 0' });
  const valido = () => aula !== null && casa.size >= MIN && casa.size <= MAX;

  function pintar() {
    for (const b of linhaAula.children) b.setAttribute('aria-pressed', String(+b.dataset.dia === aula));
    for (const b of linhaCasa.children) {
      const d = +b.dataset.dia, sim = casa.has(d);
      b.setAttribute('aria-pressed', String(sim));
      b.disabled = d === aula || (!sim && casa.size >= MAX);
    }
    dica.textContent = casa.size >= MAX ? 'Para trocar, desmarque um dia primeiro.'
      : casa.size === MIN ? 'Se quiser, marque mais um.'
        : `Marque ${casa.size ? 'mais 1 ou 2 dias' : '2 ou 3 dias'}.`;
  }
  pintar();

  return el('div', { classe: 'campos' },
    el('div', { classe: 'campo' }, el('span', { classe: 'rotulo' }, 'Aula com o professor'), linhaAula),
    el('div', { classe: 'campo' }, el('span', { classe: 'rotulo' }, 'Treino em casa'), linhaCasa, dica));
}
