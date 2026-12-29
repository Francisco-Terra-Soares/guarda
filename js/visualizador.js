// Visualizador 3D: tela, câmera girável, controles, legenda e "Ver o erro".
import * as THREE from './vendor/three.module.min.js';
import { Movimento } from './animacao.js';
import { Cena, VISTAS, posicionarCamera, vistaDe } from './cena.js';
import { el, lado, marcar, opcoes } from './util.js';
import { canhoto } from './store.js';

const ICONE = {
  tocar: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',
  pausar: '<svg viewBox="0 0 24 24"><path d="M6 4h4.500v16H6zM13.500 4H18v16h-4.500z"/></svg>',
  antes: '<svg viewBox="0 0 24 24"><path d="M6 5h2.500v14H6zM19 5v14l-9-7z"/></svg>',
  depois: '<svg viewBox="0 0 24 24"><path d="M15.500 5H18v14h-2.500zM5 5v14l9-7z"/></svg>',
  laco: '<svg viewBox="0 0 24 24"><path d="M4 11V9.500A3.500 3.500 0 0 1 7.500 6H20m-3-3 3 3-3 3M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H4m3 3-3-3 3-3"/></svg>',
};
const QUADRO = 1 / 24; // passo do avanço quadro a quadro, em segundos do movimento

const DICAS = {
  frente: 'Como no espelho: o lado esquerdo da tela é o seu lado esquerdo.',
  lateral: 'De lado. Toque de novo em Lateral para ver do outro lado.',
  cima: 'De cima: a frente do boneco aponta para o alto da tela.',
  costas: 'De costas: esquerda e direita são iguais às suas.',
};

