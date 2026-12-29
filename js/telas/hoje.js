import { el, lado, lerJSON } from '../util.js';
import { hojeISO, ler, mudar } from '../store.js';
import { avisoVersao } from '../instalar.js';
import { duracaoBloco } from '../player/relogio.js';
import { aulaDe, comCorrecao, ehAula, feito, irParaFase, previsto, proximoTreino, quando, segunda, sequencia, somar, textoDaSemana } from '../plano.js';

export async function montar() {
  const [programa, funds] = await Promise.all([lerJSON('data/programa.json'), lerJSON('data/fundamentos.json')]);
  const d = ler(), hoje = hojeISO();
  const nomeFund = (id) => lado(funds.find((f) => f.id === id).nome);
  const p = previsto(programa, hoje), proximo = proximoTreino(programa);
  const deHoje = d.treinos.filter((t) => t.data === hoje && t.tipo === 'casa');

  const botoesDoTreino = (v, texto) => [
    el('a', { classe: 'botao principal', href: `#/treino/${v.treino.id}/${v.iso}` }, texto),
    el('a', { classe: 'botao largo', href: `#/curto/${v.treino.id}/${v.iso}` }, 'Tenho só 10 minutos'),
  ];
  const depois = proximo && el('p', { classe: 'suave' }, 'Próximo treino: ', el('b', {}, quando(proximo.iso)), `, ${lado(comCorrecao(programa, funds, proximo.treino, proximo.correcao).titulo).replace(/^./, (c) => c.toLowerCase())}.`);

  function treinoDoDia() {
    const treino = comCorrecao(programa, funds, p.treino, p.correcao);
    const { duracaoSeg, descansoSeg } = d.perfil.round;
    const total = treino.blocos.reduce((s, b) => s + duracaoBloco(b.rounds ? { ...b, duracaoSeg, descansoSeg } : b), 0);
    const foco = treino.blocos.find((b) => b.fundamento).fundamento;
    return [
      el('h1', {}, lado(treino.titulo)),
      p.correcao && el('blockquote', { classe: 'correcao' }, p.correcao.correcoes),
      el('p', { classe: 'resumo-treino' }, `Cerca de ${Math.round(total / 60)} minutos, em ${treino.blocos.length} blocos. Fundamento do dia: `,
        el('a', { href: `#/fundamentos/${foco}` }, nomeFund(foco)), '.'),
      ...botoesDoTreino(p, 'Começar treino'),
    ];
  }

  const feitos = (lista) => el('ul', { classe: 'lista feitos' }, lista.map((t) => el('li', {}, el('a', { href: `#/registro/${t.id}` },
    el('strong', {}, lado(t.titulo)),
    el('span', { classe: 'estado', 'data-estado': 'firme' }, `${t.duracaoMin} min`),
    el('span', { classe: 'resumo' }, t.nota ? `Nota ${t.nota} de 5` : 'Dê uma nota')))));
  const jaFeito = () => [
    el('h1', { classe: 'feito' }, 'Treino feito'),
    feitos(deHoje.length ? deHoje : [feito(hoje)]), // o de hoje pode ter sido adiantado
    depois,
  ];

  function diaDeAula() {
    const aula = aulaDe(hoje);
    return [
      el('h1', {}, 'Hoje tem aula'),
      aula
        ? [el('p', { classe: 'suave' }, 'A aula já está registrada.'), el('div', { classe: 'painel' }, el('p', {}, aula.treinado), aula.correcoes && el('blockquote', { classe: 'correcao' }, aula.correcoes)), el('a', { classe: 'botao largo', href: `#/aula/${hoje}` }, 'Mudar o registro')]
        : [el('p', { classe: 'resumo-treino' }, 'Não há treino de casa. Depois da aula, anote o que foi treinado e o que o professor corrigiu.'), el('a', { classe: 'botao principal', href: `#/aula/${hoje}` }, 'Registrar a aula')],
      deHoje.length > 0 && feitos(deHoje),
      el('div', { style: 'height:16px' }),
      depois,
    ];
  }

  const folga = () => [
    el('h1', {}, 'Dia de descanso'),
    depois,
    ...(proximo ? botoesDoTreino(proximo, `Adiantar o treino de ${quando(proximo.iso).split(',')[0]}`) : []),
  ];

  // --- Cards de cima ---
  const avisoFase = d.avisoFase && el('div', { classe: 'painel destaque', role: 'status' },
    el('h3', {}, d.avisoFase === 'fim' ? 'Você completou as 3 fases' : `Você passou para a fase ${d.faseAtual}`),
    el('p', { style: 'margin-top:8px' }, d.avisoFase === 'fim'
      ? 'O app continua repetindo os treinos da fase 3. Se quiser, volte a uma fase anterior na tela Semana.'
      : `Você fez 6 treinos e marcou todos os fundamentos da fase ${d.faseAtual - 1} como firmes.`),
    el('div', { classe: 'dupla' },
      el('button', { type: 'button', onclick: () => { mudar((x) => { delete x.avisoFase; }); document.querySelector('.destaque').remove(); } }, 'Entendi'),
      d.avisoFase !== 'fim' && el('button', { type: 'button', onclick: () => { irParaFase(d.faseAtual - 1); window.dispatchEvent(new Event('hashchange')); } }, `Ficar na fase ${d.faseAtual - 1}`)));

  let aulaPendente = null;
  for (let i = 1; i <= 6 && !aulaPendente; i++) {
    const dia = somar(hoje, -i);
    if (ehAula(dia) && dia >= d.perfil.inicioPrograma) { if (!aulaDe(dia)) aulaPendente = dia; break; }
  }

  // Uma vez por semana, depois do primeiro treino dela
  const ultimo = d.treinos.findLast((t) => t.tipo === 'casa' && t.fundamento && segunda(t.data) === segunda(hoje));
  const sugestao = ultimo && d.perfil.videoSemana !== segunda(hoje) && el('div', { classe: 'painel' },
    el('h3', {}, 'Grave 1 round de sombra'),
    el('p', { classe: 'suave', style: 'margin-top:8px' }, `Use a câmera do celular e confira no vídeo o checklist de ${nomeFund(ultimo.fundamento).toLowerCase()}. Uma vez por semana basta.`),
    el('div', { classe: 'dupla' },
      el('a', { classe: 'botao', href: `#/fundamentos/${ultimo.fundamento}/checklist` }, 'Ver o checklist'),
      el('button', { type: 'button', onclick: (e) => { mudar((x) => { x.perfil.videoSemana = segunda(hoje); }); e.target.closest('.painel').remove(); } }, 'Já fiz')));

  const { semanas, nesta } = sequencia();
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const textoSequencia = semanas
    ? [el('b', {}, `Sequência: ${plural(semanas, 'semana', 'semanas')}`), nesta >= 2 ? '' : `. ${nesta ? 'Falta 1 treino' : 'Faltam 2 treinos'} para manter nesta semana.`]
    : [`Treinos nesta semana: ${nesta}. Com 2, começa a sua sequência.`];

  const corpo = p && !feito(hoje) && p.treino ? treinoDoDia() : ehAula(hoje) ? diaDeAula() : deHoje.length || feito(hoje) ? jaFeito() : folga();
  return {
    conteudo: [
      el('p', { classe: 'suave' }, textoDaSemana(programa)),
      avisoVersao(),
      avisoFase,
      corpo,
      el('a', { classe: 'botao largo', href: '#/livre' }, 'Timer livre para o saco'),
      el('p', { classe: 'sequencia' }, textoSequencia),
      aulaPendente && el('div', { classe: 'painel' },
        el('h3', {}, `Como foi a aula de ${quando(aulaPendente)}?`),
        el('p', { classe: 'suave', style: 'margin-top:8px' }, 'O que o professor corrigiu entra no seu próximo treino em casa.'),
        el('a', { classe: 'botao', href: `#/aula/${aulaPendente}` }, 'Registrar a aula')),
      sugestao,
      programa.avisos.map((a) => el('p', { classe: 'aviso' }, a)),
    ],
  };
}
