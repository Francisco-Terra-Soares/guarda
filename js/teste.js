// Página de teste: todas as animações lado a lado, nas quatro vistas, com medidas automáticas.
import * as THREE from './vendor/three.module.min.js';
import { Combinacao, Movimento } from './animacao.js';
import { Boneco } from './boneco.js';
import { Cena, VISTAS, posicionarCamera, vistaDe } from './cena.js';

const dados = await (await fetch('data/animacoes.json')).json();
const { poses } = dados;
const movimentos = { ...dados.movimentos, ...dados.golpes };
const programa = await (await fetch('data/programa.json')).json();
const $ = (id) => document.getElementById(id);
const so = new URLSearchParams(location.search).get('so');

const render = new THREE.WebGLRenderer({ canvas: $('tela3d'), antialias: true, alpha: true });
render.setPixelRatio(Math.min(devicePixelRatio, 2));
const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 20);
let linhas = [];

function montar() {
  linhas.forEach((l) => l.cena.descartar());
  $('linhas').replaceChildren();
  linhas = [];
  for (const [id, def] of Object.entries(movimentos)) {
    if (so && so !== id) continue;
    for (const erro of $('erros').checked ? def.erros : [null]) {
      const mov = new Movimento(def, poses, erro);
      const cena = new Cena(poses);
      cena.usar(mov);
      const div = document.createElement('div');
      div.className = 'linha';
      const h = document.createElement('h3'); h.textContent = def.nome + (erro ? ` (erro): ${erro.nome}` : '');
      const p = document.createElement('p');
      div.append(h, p);
      const celulas = Object.keys(VISTAS).map((v) => { const c = document.createElement('div'); c.className = 'celula'; c.title = v; div.append(c); return [v, c]; });
      $('linhas').append(div);
      linhas.push({ mov, cena, p, celulas });
    }
  }
}

let tocando = true, fase = 0, relogio = 0, antes = 0;
$('tocar').onclick = () => { tocando = !tocando; $('tocar').textContent = tocando ? 'Pausar' : 'Tocar'; };
$('tempo').oninput = (e) => { tocando = false; $('tocar').textContent = 'Tocar'; fase = +e.target.value; };
$('erros').onchange = montar;

function desenhar(agora) {
  const dt = antes ? (agora - antes) / 1000 : 0; antes = agora;
  if (tocando) relogio += dt * $('vel').value;
  const w = innerWidth, h = innerHeight;
  if (render.domElement.width !== Math.floor(w * render.getPixelRatio()) || render.domElement.height !== Math.floor(h * render.getPixelRatio())) render.setSize(w, h, false);
  render.setScissorTest(false); render.setClearColor(0, 0); render.clear(); render.setScissorTest(true);
  const canhoto = $('canhoto').checked, topo = $('painel').getBoundingClientRect().bottom;
  for (const l of linhas) {
    const t = tocando ? relogio % l.mov.duracao : fase * l.mov.duracao;
    const etapa = l.cena.atualizar(t);
    const texto = `${t.toFixed(2)} s · ${l.mov.etapas[etapa].texto}`;
    if (l.p.textContent !== texto) l.p.textContent = texto;
    for (const [v, c] of l.celulas) {
      l.cena.atualizar(t, 1, v === 'cima');
      const r = c.getBoundingClientRect();
      const altura = r.bottom - Math.max(r.top, topo);
      if (altura <= 0 || r.top > h) continue;
      render.setViewport(r.left, h - r.bottom, r.width, r.height);
      render.setScissor(r.left, h - r.bottom, r.width, altura);
      l.cena.espelhar((VISTAS[v].espelho === true) !== canhoto);
      const vista = vistaDe(l.mov.def, v, l.mov.erro); vista.az += +$('giro').value;
      posicionarCamera(camera, vista, canhoto);
      render.render(l.cena.cena, camera);
    }
  }
  requestAnimationFrame(desenhar);
}