// As combinações passam `criar` (monta o movimento) e `legendar` (escreve a legenda da etapa).
export function criarVisualizador(def, poses, { criar, legendar } = {}) {
  const invertido = canhoto();
  const estado = { t: 0, tocando: true, vel: 0.5, laco: true, vista: def.vista, erro: null, sujo: true };
  const cam = vistaDe(def, def.vista);
  let destino = null;

  // --- Elementos ---
  const canvas = el('canvas', { 'aria-label': `Animação: ${lado(def.nome)}. Arraste para girar.`, role: 'img' });
  const legenda = el('div', { classe: 'visor-legenda' });
  const dica = el('p', { classe: 'visor-dica' });
  const rotulo = el('span', { classe: 'visor-rotulo', hidden: true }, '45°');
  const barra = el('i');
  const quadro = el('div', { classe: 'visor-quadro' }, canvas, rotulo);

  const btTocar = el('button', { type: 'button', classe: 'tocar', onclick: () => tocar(!estado.tocando) });
  const btLaco = el('button', {
    type: 'button', classe: 'laco', 'aria-label': 'Repetir sem parar', 'aria-pressed': 'true', html: ICONE.laco,
    onclick: () => { estado.laco = !estado.laco; btLaco.setAttribute('aria-pressed', String(estado.laco)); },
  });
  const grupoVistas = opcoes('Vista', [['frente', 'Frente'], ['lateral', 'Lateral'], ['cima', 'De cima'], ['costas', 'Costas']], estado.vista, (v) => irPara(v, v === estado.vista));

  const explica = el('p', { classe: 'visor-explica', hidden: true });
  const lista = el('div', { classe: 'visor-erros', hidden: true, role: 'group', 'aria-label': 'Erros comuns' });
  def.erros.forEach((e, i) => lista.append(el('button', {
    type: 'button', 'aria-pressed': 'false', onclick: () => usarErro(i),
  }, lado(e.nome))));
  const btErro = el('button', {
    type: 'button', classe: 'ver-erro',
    onclick: () => (lista.hidden ? usarErro(0) : usarErro(null)),
  }, 'Ver o erro');

  const caixa = el('section', { classe: 'visor' },
    quadro,
    el('div', { classe: 'visor-tempo' }, barra),
    legenda,
    el('div', { classe: 'visor-controles' },
      el('div', { classe: 'visor-linha' },
        el('button', { type: 'button', 'aria-label': 'Quadro anterior', html: ICONE.antes, onclick: () => passo(-1) }),
        btTocar,
        el('button', { type: 'button', 'aria-label': 'Próximo quadro', html: ICONE.depois, onclick: () => passo(1) }),
        btLaco),
      grupoVistas, dica,
      opcoes('Velocidade', [[0.25, '0,25x'], [0.5, '0,5x'], [1, '1x']], estado.vel, (v) => { estado.vel = v; }),
      def.erros.length > 0 && btErro, lista, explica));

  // --- Cena ---
  let render;
  try {
    render = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  } catch {
    return {
      conteudo: el('p', { classe: 'visor-vazio' }, 'Este aparelho não conseguiu abrir a animação 3D. O texto abaixo continua valendo.'),
      limpar() {},
    };
  }
  let nitidez = Math.min(window.devicePixelRatio || 1, 2);
  render.setPixelRatio(nitidez);
  const cena = new Cena(poses);
  const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 20);

  const espelhado = () => VISTAS[estado.vista].espelho === true;
  const mundoVirado = () => espelhado() !== invertido;

  let mov;
  function usarMovimento() {
    mov = criar ? criar() : new Movimento(def, poses, estado.erro == null ? null : def.erros[estado.erro]);
    cena.usar(mov);
    estado.t = 0;
    estado.etapa = -1;
    tocar(true);
  }

  function usarErro(i) {
    estado.erro = i;
    const e = i == null ? null : def.erros[i];
    lista.hidden = explica.hidden = !e;
    btErro.textContent = e ? 'Voltar ao movimento certo' : 'Ver o erro';
    caixa.classList.toggle('errado', !!e);
    [...lista.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    if (e) explica.textContent = lado(e.explica);
    irPara(e ? e.vista : def.vista);
    usarMovimento();
  }

  function irPara(nome, outroLado = false) {
    const viradoAntes = mundoVirado();
    estado.vista = nome;
    marcar(grupoVistas, nome);
    dica.textContent = DICAS[nome];
    const v = vistaDe(def, nome, def.erros[estado.erro]);
    if (outroLado && nome === 'lateral' && Math.abs(Math.abs(cam.az) - 90) < 1) v.az = -cam.az;
    cena.espelhar(mundoVirado());
    if (viradoAntes !== mundoVirado()) { Object.assign(cam, v); destino = null; } // ao virar o espelho, corta direto
    else {
      cam.az = ((cam.az % 360) + 360) % 360;
      let az = ((v.az % 360) + 360) % 360;
      if (az - cam.az > 180) az -= 360; else if (cam.az - az > 180) az += 360;
      destino = { ...v, az };
    }
    estado.sujo = true;
  }

  function tocar(sim) {
    if (sim && estado.t >= mov.duracao) estado.t = 0;
    estado.tocando = sim;
    btTocar.innerHTML = sim ? ICONE.pausar : ICONE.tocar;
    btTocar.setAttribute('aria-label', sim ? 'Pausar' : 'Tocar');
    estado.sujo = true;
  }
  function passo(d) {
    tocar(false);
    const n = Math.round(estado.t / QUADRO) + d, total = Math.floor(mov.duracao / QUADRO);
    estado.t = ((n + total + 1) % (total + 1)) * QUADRO;
  }

  // --- Girar com um dedo, aproximar com dois ---
  const dedos = new Map();
  let abertura = 0;
  const distDedos = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dedos.size === 2) abertura = distDedos();
    destino = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = dedos.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (dedos.size === 1) {
      cam.az -= dx * 0.5 * (invertido ? -1 : 1);
      cam.el = Math.min(88, Math.max(1.5, cam.el - dy * 0.4));
      // Na vista de espelho a imagem está virada; atrás do boneco ela mostraria o lado errado.
      if (espelhado()) cam.az = Math.min(75, Math.max(-75, cam.az > 180 ? cam.az - 360 : cam.az));
    } else if (dedos.size === 2) {
      const d = distDedos();
      zoom(abertura / d); abertura = d;
    }
    estado.sujo = true;
  });
  const soltar = (e) => dedos.delete(e.pointerId);
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(1 + e.deltaY * 0.001); }, { passive: false });
  function zoom(f) { destino = null; cam.dist = Math.min(5.5, Math.max(1.4, cam.dist * f)); estado.sujo = true; }

  // --- Laço de desenho: só roda com a animação na tela ---
  let visivel = false, vivo = true, pedido = 0, antes = 0, lentos = 0;
  const ver = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; agendar(); }, { threshold: 0.05 });
  const aoTrocarAba = () => agendar();
  document.addEventListener('visibilitychange', aoTrocarAba);
  const medir = new ResizeObserver(() => { ajustar(); });
  function ajustar() {
    const { clientWidth: w, clientHeight: h } = quadro;
    if (!w || !h) return;
    render.setPixelRatio(nitidez);
    render.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    estado.sujo = true;
  }
  function agendar() {
    if (vivo && visivel && !document.hidden && !pedido) { antes = 0; pedido = requestAnimationFrame(desenhar); }
  }
  const ponto = new THREE.Vector3();
  function desenhar(agora) {
    pedido = 0;
    if (!vivo || !visivel || document.hidden) return;
    const dt = antes ? Math.min(0.1, (agora - antes) / 1000) : 0;
    antes = agora;

    // Celular lento: diminui a nitidez para manter perto de 30 quadros por segundo
    if (estado.tocando && dt > 0.036) { if (++lentos > 40 && nitidez > 0.8) { nitidez *= 0.75; lentos = 0; ajustar(); } }
    else if (lentos > 0) lentos -= 0.5;

    if (estado.tocando) {
      estado.t += dt * estado.vel;
      if (estado.t >= mov.duracao) {
        if (estado.laco) estado.t %= mov.duracao;
        else { estado.t = mov.duracao; tocar(false); }
      }
      estado.sujo = true;
    }
    if (destino) {
      const f = 1 - Math.exp(-dt * 9);
      let falta = 0;
      for (const k of ['az', 'el', 'dist', 'alvoY', 'alvoZ']) { const d = destino[k] - cam[k]; cam[k] += d * f; falta = Math.max(falta, Math.abs(d)); }
      if (falta < 0.05) { Object.assign(cam, destino); destino = null; }
      estado.sujo = true;
    }

    if (estado.sujo) {
      estado.sujo = false;
      const etapa = cena.atualizar(estado.t, estado.tocando && dt ? dt * 8 : 1, cam.el < 30);
      if (etapa !== estado.etapa) {
        estado.etapa = etapa;
        const { texto } = mov.etapas[etapa];
        if (legendar) legendar(legenda, etapa, texto); else legenda.textContent = lado(texto);
      }
      posicionarCamera(camera, cam, invertido);
      render.render(cena.cena, camera);
      barra.style.transform = `scaleX(${estado.t / mov.duracao})`;

      const angulo = mov.etapas[etapa].marcas?.includes('angulo');
      rotulo.hidden = !angulo && !def.oponente;
      if (!rotulo.hidden) {
        const pe = poses.guarda.peD;
        if (angulo) { rotulo.textContent = '45°'; ponto.set(pe.x - 0.17, 0.01, pe.z + 0.4); }
        else { rotulo.textContent = 'Oponente'; ponto.set(0, 0.01, def.oponente.z + 0.42); }
        cena.mundo.localToWorld(ponto).project(camera);
        rotulo.style.transform = `translate(${(ponto.x + 1) / 2 * quadro.clientWidth}px, ${(1 - ponto.y) / 2 * quadro.clientHeight}px) translate(-50%, -50%)`;
      }
    }
    pedido = requestAnimationFrame(desenhar);
  }

  usarMovimento();
  cena.espelhar(mundoVirado());
  dica.textContent = DICAS[estado.vista];

  return {
    conteudo: caixa,
    aoEntrar() { ajustar(); ver.observe(quadro); medir.observe(quadro); },
    limpar() {
      vivo = false;
      cancelAnimationFrame(pedido);
      ver.disconnect(); medir.disconnect();
      document.removeEventListener('visibilitychange', aoTrocarAba);
      cena.descartar();
      render.dispose();
      render.forceContextLoss();
    },
  };
}
