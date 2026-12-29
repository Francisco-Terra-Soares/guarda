// Boneco articulado feito com formas simples.
//
// Eixos: o boneco olha para +Z, +X é a esquerda dele e +Y é para cima. Medidas em metros.
// Uma pose diz onde estão os pés, o quadril e as luvas e quanto gira cada parte
// (quadril, tronco, cabeça, pés, cotovelos e punhos). Joelhos e cotovelos são calculados
// para ligar essas partes. Assim o pé plantado nunca escorrega no chão.
import * as THREE from './vendor/three.module.min.js';

const G = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const MEDIDAS = {
  coxa: 0.43, canela: 0.42, braco: 0.285, antebraco: 0.35,
  quadrilLado: 0.095, quadrilBaixo: 0.04,
  cintura: 0.1, ombroLado: 0.185, ombroAlto: 0.365, pescoco: 0.41, cabeca: 0.142,
  tornozeloAlto: 0.085, tornozeloAtras: 0.12,
};
const M = MEDIDAS;

const CORES = {
  normal: { pele: 0xcfd3da, roupa: 0x5c6886, luva: 0xe23b2e, tenis: 0x7f8db0, ponta: 0xf4f1ea },
  erro: { pele: 0xd98a80, roupa: 0x8a4a45, luva: 0xe23b2e, tenis: 0x7a4440, ponta: 0xf4f1ea },
};
const FITA = new THREE.Color(0xffb81f);

const EIXO = { x: V(1, 0, 0), y: V(0, 1, 0), z: V(0, 0, 1) };
const quat = (eixo, graus) => new THREE.Quaternion().setFromAxisAngle(EIXO[eixo], graus * G);

// Tronco e quadril: primeiro giram, depois inclinam para a frente ou para o lado do ringue.
const giroCorpo = (p) => quat('x', p.frente).multiply(quat('z', -p.lado)).multiply(quat('y', p.giro));
// Cabeça: inclina em relação ao próprio rosto.
const giroCabeca = (p) => quat('y', p.giro).multiply(quat('x', p.frente)).multiply(quat('z', -p.lado));

// Dadas as duas pontas e os dois comprimentos, acha a junta do meio (joelho ou cotovelo).
function junta(a, c, l1, l2, polo) {
  const d = c.clone().sub(a);
  const bruto = d.length();
  const dist = Math.min(bruto, (l1 + l2) * 0.9995);
  d.divideScalar(bruto || 1);
  const ao = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const alt = Math.sqrt(Math.max(0, l1 * l1 - ao * ao));
  const lado = polo.clone().addScaledVector(d, -polo.dot(d));
  if (lado.lengthSq() < 1e-6) lado.set(0, 0, 1).addScaledVector(d, -d.z);
  lado.normalize();
  return {
    meio: a.clone().addScaledVector(d, ao).addScaledVector(lado, alt),
    fim: a.clone().addScaledVector(d, dist),
    lado, esticado: bruto / (l1 + l2),
  };
}

function membro(comp, r1, r2, mat) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, comp, 18, 1), mat));
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(r1, 18, 12), mat);
  const e2 = new THREE.Mesh(new THREE.SphereGeometry(r2, 18, 12), mat);
  e1.position.y = -comp / 2; e2.position.y = comp / 2;
  g.add(e1, e2);
  return g;
}
function ligar(g, a, b) {
  g.position.copy(a).add(b).multiplyScalar(0.5);
  g.quaternion.setFromUnitVectors(EIXO.y, b.clone().sub(a).normalize());
}

// Contorno do tênis visto de cima; a origem é a bola do pé e +y aponta para a ponta.
export function contornoPe(parte = 'tudo') {
  const s = new THREE.Shape();
  if (parte === 'ponta') {
    s.moveTo(-0.046, 0); s.quadraticCurveTo(-0.045, 0.045, 0, 0.098);
    s.quadraticCurveTo(0.045, 0.045, 0.046, 0); s.closePath();
    return s;
  }
  s.moveTo(-0.046, 0);
  if (parte === 'tudo') { s.quadraticCurveTo(-0.045, 0.045, 0, 0.098); s.quadraticCurveTo(0.045, 0.045, 0.046, 0); }
  else s.lineTo(0.046, 0);
  s.quadraticCurveTo(0.034, -0.09, 0.037, -0.15);
  s.quadraticCurveTo(0.034, -0.19, 0, -0.19);
  s.quadraticCurveTo(-0.034, -0.19, -0.037, -0.15);
  s.quadraticCurveTo(-0.034, -0.09, -0.046, 0);
  return s;
}
function solado(parte, alt, mat) {
  const g = new THREE.ExtrudeGeometry(contornoPe(parte), { depth: alt - 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 8 });
  g.rotateX(Math.PI / 2);          // deitado: +y do desenho vira +z
  g.translate(0, alt - 0.006, 0);
  return new THREE.Mesh(g, mat);
}

