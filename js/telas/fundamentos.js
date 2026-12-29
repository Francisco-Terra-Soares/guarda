import { el, lado, lerJSON, opcoes } from '../util.js';
import { fundamento, hojeISO, ler, mudarFundamento } from '../store.js';
import { diaMes, mudarEstado } from '../plano.js';
import { criarVisualizador } from '../visualizador.js';

const ESTADOS = [['aprendendo', 'Aprendendo'], ['praticando', 'Praticando'], ['firme', 'Firme']];
const nomeEstado = (v) => ESTADOS.find(([k]) => k === v)[1];

export async function montar(id, secao) {
  const [funds, programa] = await Promise.all([lerJSON('data/fundamentos.json'), lerJSON('data/programa.json')]);
  const f = funds.find((x) => x.id === id);
  return f ? pagina(f, programa, secao) : listar(funds, programa);
}

function listar(funds, programa) {
  return {
    conteudo: [
      el('h1', {}, 'Fundamentos'),
      el('a', { classe: 'botao largo', href: '#/combinacoes', style: 'margin-top:16px' }, 'Ver as combinações'),
      ...programa.fases.flatMap((fase) => [
        el('h2', {}, `Fase ${fase.fase}: ${fase.titulo}`),
        el('ul', { classe: 'lista' }, fase.fundamentos.map((id) => {
          const f = funds.find((x) => x.id === id);
          const { estado } = fundamento(id);
          return el('li', {}, el('a', { href: `#/fundamentos/${id}` },
            el('strong', {}, lado(f.nome)),
            el('span', { classe: 'estado', 'data-estado': estado }, nomeEstado(estado)),
            el('span', { classe: 'resumo' }, lado(f.resumo))));
        })),
      ]),
    ],
  };
}

const exercicio = (e) => el('div', { classe: 'painel' },
  el('h3', {}, e.titulo),
  el('p', { style: 'margin-top:8px' }, lado(e.como)),
  el('p', { classe: 'suave' }, `Material: ${e.material.toLowerCase()}.`),
  el('p', {}, el('b', {}, 'Está certo quando: '), lado(e.certoQuando[0].toLowerCase() + e.certoQuando.slice(1))));

async function pagina(f, programa, secao) {
  const correcoes = ler().aulas.filter((a) => a.fundamento === f.id && a.correcoes).sort((a, b) => b.data.localeCompare(a.data));
  const { poses, movimentos } = await lerJSON('data/animacoes.json');
  const dados = fundamento(f.id);
  const visor = criarVisualizador(movimentos[f.id], poses);
  const itens = (tag, lista) => el(tag, { classe: 'itens' }, lista.map((x) => el('li', {}, lado(x))));

  const erroLink = el('p', { classe: 'pequeno', role: 'alert', hidden: true, style: 'color:var(--luva-texto);margin-top:8px' }, 'Este link não é válido. Copie o endereço inteiro, começando com https://');
  const abrirVideo = el('a', { classe: 'botao', target: '_blank', rel: 'noopener noreferrer', style: 'margin-top:10px' }, 'Abrir o vídeo');
  const mostrarVideo = (url) => { abrirVideo.hidden = !url; abrirVideo.style.display = url ? '' : 'none'; if (url) abrirVideo.href = url; };
  mostrarVideo(dados.videoRef);
  const campoVideo = el('input', {
    type: 'url', id: 'video', placeholder: 'https://', inputmode: 'url',
    onchange: (e) => {
      const v = e.target.value.trim();
      const ok = v === '' || /^https?:\/\/\S+\.\S+$/i.test(v);
      erroLink.hidden = ok;
      if (ok) { mudarFundamento(f.id, { videoRef: v }); mostrarVideo(v); }
    },
  });
  campoVideo.value = dados.videoRef;
  const campoNota = el('textarea', { id: 'nota', placeholder: 'Ex.: voltar a mão para o rosto mais rápido', oninput: (e) => mudarFundamento(f.id, { anotacao: e.target.value, anotadoEm: hojeISO() }) });
  campoNota.value = dados.anotacao;

  return {
    conteudo: [
      el('a', { classe: 'voltar', href: '#/fundamentos' }, '‹ Fundamentos'),
      el('h1', {}, lado(f.nome)),
      visor.conteudo,
      el('a', { classe: 'botao largo', href: `#/espelho/${f.id}` }, 'Comparar no espelho'),
      el('h2', {}, 'O que é'),
      el('p', {}, lado(f.oQueE)),
      el('h2', {}, 'Passo a passo'),
      itens('ol', f.passos),
      el('h2', {}, 'Pontos-chave'),
      itens('ul', f.pontosChave),
      el('h2', {}, 'Erros comuns'),
      itens('ul', f.errosComuns),
      el('h2', { id: 'checklist' }, 'Confira no espelho ou no vídeo'),
      el('ul', { classe: 'checklist' }, f.checklist.map((x) => el('li', {}, el('label', {}, el('input', { type: 'checkbox' }), lado(x))))),
      el('h2', {}, 'Exercício em casa'),
      exercicio(f.exercicio),
      f.exercicioExtra && exercicio(f.exercicioExtra),
      el('h2', {}, 'Como você está neste fundamento'),
      opcoes('Estado', ESTADOS, dados.estado, (v) => mudarEstado(programa, f.id, v)),
      el('h2', { id: 'anotacoes' }, 'Anotações'),
      correcoes.length > 0 && el('ul', { classe: 'das-aulas' }, correcoes.map((a) => el('li', {}, el('blockquote', { classe: 'correcao' }, a.correcoes), el('span', { classe: 'suave pequeno' }, `Aula de ${diaMes(a.data)}`)))),
      el('label', { for: 'nota' }, 'Correções do professor'),
      campoNota,
      el('div', { style: 'margin-top:20px' },
        el('label', { for: 'video' }, 'Vídeo de referência (cole o link)'),
        campoVideo, erroLink, abrirVideo),
      el('p', { classe: 'aviso' }, 'O app complementa as aulas. Confirme dúvidas e correções com o professor.'),
    ].filter(Boolean),
    aoEntrar: () => { visor.aoEntrar?.(); if (secao) document.getElementById(secao)?.scrollIntoView(); },
    limpar: () => visor.limpar(),
  };
}