// ---------- Conferência ----------
const corpo = $('conferencia').tBodies[0];
const graus = 180 / Math.PI;
const n = (v, c = 0) => v.toFixed(c).replace('.', ',');
const falhas = [];
function conferir(nome, oque, medida, ok) {
  const tr = corpo.insertRow();
  for (const x of [nome, oque, medida]) tr.insertCell().textContent = x;
  const td = tr.insertCell(); td.textContent = ok ? 'certo' : 'FALHOU'; td.className = ok ? 'ok' : 'falha';
  if (!ok) falhas.push(`${nome}: ${oque} (${medida})`);
}
const amostrar = (def, erro = null) => amostras(new Movimento(def, poses, erro));
function amostras(mov) {
  const b = new Boneco(), lista = [];
  for (let t = 0; t <= mov.duracao + 1e-6; t += 0.01) {
    const pose = mov.em(t); b.aplicar(pose);
    lista.push({ t, pose, golpe: mov.golpeEm(t) && new THREE.Vector3(...mov.golpeEm(t).pos), J: Object.fromEntries(Object.entries(b.juntas).map(([k, v]) => [k, v.clone?.() ?? v])) });
  }
  return lista;
}
const angulo = (a, b, c) => a.clone().sub(b).angleTo(c.clone().sub(b)) * graus;
const cotovelo = (q, s) => angulo(q.J[`ombro${s}`], q.J[`cotovelo${s}`], q.J[`mao${s}`]);
const joelho = (q, s) => angulo(q.J[`bacia${s}`], q.J[`joelho${s}`], q.J[`tornozelo${s}`]);
// Momento em que um valor completa 15% do caminho entre o início e o pico
const inicioDe = (L, f, ate) => {
  const v0 = f(L[0]), pico = f(L.find((q) => q.t >= ate));
  return L.find((q) => Math.abs(f(q) - v0) >= 0.15 * Math.abs(pico - v0)).t;
};
const desvioDaReta = (pts) => {
  const a = pts[0], d = pts.at(-1).clone().sub(a).normalize();
  return Math.max(...pts.map((p) => { const v = p.clone().sub(a); return v.addScaledVector(d, -v.dot(d)).length(); }));
};

