// Primeira abertura: o que o app faz, os dias e a guarda.
import { el, lerJSON, opcoes } from '../util.js';
import { ler, mudar } from '../store.js';
import { guardarDias } from '../plano.js';
import { importador } from '../backup.js';
import { escolherDias } from '../dias.js';

export async function montar() {
  const [anim, { criarMiniatura }] = await Promise.all([lerJSON('data/animacoes.json'), import('../player/miniatura.js')]);
  let passo = 0, aula = null, casa = [], mini = null;
  const palco = el('div', { classe: 'boasvindas' });

  const passos = [
    () => {
      mini = criarMiniatura(anim);
      mini.combinar('1-2', { laco: true, vel: 0.6 });
      return {
        titulo: 'Guarda', corpo: [
          mini.conteudo,
          el('p', {}, 'Um plano de 12 semanas para treinar boxe em casa, de 10 a 30 minutos por dia.'),
          el('ul', { classe: 'itens' },
            el('li', {}, 'O boneco mostra cada movimento, de qualquer ângulo.'),
            el('li', {}, 'No treino, a voz chama os golpes e o app marca o tempo.'),
            el('li', {}, 'Tudo fica guardado só neste celular.')),
        ],
        botao: 'Continuar', extra: importador('Já tenho um backup', 'largo discreto'),
      };
    },
    () => ({
      titulo: 'Seus dias', corpo: [
        el('p', { classe: 'suave' }, 'Dá para mudar depois, nos Ajustes.'),
        escolherDias(aula, casa, (a, c, ok) => { aula = a; casa = c; seguir.disabled = !ok; }),
      ],
      botao: 'Continuar', travado: aula === null || casa.length < 2,
    }),
    () => ({
      titulo: 'Sua guarda', corpo: [
        opcoes('Sua guarda', [['destro', 'Sou destro'], ['canhoto', 'Sou canhoto']], ler().perfil.guarda, (v) => mudar((d) => { d.perfil.guarda = v; })),
        el('p', { classe: 'suave', style: 'margin-top:12px' }, 'Destro fica com o pé esquerdo na frente; canhoto, com o direito.'),
        el('p', { classe: 'aviso' }, 'O app complementa as aulas e não substitui o professor. Confirme com o professor as dúvidas e as correções.'),
        el('p', { classe: 'aviso' }, 'Pare se sentir dor nas articulações.'),
      ],
      botao: 'Começar',
    }),
  ];

  const seguir = el('button', { type: 'button', classe: 'principal', onclick: () => ir(passo + 1) });
  function soltar() { mini?.limpar(); mini = null; }

  function ir(n) {
    soltar();
    if (n === passos.length) {
      guardarDias(aula, casa, true);
      location.hash = '#/hoje';
      window.dispatchEvent(new Event('hashchange')); // o endereço pode já ser esse
      return;
    }
    passo = n;
    const { titulo, corpo, botao, extra, travado = false } = passos[n]();
    seguir.textContent = botao;
    seguir.disabled = travado;
    palco.replaceChildren(
      el('p', { classe: 'suave pequeno' }, `${n + 1} de ${passos.length}`),
      el('h1', { tabindex: '-1' }, titulo),
      ...corpo,
      el('div', { classe: 'rodape-fixo' }, seguir, extra, n > 0 && el('button', { type: 'button', classe: 'largo discreto', onclick: () => ir(n - 1) }, 'Voltar')));
    window.scrollTo(0, 0);
    palco.querySelector('h1').focus({ preventScroll: true });
  }
  ir(0);
  return { conteudo: palco, limpar: soltar };
}
