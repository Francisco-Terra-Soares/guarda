import { el, lado, lerJSON, opcoes } from '../util.js';
import { fundamento, ler } from '../store.js';
import { META_SEMANA, diaMes, quando, sequencia, ultimasSemanas } from '../plano.js';

const ESTADOS = [['firme', 'Firme'], ['praticando', 'Praticando'], ['aprendendo', 'Aprendendo']];
const POR_VEZ = 20; // itens do histórico mostrados de cada vez
const contar = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Uma barra por semana. Tocar em uma barra mostra os números dela.
function grafico() {
  const semanas = ultimasSemanas(12);
  const topo = Math.max(4, ...semanas.map((s) => s.treinos));
  const texto = (s, i) => `${i === semanas.length - 1 ? 'Esta semana' : `Semana de ${diaMes(s.inicio)} a ${diaMes(s.fim)}`}: ${contar(s.treinos, 'treino', 'treinos')}`;
  const leitura = el('p', { classe: 'gr-leitura', role: 'status' });
  const barras = semanas.map((s, i) => el('button', {
    type: 'button', 'aria-label': texto(s, i), 'data-meta': String(s.treinos >= META_SEMANA),
    onclick: () => ler1(i), onpointerenter: (e) => { if (e.pointerType === 'mouse') ler1(i); },
  }, el('i', { style: `height:${(s.treinos / topo) * 100}%` })));
  function ler1(i) {
    leitura.textContent = texto(semanas[i], i);
    barras.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  }
  ler1(semanas.length - 1);
  return el('div', { classe: 'painel grafico' },
    leitura,
    el('div', { classe: 'gr-area', role: 'group', 'aria-label': 'Treinos por semana, últimas 12 semanas' },
      el('span', { classe: 'gr-meta', style: `bottom:${(META_SEMANA / topo) * 100}%` }, el('b', {}, String(META_SEMANA))),
      barras),
    el('div', { classe: 'gr-eixo', 'aria-hidden': 'true' }, el('span', {}, diaMes(semanas[0].inicio)), el('span', {}, 'esta semana')),
    el('p', { classe: 'suave pequeno' }, `A linha marca ${META_SEMANA} treinos, o que mantém a sequência.`));
}

export async function montar() {
  const funds = await lerJSON('data/fundamentos.json');
  const nome = (id) => lado(funds.find((f) => f.id === id)?.nome ?? '');
  const d = ler(), { semanas } = sequencia();

  const itens = [
    ...d.treinos.map((t) => ({
      data: t.data, href: `#/registro/${t.id}`, titulo: lado(t.titulo),
      detalhe: [`${t.duracaoMin} min`, t.nota && `nota ${t.nota} de 5`, t.dificuldade && `mais difícil: ${nome(t.dificuldade).toLowerCase()}`].filter(Boolean).join(', '),
      nota: t.anotacao,
    })),
    ...d.aulas.map((a) => ({
      data: a.data, href: `#/aula/${a.data}`, titulo: 'Aula com o professor', detalhe: a.treinado, nota: a.correcoes && `Correção: ${a.correcoes}`,
    })),
    ...funds.filter((f) => fundamento(f.id).anotacao).map((f) => ({
      data: fundamento(f.id).anotadoEm ?? d.perfil.inicioPrograma, href: `#/fundamentos/${f.id}/anotacoes`, titulo: lado(f.nome), detalhe: 'Anotação do fundamento', nota: fundamento(f.id).anotacao,
    })),
  ].map((x, i) => ({ ...x, i })).sort((a, b) => b.data.localeCompare(a.data) || b.i - a.i);

  const lista = el('div');
  let soNotas = false, ate = POR_VEZ;
  function listar() {
    const vistos = itens.filter((x) => !soNotas || x.nota);
    lista.replaceChildren(vistos.length
      ? el('ul', { classe: 'lista historico' }, vistos.slice(0, ate).map((x) => el('li', {}, el('a', { href: x.href },
        el('strong', {}, x.titulo),
        el('span', { classe: 'estado' }, quando(x.data)),
        x.detalhe && el('span', { classe: 'resumo' }, x.detalhe),
        x.nota && el('span', { classe: 'nota-livre' }, x.nota)))))
      : el('p', { classe: 'suave' }, soNotas ? 'Nenhuma anotação ainda.' : 'Os treinos e as aulas que você registrar aparecem aqui.'));
    if (vistos.length > ate) lista.append(el('button', { type: 'button', classe: 'largo', onclick: () => { ate += POR_VEZ; listar(); } }, 'Mostrar mais'));
  }
  listar();

  return {
    conteudo: [
      el('h1', {}, 'Progresso'),
      el('p', { classe: 'seq-numero' }, el('b', {}, String(semanas)), el('span', {}, `${semanas === 1 ? 'semana seguida' : 'semanas seguidas'} com ${META_SEMANA} treinos ou mais`)),
      el('a', { classe: 'botao principal', href: '#/aula' }, 'Registrar a aula'),
      el('h2', {}, 'Treinos por semana'),
      grafico(),
      el('h2', {}, 'Seus fundamentos'),
      el('dl', { classe: 'estados' }, ESTADOS.map(([v, rotulo]) => {
        const destes = funds.filter((f) => fundamento(f.id).estado === v);
        return el('div', { 'data-estado': v },
          el('dt', {}, rotulo, el('b', {}, String(destes.length))),
          el('dd', {}, destes.length ? destes.map((f) => lado(f.nome)).join(', ') : 'Nenhum'));
      })),
      el('h2', {}, 'Histórico'),
      el('div', { style: 'margin-bottom:12px' }, opcoes('Mostrar', [[false, 'Tudo'], [true, 'Só anotações']], soNotas, (v) => { soNotas = v; ate = POR_VEZ; listar(); })),
      lista,
    ],
  };
}
