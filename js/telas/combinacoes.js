// Lista das combinações e a página de cada uma, com o boneco em câmera lenta de vários ângulos.
import { el, lado, lerJSON } from '../util.js';
import { Combinacao } from '../animacao.js';
import { criarVisualizador } from '../visualizador.js';
import { detalhar, endereco, existe, nomeCompleto, partesDe, porFase, titulo } from '../combinacoes.js';

export async function montar(codigo) {
  const [programa, funds, anim] = await Promise.all([lerJSON('data/programa.json'), lerJSON('data/fundamentos.json'), lerJSON('data/animacoes.json')]);
  let chamada = '';
  try { chamada = decodeURIComponent(codigo ?? ''); } catch { /* endereço estragado: mostra a lista */ }
  return chamada && existe(anim, chamada) ? pagina(programa, funds, anim, chamada) : listar(programa);
}

const fichas = (chamada) => partesDe(chamada).map((p) => el('span', { classe: /\d/.test(p) ? '' : 'palavra' }, p));

function listar(programa) {
  return {
    conteudo: [
      el('a', { classe: 'voltar', href: '#/fundamentos' }, '‹ Fundamentos'),
      el('h1', {}, 'Combinações'),
      el('p', { classe: 'suave' }, 'Toque para ver o boneco em câmera lenta.'),
      el('h2', {}, 'O número de cada golpe'),
      el('ul', { classe: 'golpes-lista' }, Object.entries(programa.golpes).map(([n, nome]) =>
        el('li', {}, el('a', { href: `#/combinacoes/${n}` }, el('b', {}, n), el('span', {}, lado(nome)))))),
      ...porFase(programa).flatMap((f) => [
        el('h2', {}, `Fase ${f.fase}: ${f.titulo}`),
        el('ul', { classe: 'lista combos' }, f.combinacoes.map((c) => el('li', {}, el('a', { href: `#/combinacoes/${endereco(c)}` },
          el('strong', { classe: 'fichas' }, fichas(c)),
          partesDe(c).length > 1 && el('span', { classe: 'resumo' }, lado(nomeCompleto(programa, c))))))),
      ]),
    ],
  };
}

function pagina(programa, funds, anim, chamada) {
  const partes = detalhar(programa, funds, anim, chamada);
  const fim = 0.5; // pausa na guarda antes de repetir
  const criar = () => {
    const mov = new Combinacao(chamada, anim);
    mov.fantasma = anim.poses.guarda;
    mov.duracao = mov.fim + fim;
    mov.etapas = [...mov.etapas.slice(0, -1), { ...mov.etapas.at(-1), ate: mov.fim }, { ate: mov.duracao, texto: mov.fica ? 'De novo na base' : 'De volta à guarda' }];
    return mov;
  };
  const tiras = fichas(chamada), nome = el('span', { classe: 'nome-parte' });
  const visor = criarVisualizador({ nome: nomeCompleto(programa, chamada), vista: 'costas', erros: [] }, anim.poses, {
    criar,
    legendar(caixa, i, texto) {
      if (!nome.isConnected) caixa.replaceChildren(el('span', { classe: 'fichas' }, tiras), nome);
      tiras.forEach((t, k) => t.classList.toggle('agora', k === i));
      nome.textContent = lado(partes[i]?.nome ?? texto);
    },
  });

  const todas = [...Object.keys(programa.golpes), ...porFase(programa).flatMap((f) => f.combinacoes)];
  const k = todas.indexOf(chamada);
  const vizinha = (c, texto, rotulo) => c && el('a', { classe: 'botao', href: `#/combinacoes/${endereco(c)}`, 'aria-label': `${rotulo}: ${lado(nomeCompleto(programa, c))}` }, texto);

  return {
    conteudo: [
      el('a', { classe: 'voltar', href: '#/combinacoes' }, '‹ Combinações'),
      el('h1', {}, lado(titulo(programa, chamada))),
      partes.length > 1 && el('p', { classe: 'suave' }, lado(nomeCompleto(programa, chamada))),
      visor.conteudo,
      el('a', { classe: 'botao largo', href: `#/espelho/${endereco(chamada)}` }, 'Comparar no espelho'),
      el('h2', {}, partes.length > 1 ? 'Golpe a golpe' : 'Ponto-chave'),
      el('ol', { classe: 'lista passos-combo' }, partes.map((p) => el('li', {}, el('a', { href: `#/fundamentos/${p.fundamento}` },
        el('strong', {}, lado(p.nome)), el('span', { classe: 'resumo' }, lado(p.ponto)))))),
      el('p', { classe: 'suave pequeno', style: 'margin-top:12px' }, 'Volte à guarda depois do último movimento. Comece devagar e só acelere quando sair sem pensar.'),
      el('div', { classe: 'dupla', style: 'margin-top:20px' }, vizinha(todas[k - 1], '‹ Anterior', 'Anterior'), k >= 0 && vizinha(todas[k + 1], 'Próxima ›', 'Próxima')),
    ],
    aoEntrar: () => visor.aoEntrar?.(),
    limpar: () => visor.limpar(),
  };
}
