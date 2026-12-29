// Registro rápido depois do treino. O treino já está salvo ao chegar aqui; cada toque completa o registro.
import { apagar, el, escolha, lado, lerJSON, opcoes } from '../util.js';
import { ler, mudar } from '../store.js';
import { quando } from '../plano.js';

export async function montar(id, novo) {
  const [programa, funds] = await Promise.all([lerJSON('data/programa.json'), lerJSON('data/fundamentos.json')]);
  const t = ler().treinos.find((x) => x.id === id);
  const sair = () => { if (novo || history.length < 2) location.hash = '#/hoje'; else history.back(); };
  if (!t) return { conteudo: [el('h1', {}, 'Registro não encontrado'), el('a', { classe: 'botao', href: '#/hoje' }, 'Ir para Hoje')] };

  const guardar = (campo) => (v) => mudar(() => { t[campo] = v; });
  const vistos = programa.fases.filter((f) => f.fase <= t.fase).flatMap((f) => f.fundamentos);
  const nota = el('textarea', { id: 'anotacao', placeholder: 'Opcional', oninput: (e) => guardar('anotacao')(e.target.value) });
  nota.value = t.anotacao;

  return {
    conteudo: [
      el('h1', { classe: novo ? 'feito' : '' }, novo ? 'Treino feito' : lado(t.titulo)),
      el('p', { classe: 'suave' }, `${novo ? `${lado(t.titulo)}, ` : ''}${quando(t.data)}, ${t.duracaoMin} min`),
      el('h2', {}, 'Como foi?'),
      el('div', { classe: 'notas' }, opcoes('Nota de 1 a 5', [1, 2, 3, 4, 5].map((n) => [n, String(n)]), t.nota, guardar('nota')),
        el('div', { classe: 'pontas', 'aria-hidden': 'true' }, el('span', {}, 'muito difícil'), el('span', {}, 'muito bem'))),
      el('h2', {}, 'O que deu mais trabalho?'),
      escolha('Fundamento com mais dificuldade', [['', 'Nada'], ...vistos.map((f) => [f, lado(funds.find((x) => x.id === f).nome)])], t.dificuldade, guardar('dificuldade')),
      el('h2', {}, el('label', { for: 'anotacao' }, 'Anotação')),
      nota,
      el('div', { classe: 'rodape-fixo' }, el('button', { type: 'button', classe: 'principal', onclick: sair }, 'Pronto')),
      apagar('Apagar este treino', () => { mudar((d) => { d.treinos = d.treinos.filter((x) => x !== t); }); sair(); }),
    ],
  };
}