function perfil(pontos, achatar, mat) {
  const g = new THREE.LatheGeometry(pontos.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  g.scale(1, 1, achatar);
  return new THREE.Mesh(g, mat);
}

export class Boneco {
  constructor({ fantasma = false } = {}) {
    this.raiz = new THREE.Group();
    this.fantasma = fantasma;
    this.materiais = {};
    this.juntas = {};
    const mat = (parte, cor) => {
      const m = fantasma
        ? new THREE.MeshBasicMaterial({ color: 0x8fb6ff, transparent: true, opacity: 0.14 })
        : new THREE.MeshStandardMaterial({ color: CORES.normal[cor], roughness: cor === 'luva' ? 0.42 : 0.78 });
      m.userData = { cor, brilho: 0 };
      (this.materiais[parte] ??= []).push(m);
      return m;
    };
    const p = this.partes = {};

    // Tronco
    p.quadril = new THREE.Group();
    p.quadril.add(perfil([[0, -0.11], [0.08, -0.105], [0.148, -0.05], [0.152, 0.02], [0.135, 0.09], [0.1, 0.125], [0, 0.13]], 0.72, mat('quadril', 'roupa')));
    p.barriga = perfil([[0.08, -0.08], [0.122, -0.04], [0.126, 0.05], [0.12, 0.12], [0.06, 0.16]], 0.7, mat('tronco', 'pele'));
    const mTronco = mat('tronco', 'pele');
    p.peito = new THREE.Group();
    p.peito.add(perfil([[0, 0.02], [0.09, 0.03], [0.128, 0.08], [0.152, 0.19], [0.172, 0.28], [0.166, 0.345], [0.105, 0.388], [0.05, 0.405], [0, 0.41]], 0.66, mTronco));
    // Peitoral, para dar para ver a frente do tronco em qualquer ângulo
    for (const s of [1, -1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 12), mTronco);
      b.scale.set(1.05, 0.8, 0.42); b.position.set(s * 0.066, 0.28, 0.072); b.rotation.y = s * 0.35;
      p.peito.add(b);
    }
    p.pescoco = membro(0.09, 0.048, 0.046, mat('tronco', 'pele'));

    // Cabeça
    p.cabeca = new THREE.Group();
    const mCab = mat('cabeca', 'pele');
    const cranio = new THREE.Mesh(new THREE.SphereGeometry(0.1, 28, 20), mCab);
    cranio.scale.set(0.86, 1.1, 1);
    const queixo = new THREE.Mesh(new THREE.SphereGeometry(0.052, 18, 12), mCab);
    queixo.position.set(0, -0.074, 0.034); queixo.scale.set(1, 0.85, 1.05);
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), mCab);
    nariz.position.set(0, -0.02, 0.102); nariz.scale.set(0.8, 1.3, 1);
    p.cabeca.add(cranio, queixo, nariz);
    if (!fantasma) {
      const escuro = new THREE.MeshBasicMaterial({ color: 0x14161b });
      this.olhos = [];
      for (const s of [1, -1]) {
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 12, 8), escuro);
        o.position.set(s * 0.034, 0.014, 0.09);
        this.olhos.push(o); p.cabeca.add(o);
      }
      // Cabelo: mostra de longe para onde a cabeça aponta
      const mCabelo = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.9 });
      this.fixos = [escuro, mCabelo];
      const cabelo = new THREE.Mesh(new THREE.SphereGeometry(0.1035, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.46).rotateX(-0.42), mCabelo);
      cabelo.scale.copy(cranio.scale);
      p.cabeca.add(cabelo);
    }

    for (const s of ['E', 'D']) {
      p[`ombro${s}`] = new THREE.Mesh(new THREE.SphereGeometry(0.057, 20, 14), mat(`ombro${s}`, 'pele'));
      const mBraco = mat(`braco${s}`, 'pele');
      p[`braco${s}`] = membro(M.braco, 0.05, 0.04, mBraco);
      p[`ante${s}`] = membro(M.antebraco - 0.1, 0.042, 0.032, mBraco);
      p[`cotovelo${s}`] = new THREE.Mesh(new THREE.SphereGeometry(0.043, 18, 12), mat(`cotovelo${s}`, 'pele'));

      // Luva: +Y aponta para os nós dos dedos e +Z para o polegar
      const luva = p[`mao${s}`] = new THREE.Group();
      const mLuva = mat(`mao${s}`, 'luva');
      const corpo = new THREE.Mesh(new THREE.SphereGeometry(0.066, 24, 18), mLuva);
      corpo.scale.set(0.86, 1.12, 1); luva.add(corpo);
      const polegar = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.045, 6, 12), mLuva);
      polegar.position.set((s === 'E' ? 1 : -1) * 0.022, -0.004, 0.06); polegar.rotation.x = 0.22;
      luva.add(polegar);
      const punho = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.043, 0.06, 20), mat(`punho${s}`, 'ponta'));
      punho.position.y = -0.082; luva.add(punho);

      const mPerna = mat(`perna${s}`, 'pele');
      p[`coxa${s}`] = membro(M.coxa, 0.074, 0.054, mat(`perna${s}`, 'roupa'));
      p[`canela${s}`] = membro(M.canela, 0.052, 0.036, mPerna);
      const pe = p[`pe${s}`] = new THREE.Group();
      const tras = p[`peTras${s}`] = new THREE.Group();
      const mTenis = mat(`pe${s}`, 'tenis');
      tras.add(solado('tras', 0.062, mTenis));
      const cano = new THREE.Mesh(new THREE.CapsuleGeometry(0.041, 0.05, 6, 16), mTenis);
      cano.position.set(0, M.tornozeloAlto - 0.008, -M.tornozeloAtras); tras.add(cano);
      pe.add(tras, solado('ponta', 0.05, mat(`ponta${s}`, 'ponta')));
    }
    this.raiz.add(...Object.entries(p).filter(([k]) => !k.startsWith('peTras')).map(([, o]) => o));
  }

  aplicar(q) {
    const p = this.partes, J = this.juntas;

    // Quadril, tronco e cabeça
    const rQ = giroCorpo(q.quadril), rT = giroCorpo(q.tronco), rC = giroCabeca(q.cabeca);
    const quadril = V(q.quadril.x, q.quadril.y, q.quadril.z);
    const cintura = V(0, M.cintura, 0).applyQuaternion(rQ).add(quadril);
    const noTronco = (x, y, z) => V(x, y, z).applyQuaternion(rT).add(cintura);
    const pescoco = noTronco(0, M.pescoco, 0);
    const cabeca = pescoco.clone().add(V(0, M.cabeca, 0.025).applyQuaternion(rC));
    p.quadril.position.copy(quadril); p.quadril.quaternion.copy(rQ);
    p.barriga.position.copy(cintura); p.barriga.quaternion.copy(rQ).slerp(rT, 0.5);
    p.peito.position.copy(cintura); p.peito.quaternion.copy(rT);
    p.cabeca.position.copy(cabeca); p.cabeca.quaternion.copy(rC);
    ligar(p.pescoco, noTronco(0, M.pescoco - 0.03, 0), cabeca.clone().add(V(0, -0.06, -0.01).applyQuaternion(rC)));
    Object.assign(J, { quadril, cintura, pescoco, cabeca });

    for (const s of ['E', 'D']) {
      const sinal = s === 'E' ? 1 : -1;

      // Perna
      const pe = q[`pe${s}`];
      const rPe = quat('y', pe.giro);
      const bola = V(pe.x, pe.alto, pe.z);
      p[`pe${s}`].position.copy(bola); p[`pe${s}`].quaternion.copy(rPe);
      p[`peTras${s}`].quaternion.copy(quat('x', pe.calcanhar));
      const tornozelo = V(0, M.tornozeloAlto, -M.tornozeloAtras).applyQuaternion(quat('x', pe.calcanhar)).applyQuaternion(rPe).add(bola);
      const bacia = V(sinal * M.quadrilLado, -M.quadrilBaixo, 0).applyQuaternion(rQ).add(quadril);
      const poloJoelho = V(0, 0, 1).applyQuaternion(rPe).multiplyScalar(0.7).add(V(0, 0, 0.3).applyQuaternion(rQ));
      const perna = junta(bacia, tornozelo, M.coxa, M.canela, poloJoelho);
      ligar(p[`coxa${s}`], bacia, perna.meio);
      ligar(p[`canela${s}`], perna.meio, perna.fim);

      // Braço. A luva é dada em relação à cabeça; "ombro" sobe e avança o ombro.
      const b = q[`braco${s}`];
      const alvo = V(b.x, b.y, b.z).add(cabeca);
      const ombro = noTronco(sinal * M.ombroLado, M.ombroAlto + b.ombro, 0);
      const rumo = alvo.clone().sub(ombro).setY(0).normalize();
      ombro.addScaledVector(rumo, b.ombro);
      // Cotovelo 0 = aponta para o chão, 90 = para o lado, 165 = para trás (braço solto)
      const a = b.cotovelo * G;
      const polo = V(sinal * Math.sin(a), -Math.cos(a), -0.12 - 0.9 * Math.max(0, -Math.cos(a))).applyQuaternion(rT);
      const br = junta(ombro, alvo, M.braco, M.antebraco, polo);
      p[`ombro${s}`].position.copy(ombro);
      p[`cotovelo${s}`].position.copy(br.meio);
      ligar(p[`braco${s}`], ombro, br.meio);
      const eixo = br.fim.clone().sub(br.meio).normalize();
      ligar(p[`ante${s}`], br.meio, br.fim.clone().addScaledVector(eixo, -0.1));

      // Punho 0 = polegar para dentro da dobra do braço; 90 = palma para baixo no soco reto.
      let polegar = br.lado.clone().negate();
      polegar.addScaledVector(eixo, -polegar.dot(eixo)).normalize();
      polegar.applyAxisAngle(eixo, sinal * b.punho * G);
      const lateral = eixo.clone().cross(polegar);
      p[`mao${s}`].position.copy(br.fim);
      p[`mao${s}`].quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(lateral, eixo, polegar));

      J[`bacia${s}`] = bacia; J[`joelho${s}`] = perna.meio; J[`tornozelo${s}`] = tornozelo; J[`bola${s}`] = bola;
      J[`ombro${s}`] = ombro; J[`cotovelo${s}`] = br.meio; J[`mao${s}`] = br.fim;
      J[`pernaEsticada${s}`] = perna.esticado; J[`bracoEsticado${s}`] = br.esticado;
    }
    // Giro do corpo inteiro (pivô no pé da frente)
    const c = q.corpo ?? {}, eixo = V(c.px ?? 0, 0, c.pz ?? 0);
    this.raiz.quaternion.copy(quat('y', c.giro ?? 0));
    this.raiz.position.copy(eixo).sub(eixo.clone().applyQuaternion(this.raiz.quaternion));
    this.raiz.updateMatrix();
    for (const j of Object.values(J)) if (j.isVector3) j.applyMatrix4(this.raiz.matrix);

    if (this.olhos) for (const o of this.olhos) o.scale.y = 1 - 0.85 * (q.cabeca.olhos ?? 0);
  }

  cores(modo) {
    this.modo = modo;
    for (const lista of Object.values(this.materiais)) for (const m of lista) m.userData.brilho = -1;
  }

  // Pinta de amarelo as partes que trabalham. "passo" suaviza a troca de cor.
  destacar(partes, passo = 1) {
    const base = CORES[this.modo ?? 'normal'];
    for (const [nome, lista] of Object.entries(this.materiais)) {
      const alvo = partes.includes(nome) ? 1 : 0;
      for (const m of lista) {
        const u = m.userData;
        if (u.brilho === alvo) continue;
        u.brilho = u.brilho < 0 ? alvo : u.brilho + Math.sign(alvo - u.brilho) * Math.min(passo, Math.abs(alvo - u.brilho));
        m.color.set(base[u.cor]).lerp(FITA, u.brilho * 0.92);
        m.emissive.copy(FITA).multiplyScalar(u.brilho * 0.22);
      }
    }
  }

  // Deixa tudo transparente, menos os pés, para vê-los de cima.
  verPes(sim, passo = 1) {
    const alvo = sim ? 0.16 : 1;
    const v = this.corpoVisto ?? 1;
    if (v === alvo) return;
    this.corpoVisto = v + Math.sign(alvo - v) * Math.min(passo, Math.abs(alvo - v));
    const cima = Object.entries(this.materiais).filter(([k]) => !/^(pe|ponta)[ED]/.test(k)).flatMap(([, l]) => l);
    for (const m of [...cima, ...this.fixos]) {
      const t = this.corpoVisto < 1;
      if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; }
      m.opacity = this.corpoVisto;
    }
  }

  opacidade(v) {
    this.raiz.visible = v > 0.01;
    for (const lista of Object.values(this.materiais)) for (const m of lista) m.opacity = v;
  }
}
