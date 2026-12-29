import { el, lado, lerJSON } from '../util.js';
import { hojeISO, ler } from '../store.js';
import { DIAS, META_FASE, andamento, aulaDe, comCorrecao, diaDaSemana, diaMes, ehAula, faseAtual, feito, irParaFase, previsto, segunda, somar, textoDaSemana } from '../plano.js';

export async function montar() {
  const [programa, funds] = await Promise.all([lerJSON('data/programa.json'), lerJSON('data/fundamentos.json')]);
  const hoje = hojeISO(), inicio = segunda(hoje);
  const dias = Array.from({ length: 7 }, (_, i) => somar(inicio, i));

  function linha(iso) {
    const t = feito(iso), p = previsto(programa, iso), passou = iso < hoje;
    let titulo = 'Descanso', status = '', estado = '', href = null, extra = '';
    if (ehAula(iso)) {
      const aula = aulaDe(iso);
      titulo = 'Aula com o professor';
      extra = aula?.treinado || aula?.correcoes || '';
      if (aula) { status = 'Registrada'; estado = 'firme'; } else if (iso <= hoje && iso >= ler().perfil.inicioPrograma) { status = 'Registrar'; estado = 'praticando'; }
      if (iso <= hoje) href = `#/aula/${iso}`;
    } else if (t) {
      titulo = t.titulo;
      extra = [`${t.duracaoMin} min`, t.data !== iso && `feito ${DIAS[diaDaSemana(t.data)]}`].filter(Boolean).join(', ');
      status = 'Feito'; estado = 'firme'; href = `#/registro/${t.id}`;
    } else if (p) {
      titulo = p.treino ? comCorrecao(programa, funds, p.treino, p.correcao).titulo : p.titulo;
      status = passou ? 'Não feito' : 'A fazer';
      if (p.treino) href = `#/treino/${p.treino.id}/${iso}`;
    } else if (iso < ler().perfil.inicioPrograma) titulo = 'Antes do plano';
    // Treinos feitos neste dia que pertencem a outro, e o timer livre
    const outros = ler().treinos.filter((x) => x.data === iso && x !== t).map((x) => lado(x.titulo).toLowerCase());
    if (outros.length) extra = [extra, `Também neste dia: ${outros.join(', ')}`].filter(Boolean).join('. ');

    const dentro = [
      el('span', { classe: 'dia' }, el('b', {}, DIAS[diaDaSemana(iso)].slice(0, 3)), diaMes(iso)),
      el('span', { classe: 'oque' }, el('strong', {}, lado(titulo)), extra && el('span', { classe: 'resumo' }, extra)),
      el('span', { classe: 'estado', 'data-estado': estado }, status),
    ];
    return el('li', { classe: [iso === hoje && 'hoje', ehAula(iso) ? 'aula' : !href && 'quieto'].filter(Boolean).join(' '), ...(iso === hoje ? { 'aria-current': 'date' } : {}) },
      href ? el('a', { href }, dentro) : el('div', {}, dentro));
  }

  const fase = faseAtual(programa), a = andamento(programa);
  const mudarFase = (n) => { irParaFase(n); window.dispatchEvent(new Event('hashchange')); };
  const medida = (feitos, total, texto) => el('li', {},
    el('span', {}, texto), el('b', {}, `${Math.min(feitos, total)} de ${total}`),
    el('i', { style: `--parte:${Math.min(1, feitos / total)}` }));

  return {
    conteudo: [
      el('h1', {}, 'Semana'),
      el('p', { classe: 'suave' }, textoDaSemana(programa)),
      el('ul', { classe: 'lista semana' }, dias.map(linha)),
      el('p', { classe: 'suave pequeno', style: 'margin-top:12px' }, 'Treino perdido não acumula. Se quiser fazer mesmo assim, toque nele.'),
      el('h2', {}, `Para completar a fase ${fase.fase}`),
      el('ul', { classe: 'medidas' },
        medida(a.treinos, META_FASE, 'Treinos de casa'),
        medida(a.firmes, a.total, 'Fundamentos firmes')),
      el('p', { classe: 'suave pequeno' }, fase.fase < programa.fases.length ? 'Quando os dois completarem, o app passa para a próxima fase. Você também pode mudar agora:' : 'Esta é a última fase. Você também pode voltar:'),
      el('div', { classe: 'dupla' },
        fase.fase > 1 && el('button', { type: 'button', onclick: () => mudarFase(fase.fase - 1) }, `Voltar à fase ${fase.fase - 1}`),
        fase.fase < programa.fases.length && el('button', { type: 'button', onclick: () => mudarFase(fase.fase + 1) }, `Ir para a fase ${fase.fase + 1}`)),
    ],
  };
}
