// Boneco pequeno do player: faz a combinação chamada ou repete o movimento da técnica.
import * as THREE from '../vendor/three.module.min.js';
import { Combinacao, Movimento } from '../animacao.js';
import { Cena, VISTAS, posicionarCamera, vistaDe } from '../cena.js';
import { el } from '../util.js';
import { canhoto } from '../store.js';

export function criarMiniatura(dados) {
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  const caixa = el('div', { classe: 'mini' }, canvas);
  let render;
  try {
    render = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    const nada = () => {};
    return { conteudo: null, combinar: () => 0, repetir: nada, guarda: nada, pausar: nada, velocidade: nada, limpar: nada, duracao: () => 0 };
  }
  render.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const cena = new Cena(dados.poses);
  cena.cena.background = null;
  cena.mostrarSilhueta = false;
  const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 20);
  const invertido = canhoto();

  const prontas = new Map();
  const combinacao = (ch) => {
    if (!prontas.has(ch)) prontas.set(ch, new Combinacao(ch, dados));
    return prontas.get(ch);
  };

  // atual: { mov, t, vel, laco, vista, aoEtapa }
  let atual = null, parte = -1, pausado = false, sujo = true, vivo = true, pedido = 0, antes = 0, deslocado = false;

  function mostrar(novo) {
    // Se terminou fora do lugar, volta ao centro com uma transição curta, sem andar para trás.
    if (deslocado) { canvas.classList.remove('volta'); void canvas.offsetWidth; canvas.classList.add('volta'); }
    deslocado = false;
    atual = { t: 0, vel: 1, laco: false, ...novo };
    parte = -1;
    sujo = true;
    cena.usar(atual.mov);
    cena.espelhar((VISTAS[atual.vista].espelho === true) !== invertido);
    agendar();
  }

  const parada = new Movimento({ duracao: 1, quadros: [{ t: 0, pose: 'guarda' }], etapas: [{ ate: 1, texto: '' }] }, dados.poses);

  function ajustar() {
    const { clientWidth: w, clientHeight: h } = caixa;
    if (!w || !h) return;
    render.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    sujo = true;
    agendar();
  }
  const medir = new ResizeObserver(ajustar);
  medir.observe(caixa);

  function agendar() { if (vivo && !pedido) { antes = 0; pedido = requestAnimationFrame(desenhar); } }

  function desenhar(agora) {
    pedido = 0;
    if (!vivo || !atual) return;
    // Até 30 quadros por segundo, para poupar bateria
    if (antes && agora - antes < 30) { pedido = requestAnimationFrame(desenhar); return; }
    const dt = antes ? Math.min(0.1, (agora - antes) / 1000) : 0;
    antes = agora;
    const { mov } = atual;
    if (!pausado && dt) {
      atual.t += dt * atual.vel;
      if (atual.t >= mov.duracao) {
        if (atual.laco) atual.t %= mov.duracao; else atual.t = mov.duracao;
      }
      sujo = true;
    }
    if (sujo) {
      sujo = false;
      const t = Math.max(0, atual.t), etapa = cena.atualizar(t, dt ? dt * 10 : 1, atual.vista === 'cima');
      if (etapa !== parte && atual.t >= 0) { parte = etapa; atual.aoEtapa?.(etapa, mov.etapas[etapa]); }
      const v = vistaDe(mov.def, atual.vista);
      if (camera.aspect < 0.95) v.dist *= 0.95 / camera.aspect; // tela estreita: afasta para caber
      posicionarCamera(camera, v, invertido);
      render.render(cena.cena, camera);
    }
    const acabou = !atual.laco && atual.t >= mov.duracao;
    if (acabou && !atual.fim) { atual.fim = true; deslocado = !!mov.fica; atual.aoFim?.(); }
    // Parado, não desenha: a cena só gasta bateria quando há movimento
    if (!pausado && !acabou) pedido = requestAnimationFrame(desenhar);
  }

  return {
    conteudo: caixa,
    duracao: (ch) => combinacao(ch).duracao,
    combinar(ch, { vel = 1, espera = 0, vista = 'costas', laco = false, aoEtapa, aoFim } = {}) {
      mostrar({ mov: combinacao(ch), vel, t: -espera * vel, vista, laco, aoEtapa, aoFim });
    },
    repetir(id, vista, aoEtapa) { mostrar({ mov: new Movimento(dados.movimentos[id], dados.poses), vel: 0.5, laco: true, vista, aoEtapa }); },
    guarda(vista = 'costas') { mostrar({ mov: parada, vista }); },
    velocidade(v) { atual.vel = v; },
    pausar(sim) { pausado = sim; sujo = true; agendar(); },
    limpar() {
      vivo = false;
      cancelAnimationFrame(pedido);
      medir.disconnect();
      cena.descartar();
      render.dispose();
      render.forceContextLoss();
    },
  };
}