const S = Object.fromEntries(Object.entries(movimentos).map(([id, d]) => [id, amostrar(d)]));
for (const [id, def] of Object.entries(movimentos)) {
  for (const [rot, L, errado] of [[def.nome, S[id], false], ...def.erros.map((e) => [`${def.nome}, erro "${e.nome}"`, amostrar(def, e), true])]) {
    const perna = Math.max(...L.flatMap((q) => [q.J.pernaEsticadaE, q.J.pernaEsticadaD]));
    conferir(rot, 'Pés alcançam o chão sem soltar da perna', `${n(perna * 100, 1)}% do comprimento`, perna <= 1.0005);
    const braco = Math.max(...L.flatMap((q) => [q.J.bracoEsticadoE, q.J.bracoEsticadoD]));
    if (!errado) conferir(rot, 'Braço nunca chega à extensão total', `${n(braco * 100, 1)}% do comprimento`, braco < 0.985);
    // A luva não pode atravessar a cabeça
    const perto = Math.min(...L.flatMap((q) => [q.J.maoE.distanceTo(q.J.cabeca), q.J.maoD.distanceTo(q.J.cabeca)]));
    conferir(rot, 'Luva não atravessa a cabeça', `${n(perto * 100)} cm entre os centros`, perto > 0.14);
  }
}
{
  const f = S.base.at(-1), E = f.pose.peE, D = f.pose.peD, ombros = f.J.ombroE.distanceTo(f.J.ombroD);
  conferir('Base', 'Pés na largura dos ombros', `${n((E.x - D.x) * 100)} cm (ombros ${n(ombros * 100)} cm)`, Math.abs(E.x - D.x - ombros) < 0.06);
  conferir('Base', 'Pé de trás a 45°', `${n(-D.giro)}°`, Math.abs(D.giro + 45) < 2);
  conferir('Base', 'Joelhos levemente dobrados', `${n(180 - joelho(f, 'E'))}° e ${n(180 - joelho(f, 'D'))}°`, ['E', 'D'].every((s) => 180 - joelho(f, s) > 15 && 180 - joelho(f, s) < 50));
  const meio = (E.z + D.z) / 2;
  conferir('Base', 'Peso dividido: quadril no meio dos pés', `${n(Math.abs(f.pose.quadril.z - meio) * 100)} cm do meio`, Math.abs(f.pose.quadril.z - meio) < 0.04);
}
{
  const f = S.guarda.at(-1);
  for (const s of ['E', 'D']) conferir('Guarda', `Luva ${s} na altura do rosto`, `${n((f.J[`mao${s}`].y - f.J.cabeca.y) * 100)} cm do centro da cabeça`, Math.abs(f.J[`mao${s}`].y - f.J.cabeca.y) < 0.1);
  for (const s of ['E', 'D']) {
    const lat = (f.J[`cotovelo${s}`].x - f.J[`ombro${s}`].x) * (s === 'E' ? 1 : -1); // visto de frente
    conferir('Guarda', `Cotovelo ${s} não abre além do ombro`, `${n(lat * 100)} cm`, lat < 0.05);
  }
  conferir('Guarda', 'Queixo baixo', `${n(f.pose.cabeca.frente)}°`, f.pose.cabeca.frente >= 10);
}
{
  const L = S.jab, ida = L.filter((q) => q.t >= 0.4 && q.t <= 0.9), volta = L.filter((q) => q.t >= 1.08 && q.t <= 1.6);
  conferir('Jab', 'Vai em linha reta', `desvio de ${n(desvioDaReta(ida.map((q) => q.J.maoE)) * 100, 1)} cm`, desvioDaReta(ida.map((q) => q.J.maoE)) < 0.03);
  const dif = Math.max(...volta.map((q) => Math.min(...ida.map((p) => p.J.maoE.distanceTo(q.J.maoE)))));
  conferir('Jab', 'Volta pelo mesmo caminho', `diferença de ${n(dif * 100, 1)} cm`, dif < 0.03);
  const mao = Math.max(...L.map((q) => Math.abs(q.J.maoD.y - q.J.cabeca.y)));
  conferir('Jab', 'A outra mão fica no rosto', `${n(mao * 100)} cm do centro da cabeça`, mao < 0.1);
  const meio = L.find((q) => q.t >= 0.65), pico = L.find((q) => q.t >= 1);
  conferir('Jab', 'O punho gira só no fim', `${n(meio.pose.bracoE.punho)}° no meio, ${n(pico.pose.bracoE.punho)}° no fim`, meio.pose.bracoE.punho < 25 && pico.pose.bracoE.punho > 80);
  conferir('Jab', 'Cotovelo termina sem travar', `${n(cotovelo(pico, 'E'))}°`, cotovelo(pico, 'E') < 170);
}
{
  const L = S.direto;
  const pe = inicioDe(L, (q) => q.pose.peD.giro, 1.3), qd = inicioDe(L, (q) => q.pose.quadril.giro, 1.3);
  const om = inicioDe(L, (q) => q.pose.tronco.giro, 1.3), br = inicioDe(L, (q) => q.pose.bracoD.z, 1.3);
  conferir('Direto', 'Ordem: pé, quadril, ombro, braço', [pe, qd, om, br].map((v) => n(v, 2)).join(' → ') + ' s', pe < qd && qd < om && om < br);
  const pico = L.find((q) => q.t >= 1.3);
  const calc = (q) => q.J.tornozeloD.x - q.J.bolaD.x;
  conferir('Direto', 'Calcanhar de trás vai para fora (direita)', `${n((calc(L[0]) - calc(pico)) * 100)} cm`, calc(L[0]) - calc(pico) > 0.04);
  const bola = Math.max(...L.map((q) => q.J.bolaD.distanceTo(L[0].J.bolaD)));
  conferir('Direto', 'Gira na ponta, sem arrastar o pé', `${n(bola * 100, 1)} cm`, bola < 0.005);
  conferir('Direto', 'Tronco não cai para a frente', `cabeça ${n((pico.J.joelhoE.z - pico.J.cabeca.z) * 100)} cm atrás do joelho da frente`, pico.J.cabeca.z < pico.J.joelhoE.z);
  const mao = Math.max(...L.map((q) => Math.abs(q.J.maoE.y - q.J.cabeca.y)));
  conferir('Direto', 'A mão da frente fica no rosto', `${n(mao * 100)} cm do centro da cabeça`, mao < 0.1);
  conferir('Direto', 'Ombro protege o queixo', `ombro a ${n(pico.J.ombroD.distanceTo(pico.J.cabeca) * 100)} cm do centro da cabeça`, pico.J.ombroD.distanceTo(pico.J.cabeca) < 0.27);
  conferir('Direto', 'Cotovelo termina sem travar', `${n(cotovelo(pico, 'D'))}°`, cotovelo(pico, 'D') < 170);
  const reta = desvioDaReta(L.filter((q) => q.t >= 0.78 && q.t <= 1.2).map((q) => q.J.maoD));
  conferir('Direto', 'Vai em linha reta', `desvio de ${n(reta * 100, 1)} cm`, reta < 0.03);
}
const em = (L, t) => L.find((q) => q.t >= t - 1e-6);
const altura = (L, s) => Math.max(...L.map((q) => Math.abs(q.J[`mao${s}`].y - q.J.cabeca.y)));
const semToque = (L) => Math.min(...L.filter((q) => q.golpe).map((q) => q.golpe.distanceTo(q.J.cabeca)));
{
  const L = S.passo, P = (q) => [q.pose.peE, q.pose.peD];
  const larg = Math.min(...L.map((q) => q.pose.peE.x - q.pose.peD.x)), comp = Math.min(...L.map((q) => q.pose.peE.z - q.pose.peD.z));
  conferir('Passo e arrasto', 'Pés nunca se cruzam nem se juntam', `mínimo ${n(larg * 100)} cm de lado e ${n(comp * 100)} cm de comprimento`, larg > 0.15 && comp > 0.25);
  for (const [dir, a, b, eixo, primeiro] of [['Frente', 0.4, 1.25, 'z', 0], ['Trás', 1.6, 2.45, 'z', 1], ['Esquerda', 2.8, 3.65, 'x', 0], ['Direita', 4, 4.85, 'x', 1]]) {
    const ini = P(em(L, a)), sai = [0, 1].map((k) => L.find((q) => q.t >= a && Math.abs(P(q)[k][eixo] - ini[k][eixo]) > 0.01).t), fim = P(em(L, b));
    const andou = [0, 1].map((k) => Math.abs(fim[k][eixo] - ini[k][eixo]));
    conferir('Passo e arrasto', `${dir}: o pé certo sai primeiro e o outro anda igual`, `${n(sai[primeiro], 2)} s e ${n(sai[1 - primeiro], 2)} s; ${n(andou[0] * 100)} e ${n(andou[1] * 100)} cm`, sai[primeiro] < sai[1 - primeiro] && Math.abs(andou[0] - andou[1]) < 0.005);
  }
  const sobe = Math.max(...L.map((q) => q.J.cabeca.y)) - Math.min(...L.map((q) => q.J.cabeca.y));
  conferir('Passo e arrasto', 'A cabeça fica na mesma altura', `varia ${n(sobe * 100, 1)} cm`, sobe < 0.03);
}
for (const [s, t, nome] of [['E', 0.95, 'esquerda'], ['D', 2.75, 'direita']]) {
  const q = em(S.bloqueio, t), d = q.J[`mao${s}`].distanceTo(q.J.cabeca), c = q.J[`cotovelo${s}`];
  conferir('Bloqueio', `Luva ${nome} encosta na cabeça`, `${n(d * 100, 1)} cm entre os centros`, d < 0.165);
  conferir('Bloqueio', `Cotovelo ${nome} baixo, na frente da costela`, `${n((q.J[`ombro${s}`].y - c.y) * 100)} cm abaixo do ombro, ${n((Math.abs(c.x) - Math.abs(q.J[`ombro${s}`].x)) * 100)} cm para fora`, q.J[`ombro${s}`].y - c.y > 0.15 && Math.abs(c.x) - Math.abs(q.J[`ombro${s}`].x) < 0.06);
  conferir('Bloqueio', 'Olhos abertos', '', !(q.pose.cabeca.olhos > 0));
}
conferir('Bloqueio', 'O soco para na luva, sem entrar na cabeça', `${n(semToque(S.bloqueio) * 100)} cm`, semToque(S.bloqueio) > 0.2);
{
  const L = S.gancho, q = em(L, 1.15);
  const pe = inicioDe(L, (x) => x.pose.peE.giro, 1.15), tr = inicioDe(L, (x) => x.pose.tronco.giro, 1.15), qd = inicioDe(L, (x) => x.pose.quadril.giro, 1.15);
  const mao = L.find((x) => x.t > tr && x.J.maoE.x < 0.25 && x.t > 0.8).t;
  conferir('Gancho de esquerda', 'Ordem: pé, quadril, tronco, braço', [pe, qd, tr, mao].map((v) => n(v, 2)).join(' → ') + ' s', pe < qd && qd < tr && tr < mao);
  conferir('Gancho de esquerda', 'Cotovelo na altura do punho', `${n((q.J.maoE.y - q.J.cotoveloE.y) * 100)} cm de diferença`, Math.abs(q.J.maoE.y - q.J.cotoveloE.y) < 0.06);
  conferir('Gancho de esquerda', 'Braço em L', `${n(cotovelo(q, 'E'))}°`, cotovelo(q, 'E') > 70 && cotovelo(q, 'E') < 110);
  conferir('Gancho de esquerda', 'Passa na altura do queixo', `${n((q.J.maoE.y - q.J.cabeca.y) * 100)} cm do centro da cabeça`, q.J.maoE.y < q.J.cabeca.y && q.J.cabeca.y - q.J.maoE.y < 0.12);
  conferir('Gancho de esquerda', 'Calcanhar da frente vai para fora (esquerda)', `${n((q.J.tornozeloE.x - L[0].J.tornozeloE.x) * 100)} cm`, q.J.tornozeloE.x - L[0].J.tornozeloE.x > 0.04);
  conferir('Gancho de esquerda', 'A outra mão fica no rosto', `${n(altura(L, 'D') * 100)} cm`, altura(L, 'D') < 0.1);
}
{
  const L = S.esquiva;
  for (const [nome, t, s] of [['direita', 1.05, -1], ['esquerda', 2.75, 1]]) {
    const q = em(L, t), dx = (q.J.cabeca.x - L[0].J.cabeca.x) * s;
    conferir('Esquiva', `Cabeça sai uma palma para a ${nome}`, `${n(dx * 100)} cm`, dx > 0.13 && dx < 0.24);
    conferir('Esquiva', `Olhos na frente (${nome})`, `queixo ${n(q.pose.cabeca.frente)}°`, q.pose.cabeca.frente < 20);
    conferir('Esquiva', `Joelhos dobram um pouco (${nome})`, `desce ${n((L[0].J.quadril.y - q.J.quadril.y) * 100)} cm`, L[0].J.quadril.y - q.J.quadril.y > 0.02 && L[0].J.quadril.y - q.J.quadril.y < 0.08);
  }
  conferir('Esquiva', 'O soco passa sem tocar a cabeça', `${n(semToque(L) * 100)} cm entre os centros`, semToque(L) > 0.15);
}
{
  const L = S.aparar, andou = Math.max(...L.map((q) => q.J.maoD.distanceTo(L[0].J.maoD))), est = Math.max(...L.map((q) => q.J.bracoEsticadoD));
  conferir('Aparar', 'Toque curto', `a mão anda ${n(andou * 100)} cm`, andou < 0.2);
  conferir('Aparar', 'O braço não estica', `${n(est * 100)}% do comprimento`, est < 0.75);
  const junto = Math.min(...L.filter((q) => q.golpe).map((q) => q.golpe.distanceTo(q.J.maoD)));
  conferir('Aparar', 'A mão encosta no soco', `${n(junto * 100)} cm entre os centros`, junto > 0.1 && junto < 0.17);
  conferir('Aparar', 'O soco não toca a cabeça', `${n(semToque(L) * 100)} cm`, semToque(L) > 0.2);
}
{
  const L = S.uppercut, baixo = L.reduce((a, b) => (b.t < 1.2 && b.J.quadril.y < a.J.quadril.y ? b : a)), pico = em(L, 1.3);
  conferir('Uppercut', 'Joelhos dobram antes de o braço sair', `quadril desce ${n((L[0].J.quadril.y - baixo.J.quadril.y) * 100)} cm; mão a ${n((baixo.J.maoD.y - baixo.J.cabeca.y) * 100)} cm do centro da cabeça`, L[0].J.quadril.y - baixo.J.quadril.y > 0.07 && Math.abs(baixo.J.maoD.y - baixo.J.cabeca.y) < 0.09);
  const cai = Math.max(...L.filter((q) => q.t >= baixo.t && q.t <= 1.2).map((q) => baixo.J.maoD.y - q.J.maoD.y));
  conferir('Uppercut', 'A mão não desce antes do soco', `${n(cai * 100, 1)} cm`, cai < 0.04);
  conferir('Uppercut', 'Sobe com as pernas', `quadril sobe ${n((pico.J.quadril.y - baixo.J.quadril.y) * 100)} cm`, pico.J.quadril.y - baixo.J.quadril.y > 0.08);
  const ante = pico.J.maoD.clone().sub(pico.J.cotoveloD).normalize();
  conferir('Uppercut', 'Antebraço aponta para cima', `${n(Math.acos(ante.y) * graus)}° da vertical`, ante.y > 0.75);
  conferir('Uppercut', 'Palma virada para o rosto', `punho ${n(pico.pose.bracoD.punho)}°`, pico.pose.bracoD.punho < -75);
  conferir('Uppercut', 'A outra mão fica no rosto', `${n(altura(L, 'E') * 100)} cm`, altura(L, 'E') < 0.1);
}
{
  const L = S.pendulo, y0 = L[0].J.cabeca.y, fundo = L.reduce((a, b) => (b.J.cabeca.y < a.J.cabeca.y ? b : a)), fim = em(L, 1.9);
  conferir('Pêndulo', 'A cabeça desce e sobe do outro lado', `desce ${n((y0 - fundo.J.cabeca.y) * 100)} cm; termina ${n(-fim.J.cabeca.x * 100)} cm à direita, ${n((y0 - fim.J.cabeca.y) * 100)} cm abaixo do começo`, y0 - fundo.J.cabeca.y > 0.2 && fim.J.cabeca.x < -0.15 && y0 - fim.J.cabeca.y < 0.08);
  conferir('Pêndulo', 'Desce com as pernas', `quadril desce ${n((L[0].J.quadril.y - fundo.J.quadril.y) * 100)} cm`, L[0].J.quadril.y - fundo.J.quadril.y > 0.17);
  const inc = Math.max(...L.map((q) => q.pose.tronco.frente));
  conferir('Pêndulo', 'Costas retas', `inclina ${n(inc)}°`, inc < 20);
  conferir('Pêndulo', 'O soco passa por cima sem tocar', `${n(semToque(L) * 100)} cm entre os centros`, semToque(L) > 0.18);
}
{
  const L = S.sair, f = L.at(-1), l = f.J.bolaE.distanceTo(f.J.bolaD), l0 = L[0].J.bolaE.distanceTo(L[0].J.bolaD);
  conferir('Sair pelo lado', 'Termina fora da linha', `cabeça ${n(f.J.cabeca.x * 100)} cm para o lado`, f.J.cabeca.x > 0.3);
  conferir('Sair pelo lado', 'Base do mesmo tamanho no fim', `${n(l * 100)} cm (começo ${n(l0 * 100)} cm)`, Math.abs(l - l0) < 0.01);
  const alvo = new THREE.Vector3(0, 0, movimentos.sair.oponente.z).sub(f.J.quadril).setY(0), frente = new THREE.Vector3(Math.sin(f.pose.corpo.giro / graus), 0, Math.cos(f.pose.corpo.giro / graus));
  conferir('Sair pelo lado', 'Termina de frente para o oponente', `${n(alvo.angleTo(frente) * graus)}° de diferença`, alvo.angleTo(frente) * graus < 20);
  const giro = L.filter((q) => q.t >= 2.3), pivo = Math.max(...giro.map((q) => q.J.bolaE.distanceTo(giro[0].J.bolaE)));
  conferir('Sair pelo lado', 'Gira sobre o pé da frente, sem arrastar', `${n(pivo * 100, 1)} cm`, pivo < 0.005);
}
for (const [id, nome, s, frente] of [['gancho_direita', 'Gancho de direita', 'D', false], ['uppercut_esquerda', 'Uppercut de esquerda', 'E', true]]) {
  const L = S[id], c = dados.chamadas[frente ? '5' : '4'], q = em(L, c.pico), o = s === 'E' ? 'D' : 'E';
  const giro = (g) => inicioDe(L, (x) => x.pose[g].giro, c.pico);
  if (!frente) {
    const mao = L.find((x) => x.t > giro('tronco') && x.t > 0.88 && x.J.maoD.x > -0.25).t;
    conferir(nome, 'Ordem: pé, quadril, tronco, braço', [giro('peD'), giro('quadril'), giro('tronco'), mao].map((v) => n(v, 2)).join(' → ') + ' s', giro('peD') < giro('quadril') && giro('quadril') < giro('tronco') && giro('tronco') < mao);
    conferir(nome, 'Cotovelo na altura do punho', `${n((q.J.maoD.y - q.J.cotoveloD.y) * 100)} cm de diferença`, Math.abs(q.J.maoD.y - q.J.cotoveloD.y) < 0.06);
    conferir(nome, 'Braço em L', `${n(cotovelo(q, 'D'))}°`, cotovelo(q, 'D') > 70 && cotovelo(q, 'D') < 110);
  } else {
    const baixo = L.reduce((a, b) => (b.t < 1.1 && b.J.quadril.y < a.J.quadril.y ? b : a));
    conferir(nome, 'Joelhos dobram antes de o braço sair', `quadril desce ${n((L[0].J.quadril.y - baixo.J.quadril.y) * 100)} cm`, L[0].J.quadril.y - baixo.J.quadril.y > 0.07 && Math.abs(baixo.J.maoE.y - baixo.J.cabeca.y) < 0.09);
    const cai = Math.max(...L.filter((x) => x.t >= baixo.t && x.t <= 1.13).map((x) => baixo.J.maoE.y - x.J.maoE.y));
    conferir(nome, 'A mão não desce antes do soco', `${n(cai * 100, 1)} cm`, cai < 0.04);
    const ante = q.J.maoE.clone().sub(q.J.cotoveloE).normalize();
    conferir(nome, 'Antebraço aponta para cima', `${n(Math.acos(ante.y) * graus)}° da vertical`, ante.y > 0.75);
  }
  conferir(nome, 'A outra mão fica no rosto', `${n(altura(L, o) * 100)} cm`, altura(L, o) < 0.1);
}
// Combinações: no momento de cada golpe, o corpo tem que estar como no golpe sozinho
const chamadas = [...new Set(programa.fases.flatMap((f) => f.treinos.flatMap((t) => t.blocos.flatMap((b) => b.chamadas ?? []))).concat('4', '5', '6'))];
for (const ch of chamadas) {
  const c = new Combinacao(ch, dados), L = amostras(c), nome = `Combinação ${ch}`;
  const perna = Math.max(...L.flatMap((q) => [q.J.pernaEsticadaE, q.J.pernaEsticadaD])), braco = Math.max(...L.flatMap((q) => [q.J.bracoEsticadoE, q.J.bracoEsticadoD]));
  const perto = Math.min(...L.flatMap((q) => [q.J.maoE.distanceTo(q.J.cabeca), q.J.maoD.distanceTo(q.J.cabeca)]));
  conferir(nome, 'Pernas, braços e luvas dentro do limite', `perna ${n(perna * 100, 1)}%, braço ${n(braco * 100, 1)}%, luva a ${n(perto * 100)} cm da cabeça`, perna <= 1.0005 && braco < 0.985 && perto > 0.14);
  for (const x of c.trechos) {
    const q = em(L, x.desloca + x.pico), so_ = em(S[x.mov], x.pico);
    const ini = em(S[x.mov], x.de), veio = (k) => q.J[k].clone().sub(L[0].J[k]), devia = (k) => so_.J[k].clone().sub(ini.J[k]);
    const partes = ['cabeca', 'quadril', ...(x.fica ? ['bolaE', 'bolaD'] : []), ...(x.mao ? [`mao${x.mao}`, `cotovelo${x.mao}`] : [])];
    const dif = Math.max(...partes.map((k) => veio(k).distanceTo(devia(k))));
    const outra = x.mao === 'E' ? 'D' : 'E', rel = (y, k) => y.J[k].clone().sub(y.J.cabeca);
    const solta = Math.max(...(x.mao ? [outra] : ['E', 'D']).map((k) => rel(q, `mao${k}`).distanceTo(rel(so_, `mao${k}`))));
    conferir(nome, `${x.parte}: igual ao golpe sozinho, a outra mão já voltou`, `corpo ${n(dif * 100, 1)} cm, outra mão ${n(solta * 100, 1)} cm`, dif < 0.05 && solta < 0.06);
  }
  const fim = L.at(-1).pose, volta = Math.max(...['bracoE', 'bracoD'].flatMap((g) => ['x', 'y', 'z'].map((k) => Math.abs(fim[g][k] - poses.guarda[g][k]))));
  conferir(nome, 'Termina na guarda', `${n(volta * 100, 1)} cm`, volta < 0.005);
}
window.falhas = falhas;

const pedida = new URLSearchParams(location.search);
if (pedida.get('folha')) (await import('./folha.js')).folha({ ...dados, movimentos }, pedida.get('folha'), pedida.has('erros'));
else {
  montar();
  requestAnimationFrame(desenhar);
}
