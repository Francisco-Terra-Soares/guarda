// Folha de contato: vários instantes de um movimento em uma imagem só.
// Uso: teste.html?folha=direto  ou  teste.html?folha=direto&erros=1  ou  teste.html?folha=1-2-3
import * as THREE from './vendor/three.module.min.js';
import { Combinacao, Movimento } from './animacao.js';
import { Cena, VISTAS, posicionarCamera, vistaDe } from './cena.js';

export function folha(dados, id, erros) {
  const { poses, movimentos } = dados;
  const def = movimentos[id] ?? {}, combo = !movimentos[id];
  const largura = Math.min(innerWidth, 1200), cols = 6, lado = Math.floor(largura / cols);
  // Certo: uma linha por vista. Erros: uma linha por erro, na vista em que ele aparece no app.
  const linhas = erros ? def.erros.map((e) => [e, e.vista]) : Object.keys(VISTAS).map((v) => [null, v]);
  const alt = lado + 30;
  const c = document.createElement('canvas');
  const dpr = Math.min(devicePixelRatio, 2);
  c.width = largura * dpr; c.height = alt * linhas.length * dpr;
  c.style.cssText = `width:${largura}px;height:${alt * linhas.length}px;display:block`;
  const x = c.getContext('2d');
  x.scale(dpr, dpr);
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(dpr); r.setSize(lado, lado);
  const cam = new THREE.PerspectiveCamera(33, 1, 0.1, 20);
  linhas.forEach(([erro, vista], j) => {
    const mov = combo ? new Combinacao(id, dados) : new Movimento(def, poses, erro), cena = new Cena(poses);
    cena.usar(mov);
    // Um instante perto do fim de cada etapa e, se sobrar espaço, outros espalhados
    const fins = combo ? mov.trechos.map((x) => x.desloca + x.pico) : mov.etapas.map((e) => e.ate - 0.03);
    const extra = Array.from({ length: 12 }, (_, i) => mov.duracao * (i + 0.5) / 12);
    const ts = fins.length > cols ? Array.from({ length: cols }, (_, i) => fins[Math.round(i * (fins.length - 1) / (cols - 1))]) : [...fins];
    while (ts.length < cols) ts.push(extra.reduce((a, b) => (Math.min(...ts.map((t) => Math.abs(t - b))) > Math.min(...ts.map((t) => Math.abs(t - a))) ? b : a)));
    ts.sort((a, b) => a - b).forEach((t, i) => {
      const etapa = cena.atualizar(t, 1, vista === 'cima');
      cena.espelhar(VISTAS[vista].espelho === true);
      posicionarCamera(cam, vistaDe(def, vista, erro), false);
      r.render(cena.cena, cam);
      x.drawImage(r.domElement, i * lado, j * alt + 30, lado - 2, lado - 2);
      x.fillStyle = erro ? '#ff8a7d' : '#ffc53d'; x.font = '10px sans-serif';
      x.fillText(`${t.toFixed(2)} s`, i * lado + 2, j * alt + 12);
      x.fillText(mov.etapas[etapa].texto, i * lado + 2, j * alt + 25, lado - 6);
    });
    cena.descartar();
  });
  r.dispose(); r.forceContextLoss();
  document.body.replaceChildren(c);
}
