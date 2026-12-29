// O treino em tela cheia: lista de blocos, player e fim. Também serve de timer livre.
import { el, lado, lerJSON, minutos, opcoes } from '../util.js';
import { hojeISO, ler } from '../store.js';
import { comCorrecao, curto, previsto, registrarTreino } from '../plano.js';
import { NOMES, Relogio, duracaoBloco, instrucaoEm, montarTrechos } from '../player/relogio.js';
import { avisar, calar, falaDaChamada, falar, ligarSom, telaAcesa } from '../player/avisos.js';
import { ajustesRound, velocidadeChamadas } from '../player/ajustes-round.js';

// Intervalo entre chamadas (segundos) e velocidade do boneco
const RITMO = {
  lenta: { de: 6, ate: 8, vel: 1 },
  media: { de: 5, ate: 7, vel: 1.25 },
  rapida: { de: 4, ate: 6, vel: 1.5 },
};
const MINIMO = 60; // segundos de treino para entrar no registro
const ESPERA = 0.35; // o boneco sai logo depois de a voz começar
const relogio = (s) => { const v = Math.ceil(s - 0.05); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

async function carregar() {
  const [programa, funds, anim, mini] = await Promise.all([
    lerJSON('data/programa.json'), lerJSON('data/fundamentos.json'), lerJSON('data/animacoes.json'), import('../player/miniatura.js')]);
  return { programa, funds, anim, criarMiniatura: mini.criarMiniatura };
}

const acharTreino = ({ programa }, id) => {
  const treino = programa.fases.flatMap((f) => f.treinos).find((t) => t.id === id);
  if (!treino) throw new Error(`Treino não encontrado: ${id}`);
  return treino;
};
const listar = (blocos, detalhe) => blocos.map((b) => el('li', {},
  el('b', {}, NOMES[b.tipo]),
  el('span', { classe: 'tempo' }, minutos(duracaoBloco(b))),
  el('span', { classe: 'detalhe' }, lado(detalhe(b)))));
const somarTempo = (blocos) => blocos.reduce((s, b) => s + duracaoBloco(b), 0);
// O dia do plano a que o treino pertence; pode não ser hoje, se foi adiantado ou recuperado
const diaDoPlano = (dia) => (/^\d{4}-\d\d-\d\d$/.test(dia ?? '') ? dia : hojeISO());

export async function montarCurto(id, dia) {
  const base = await carregar();
  const inteiro = acharTreino(base, id), treino = curto(inteiro);
  return telaCheia(base, {
    titulo: 'Treino de 10 minutos',
    blocos: () => treino.blocos,
    registro: { tipo: 'casa', titulo: 'Treino de 10 minutos', treino: id, plano: diaDoPlano(dia), curto: true, fundamento: inteiro.blocos.find((b) => b.fundamento).fundamento },
    antes: [
      el('div', { classe: 'painel' }, el('ul', { classe: 'blocos' }, listar(treino.blocos, (b) => (b.rounds ? `${b.rounds} rounds de ${minutos(b.duracaoSeg)}, ${b.descansoSeg} s de descanso` : b.instrucoes.join(', '))))),
      el('p', { classe: 'total' }, `Total: ${Math.round(somarTempo(treino.blocos) / 60)} minutos. Vale como o treino do dia.`),
      base.programa.avisos.slice(1, 2).map((a) => el('p', { classe: 'aviso' }, a)),
    ],
  });
}

export async function montar(id, dia) {
  const base = await carregar();
  const correcao = previsto(base.programa, diaDoPlano(dia))?.correcao;
  const treino = comCorrecao(base.programa, base.funds, acharTreino(base, id), correcao);
  let rounds = treino.blocos.find((b) => b.rounds).rounds;
  // Duração e descanso vêm dos ajustes; o número de rounds, do treino
  const blocos = () => treino.blocos.map((b) => (b.rounds ? { ...b, rounds, duracaoSeg: ler().perfil.round.duracaoSeg, descansoSeg: ler().perfil.round.descansoSeg } : b));

  const detalhe = (b) => {
    if (b.fundamento) return base.funds.find((f) => f.id === b.fundamento).nome;
    if (b.rounds) return `${b.rounds} ${b.rounds > 1 ? 'rounds' : 'round'} de ${minutos(b.duracaoSeg)}, ${b.descansoSeg} s de descanso`;
    return b.instrucoes.join(', ');
  };
  const lista = el('ul', { classe: 'blocos' }), total = el('p', { classe: 'total' });
  const atualizar = () => {
    lista.replaceChildren(...listar(blocos(), detalhe));
    total.textContent = `Total: cerca de ${Math.round(somarTempo(blocos()) / 60)} minutos.`;
  };
  atualizar();

  return telaCheia(base, {
    titulo: treino.titulo,
    blocos,
    registro: { tipo: 'casa', titulo: treino.titulo, treino: id, plano: diaDoPlano(dia), fundamento: treino.blocos.find((b) => b.fundamento).fundamento },
    antes: [
      ...(correcao ? [el('blockquote', { classe: 'correcao' }, correcao.correcoes)] : []),
      el('div', { classe: 'painel' }, lista),
      total,
      el('a', { classe: 'botao largo', href: '#/combinacoes', style: 'margin:0 0 16px' }, 'Ver as combinações antes'),
      el('details', { classe: 'painel' }, el('summary', {}, 'Mudar os rounds'),
        ajustesRound({ rounds: { valor: rounds, aoMudar: (v) => { rounds = v; atualizar(); } }, aoMudar: atualizar })),
      base.programa.avisos.slice(1).map((a) => el('p', { classe: 'aviso' }, a)),
    ],
  });
}

export async function montarLivre() {
  const base = await carregar();
  let chamar = false;
  const velocidade = velocidadeChamadas();
  velocidade.hidden = true;
  const fase = base.programa.fases.find((f) => f.fase === ler().faseAtual);
  const daFase = fase.treinos[0].blocos.find((b) => b.rounds).chamadas;
  return telaCheia(base, {
    titulo: 'Timer livre',
    registro: { tipo: 'livre', titulo: 'Timer livre' },
    blocos: () => { const r = ler().perfil.round; return [{ tipo: 'livre', rounds: r.rounds, duracaoSeg: r.duracaoSeg, descansoSeg: r.descansoSeg, chamadas: chamar ? daFase : [] }]; },
    antes: [
      el('p', { classe: 'suave' }, 'Só o cronômetro de rounds, para usar no saco de pancada.'),
      el('div', { classe: 'painel' }, ajustesRound({ chamadas: false }),
        el('div', { classe: 'campo' }, el('span', { classe: 'rotulo' }, `Chamar combinações da fase ${fase.fase}`),
          opcoes('Chamar combinações', [[false, 'Não'], [true, 'Sim']], chamar, (v) => { chamar = v; velocidade.hidden = !v; })),
        velocidade),
      el('p', { classe: 'aviso' }, 'Aqueça antes. Pare se sentir dor nas articulações.'),
    ],
  });
}

function telaCheia(base, { titulo, blocos, antes, registro }) {
  const palco = el('div');
  let player = null;
  const comecar = () => {
    player = criarPlayer(base, blocos(), {
      aoFim(seg) {
        player.limpar(true);
        player = null;
        if (seg < MINIMO) { palco.replaceChildren(...rapido()); window.scrollTo(0, 0); return; }
        // Salva já, para não perder o treino se o app fechar antes da nota
        const id = registrarTreino(base.programa, { ...registro, segundos: seg });
        location.replace(`#/registro/${id}/novo`);
      },
    });
    palco.replaceChildren(player.conteudo);
    window.scrollTo(0, 0);
    player.iniciar();
  };
  const rapido = () => [
    el('h1', {}, 'Treino encerrado'),
    el('p', { style: 'margin-top:12px' }, 'Durou menos de 1 minuto, então não foi registrado.'),
    el('a', { classe: 'botao principal', href: '#/hoje' }, 'Voltar para Hoje'),
  ];
  palco.append(
    el('a', { classe: 'voltar', href: '#/hoje' }, '‹ Hoje'),
    el('h1', {}, lado(titulo)),
    ...antes.flat(),
    ...(telaAcesa.disponivel ? [] : [el('p', { classe: 'aviso' }, 'Este navegador não mantém a tela acesa. Aumente o tempo de tela nas configurações do celular antes de começar.')]),
    el('div', { classe: 'rodape-fixo' }, el('button', { type: 'button', classe: 'principal', onclick: comecar }, 'Começar')),
  );
  return { conteudo: palco, limpar: () => player?.limpar() };
}

function criarPlayer({ programa, funds, anim, criarMiniatura }, blocos, { aoFim }) {
  const mini = criarMiniatura(anim);
  const ritmo = RITMO[ler().perfil.round.velocidadeChamadas] ?? RITMO.lenta;
  const trechos = montarTrechos(blocos);
  const total = trechos.reduce((s, t) => s + t.dur, 0);

  // --- Tela ---
  const nome = el('h1', { classe: 'pl-nome' });
  const conta = el('p', { classe: 'pl-conta' });
  const tempo = el('div', { classe: 'pl-tempo', role: 'timer' });
  const frase = el('div', { classe: 'pl-frase' });
  const nomes = el('p', { classe: 'pl-nomes' });
  const notaProf = el('p', { classe: 'pl-correcao' });
  const barra = el('i');
  const avisoTela = el('p', { classe: 'pl-aviso', role: 'status', hidden: true }, 'O celular não deixou manter a tela acesa. Ela pode apagar no meio do treino.');
  const btPausa = el('button', { type: 'button', classe: 'pl-pausa', onclick: () => pausar(rel.rodando) });
  const btPular = el('button', { type: 'button', onclick: () => { ligarSom(); rel.pular(); if (pausado()) pausar(false); } });
  const btFim = el('button', { type: 'button', onclick: () => perguntar(true) }, 'Encerrar');
  const btRegistrar = el('button', { type: 'button', onclick: () => aoFim(rel.treinado) }, 'Encerrar e registrar');
  const btSair = el('button', { type: 'button', onclick: () => { location.hash = '#/hoje'; } });
  const pergunta = el('div', { classe: 'pl-pergunta', role: 'alertdialog', 'aria-label': 'Encerrar o treino?', hidden: true },
    el('p', {}, 'Encerrar o treino?'),
    el('button', { type: 'button', classe: 'principal', onclick: () => { perguntar(false); pausar(false); } }, 'Continuar treinando'),
    btRegistrar,
    btSair);
  const conteudo = el('section', { classe: 'player' },
    el('div', { classe: 'pl-barra' }, barra),
    el('div', { classe: 'pl-topo' }, nome, conta),
    avisoTela,
    tempo,
    el('div', { classe: 'pl-meio' }, mini.conteudo, el('div', { classe: 'pl-textos' }, frase, nomes, notaProf)),
    el('div', { classe: 'pl-botoes' }, btPausa, btPular, btFim),
    pergunta);

  // --- Chamadas ---
  let proxima = Infinity, ultima = null, instrucao = -1, avisou10 = false;
  const temChamadas = (t) => (t.tipo === 'round' || t.tipo === 'tecnica') && t.dados.chamadas?.length > 0;

  function chamar(t) {
    const lista = t.dados.chamadas.filter((c) => c !== ultima || t.dados.chamadas.length < 2);
    const ch = lista[Math.floor(Math.random() * lista.length)];
    ultima = ch;
    falar(falaDaChamada(ch));
    const partes = ch.split('-').map((p) => el('span', { classe: /\d/.test(p) ? '' : 'palavra' }, lado(p)));
    frase.className = `pl-frase ${/\d/.test(ch) ? 'golpes' : ''}`;
    frase.replaceChildren(...partes);
    const doApp = ch === 'jab'; // exercício de aparar: o soco chamado é o do adversário
    nomes.textContent = doApp ? 'Apare com a mão de trás' : /\d/.test(ch) ? lado(ch.split('-').map((p) => programa.golpes[p] ?? p).join(', ').toLowerCase()) : '';
    mini.combinar(ch, {
      vel: ritmo.vel, espera: ESPERA,
      vista: t.tipo === 'tecnica' ? 'frente' : 'costas', // a técnica é feita de frente para o espelho
      aoEtapa: (k) => partes.forEach((p, i) => p.classList.toggle('agora', i === k)),
      aoFim: () => partes.forEach((p) => p.classList.remove('agora')),
    });
    return (mini.duracao(ch) || 0) / ritmo.vel + ESPERA;
  }

  function limparTextos(texto = '', detalhe = '') {
    frase.className = 'pl-frase texto';
    frase.textContent = lado(texto);
    nomes.textContent = lado(detalhe);
  }

  // --- O que acontece em cada trecho ---
  const seguinte = (t) => `Round ${t.round} de ${t.rounds}`;
  function entrar(t, anterior, pulou) {
    avisou10 = false; proxima = Infinity; ultima = null; instrucao = -1;
    conteudo.dataset.tipo = t.tipo;
    conteudo.classList.remove('sem-boneco');
    notaProf.textContent = t.dados.correcao ? `Professor: ${t.dados.correcao}` : '';
    btPular.textContent = t.tipo === 'descanso' ? 'Pular descanso' : t.tipo === 'preparar' ? 'Pular espera' : rel.puloDoBloco ? 'Pular bloco' : 'Pular round';
    nome.textContent = NOMES[t.dados.tipo];
    conta.textContent = t.rounds ? seguinte(t) : `Bloco ${t.bloco + 1} de ${blocos.length}`;

    if (anterior?.tipo === 'round' && !pulou) avisar.fim();
    else if (t.tipo === 'round') avisar.inicio();
    else avisar.troca();

    if (t.tipo === 'preparar') {
      nome.textContent = NOMES.preparar;
      limparTextos('Entre na guarda', `A seguir: ${NOMES[t.dados.tipo].toLowerCase()}`);
      mini.guarda();
      falar('Prepare-se. Entre na guarda.');
    } else if (t.tipo === 'descanso') {
      nome.textContent = 'Descanso';
      conta.textContent = `A seguir: ${seguinte(t).toLowerCase()}`;
      limparTextos('Solte os braços e respire');
      mini.guarda();
      falar('Descanso');
    } else if (t.tipo === 'round') {
      nome.textContent = seguinte(t);
      conta.textContent = t.dados.tipo === 'sombra' ? 'Sombra' : NOMES[t.dados.tipo];
      limparTextos(temChamadas(t) ? 'Volte à guarda depois de cada chamada' : 'Mantenha a guarda alta');
      mini.guarda();
      falar(`Round ${t.round}`);
      if (temChamadas(t)) proxima = 3;
    } else if (t.tipo === 'tecnica') {
      const f = funds.find((x) => x.id === t.dados.fundamento);
      nome.textContent = lado(f.nome);
      conta.textContent = `${NOMES.tecnica} · bloco ${t.bloco + 1} de ${blocos.length}`;
      const como = [f.exercicio.como, ...(t.dados.instrucoes ?? [])].join(' ');
      limparTextos(f.exercicio.titulo, como);
      falar(lado(`${NOMES.tecnica}: ${f.nome}. ${f.exercicio.titulo}. ${como}`).replace(/\d(?:-\d)+ \(([^)]+)\)/g, '$1')); // “1-2 (jab e direto)” é lido “jab e direto”
      if (t.dados.correcao) falar(`O professor corrigiu: ${t.dados.correcao}`, { juntar: true });
      const def = anim.movimentos[f.id];
      mini.repetir(f.id, def.vista);
      if (temChamadas(t)) proxima = 18; // tempo para ouvir o exercício e ver o movimento
    } else {
      conteudo.classList.add('sem-boneco');
      falar(NOMES[t.tipo]);
    }
  }

  function tique(t, decorrido, resta) {
    tempo.textContent = relogio(resta);
    const feito = trechos.slice(0, rel.i).reduce((s, x) => s + x.dur, 0) + decorrido;
    barra.style.transform = `scaleX(${Math.min(1, feito / total)})`;

    if (t.tipo === 'round' && !avisou10 && resta <= 10) { avisou10 = true; if (resta > 8) avisar.dezSegundos(); }

    if (t.dados.instrucoes && t.tipo !== 'tecnica' && t.tipo !== 'round') {
      const k = instrucaoEm(t, decorrido), vez = t.dados.trocaSeg ? Math.floor(decorrido / t.dados.trocaSeg) : k;
      if (vez !== instrucao) {
        const primeira = instrucao === -1;
        instrucao = vez;
        const texto = t.dados.instrucoes[k], depois = t.dados.instrucoes[(k + 1) % t.dados.instrucoes.length];
        const temMais = t.dados.trocaSeg ? decorrido + t.dados.trocaSeg < t.dur : k + 1 < t.dados.instrucoes.length;
        limparTextos(texto, temMais ? `Depois: ${depois.toLowerCase()}` : '');
        if (!primeira) avisar.troca();
        falar(lado(texto.replace(/\b(\d+) s\b/g, '$1 segundos')), { juntar: primeira });
      }
    }

    // A última chamada tem que caber antes do fim do round
    if (decorrido >= proxima) {
      if (resta < 6) proxima = Infinity;
      else {
        const dura = chamar(t);
        proxima = decorrido + Math.max(ritmo.de + Math.random() * (ritmo.ate - ritmo.de), dura + 0.8);
      }
    }
  }

  const rel = new Relogio(trechos, {
    aoEntrar: entrar,
    aoTique: tique,
    aoFim: (anterior, pulou) => { if (!pulou && anterior.tipo === 'round') avisar.fim(); else avisar.troca(); falar('Treino concluído'); aoFim(rel.treinado); },
  });

  const pausado = () => !rel.rodando;
  function pausar(sim) {
    if (sim) { rel.pausar(); calar(); } else { ligarSom(); rel.continuar(); }
    mini.pausar(sim);
    conteudo.classList.toggle('pausado', sim);
    btPausa.textContent = sim ? 'Continuar' : 'Pausar';
  }
  function perguntar(sim) {
    if (sim) pausar(true);
    btRegistrar.hidden = rel.treinado < MINIMO;
    btSair.textContent = btRegistrar.hidden ? 'Encerrar' : 'Sair sem registrar';
    pergunta.hidden = !sim;
    if (sim) pergunta.querySelector('button').focus();
  }

  // O botão voltar do Android pergunta antes de encerrar
  const aoVoltar = () => {
    if (location.hash !== endereco) return; // foi para outra tela de propósito
    history.pushState(null, '', endereco);
    perguntar(true);
  };
  const endereco = location.hash;

  return {
    conteudo,
    iniciar() {
      history.pushState(null, '', endereco);
      window.addEventListener('popstate', aoVoltar);
      ligarSom();
      // O aparelho pode negar, por exemplo com pouca bateria
      telaAcesa.ligar().then(() => {
        if (telaAcesa.ativa || !telaAcesa.disponivel) return;
        avisoTela.hidden = false;
        setTimeout(() => { avisoTela.hidden = true; }, 12000);
      });
      rel.iniciar();
      pausar(false);
      rel.tique();
    },
    limpar(ateOFim = false) {
      rel.parar();
      window.removeEventListener('popstate', aoVoltar);
      telaAcesa.desligar();
      if (!ateOFim) calar(); // no fim, deixa a voz terminar a última frase
      mini.limpar();
    },
  };
}
