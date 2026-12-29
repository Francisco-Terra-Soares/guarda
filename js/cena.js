// A cena 3D: chão, pegadas, boneco, silhueta, setas e caminho do punho.
import * as THREE from './vendor/three.module.min.js';
import { Boneco, contornoPe } from './boneco.js';

const G = Math.PI / 180;
const FITA = 0xffc53d;

// Ângulo em volta do boneco (0 = de frente, 90 = lado esquerdo dele), altura e distância.
export const VISTAS = {
  frente: { az: 0, el: 80, dist: 3.5, espelho: true },
  lateral: { az: -90, el: 82, dist: 3.5 },
  cima: { az: 180, el: 1.5, dist: 4.1, alvoY: 0.5 },
  costas: { az: 180, el: 54, dist: 3.5 },
};

// Junta a vista padrão com os ajustes de enquadramento do movimento ou do erro.
export const vistaDe = (def, nome, erro) => ({ alvoY: 0.9, alvoZ: 0.12, ...VISTAS[nome], ...def.camera?.[nome], ...erro?.camera?.[nome] });

export function posicionarCamera(cam, { az, el, dist, alvoY = 0.9, alvoZ = 0.12 }, invertido) {
  const a = (invertido ? -az : az) * G, e = el * G;
  cam.position.set(dist * Math.sin(a) * Math.sin(e), alvoY + dist * Math.cos(e), alvoZ + dist * Math.cos(a) * Math.sin(e));
  cam.lookAt(0, alvoY, alvoZ);
}

const pontoNoGiro = (graus, raio) => new THREE.Vector3(Math.sin(graus * G) * raio, 0, Math.cos(graus * G) * raio);

function setaCurva({ de, ate, raio }) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: FITA, transparent: true, depthTest: false });
  const sentido = Math.sign(ate - de), fimHaste = ate - sentido * 12 * (0.24 / raio);
  const curva = new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => pontoNoGiro(de + (fimHaste - de) * i / 13, raio)));
  const haste = new THREE.Mesh(new THREE.TubeGeometry(curva, 32, 0.011, 8), mat);
  const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.075, 16), mat);
  const a = pontoNoGiro(fimHaste, raio), b = pontoNoGiro(ate, raio);
  ponta.position.copy(a).add(b).multiplyScalar(0.5);
  ponta.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  haste.renderOrder = ponta.renderOrder = 10;
  g.add(haste, ponta);
  return g;
}

function setaReta([x0, z0, x1, z1]) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: FITA, transparent: true, depthTest: false });
  const a = new THREE.Vector3(x0, 0.02, z0), b = new THREE.Vector3(x1, 0.02, z1);
  const dir = b.clone().sub(a), comp = dir.length(); dir.normalize();
  const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, comp - 0.07, 8), mat);
  const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.08, 16), mat);
  haste.position.copy(a).addScaledVector(dir, (comp - 0.07) / 2);
  ponta.position.copy(b).addScaledVector(dir, -0.04);
  for (const m of [haste, ponta]) { m.quaternion.copy(giro); m.renderOrder = 10; g.add(m); }
  return g;
}

// Luva e antebraço do adversário, em azul para não confundir com o boneco
function luvaAdversario() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x3f8cff, roughness: 0.5 });
  const braco = new THREE.MeshStandardMaterial({ color: 0x6d9fe6, roughness: 0.8, transparent: true, opacity: 0.45 });
  const luva = new THREE.Mesh(new THREE.SphereGeometry(0.066, 20, 14), mat); luva.scale.set(0.9, 1.12, 0.95);
  const ante = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.044, 0.3, 16), braco); ante.position.y = -0.2;
  g.add(luva, ante);
  return g;
}

function manchaSombra() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002;
  return m;
}

export class Cena {
  constructor(poses) {
    this.poses = poses;
    this.cena = new THREE.Scene();
    this.cena.background = new THREE.Color(0x1a1d24);
    this.mundo = new THREE.Group(); // recebe escala -1 quando a imagem é espelhada
    this.cena.add(this.mundo);

    this.cena.add(new THREE.HemisphereLight(0xe9eeff, 0x3a3f4c, 1.7));
    const luz = new THREE.DirectionalLight(0xffffff, 2.1); luz.position.set(-1.6, 3.4, 2.4);
    const contra = new THREE.DirectionalLight(0xbfd0ff, 1.1); contra.position.set(2, 2, -3);
    this.cena.add(luz, contra);

    const grade = new THREE.GridHelper(3, 12, 0x5d667b, 0x363c49);
    this.mundo.add(grade, this.sombra = manchaSombra());

    // Pegadas da base, sempre no mesmo lugar
    const guarda = poses.guarda;
    for (const s of ['E', 'D']) {
      const pe = guarda[`pe${s}`];
      const g = new THREE.ShapeGeometry(contornoPe()); g.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x9fb4d8, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
      m.position.set(pe.x, 0.004, pe.z); m.rotation.y = pe.giro * G; m.renderOrder = 1;
      this.mundo.add(m);
    }

    this.boneco = new Boneco();
    this.silhueta = new Boneco({ fantasma: true });
    this.extras = new THREE.Group();
    this.mundo.add(this.boneco.raiz, this.silhueta.raiz, this.extras);
    this.mostrarSilhueta = true;
  }

  espelhar(sim) { this.mundo.scale.x = sim ? -1 : 1; }

  usar(movimento) {
    this.movimento = movimento;
    this.etapa = -1;
    this.boneco.cores(movimento.erro ? 'erro' : 'normal');
    if (movimento.fantasma) this.silhueta.aplicar(movimento.fantasma);
    this.limparExtras();

    this.porEtapa = movimento.etapas.map((e) => {
      const g = new THREE.Group();
      for (const s of e.setas ?? []) {
        const seta = s.reta ? setaReta(s.reta) : setaCurva(s);
        seta.userData.em = s.em;
        g.add(seta);
      }
      if (e.marcas?.includes('fita')) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 1.15), new THREE.MeshBasicMaterial({ color: FITA, side: THREE.DoubleSide }));
        f.rotation.x = -Math.PI / 2; f.position.y = 0.003; g.add(f);
      }
      if (e.marcas?.includes('angulo')) {
        const pe = this.poses.guarda.peD;
        const geo = new THREE.CircleGeometry(0.34, 24, Math.PI / 2, -pe.giro * G); geo.rotateX(Math.PI / 2);
        const setor = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: FITA, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
        setor.position.set(pe.x, 0.006, pe.z); g.add(setor);
      }
      g.visible = false;
      this.extras.add(g);
      return g;
    });

    this.golpe = null;
    if (movimento.golpes.length) this.extras.add(this.golpe = luvaAdversario());

    if (movimento.def.oponente) {
      const o = new Boneco({ fantasma: true });
      o.aplicar(this.poses.guarda);
      o.opacidade(0.22);
      for (const lista of Object.values(o.materiais)) for (const m of lista) m.color.set(0xc9ced8);
      const g = new THREE.Group(); // gira por fora, porque o boneco controla a própria raiz
      g.rotation.y = Math.PI; g.position.z = movimento.def.oponente.z; g.add(o.raiz);
      this.extras.add(g);
    }

    // Caminho do punho (ou da cabeça): bolinhas por onde ela passa
    const tr = movimento.erro?.caminho ?? (movimento.erro ? null : movimento.def.caminho);
    this.caminho = null;
    if (tr) {
      const n = 13;
      const b = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0125, 10, 8), new THREE.MeshBasicMaterial({ color: movimento.erro ? 0xff8a7d : FITA }), n);
      const mt = new THREE.Matrix4();
      // Amostra fina, depois redistribui em espaços iguais
      const fino = [];
      for (let i = 0; i <= 80; i++) {
        this.boneco.aplicar(movimento.em(tr.de + (tr.ate - tr.de) * i / 80));
        fino.push(this.boneco.juntas[tr.mao].clone());
      }
      const curva = new THREE.CatmullRomCurve3(fino);
      curva.getSpacedPoints(n - 1).forEach((p, i) => b.setMatrixAt(i, mt.makeTranslation(p.x, p.y, p.z)));
      b.frustumCulled = false;
      this.extras.add(b);
      this.caminho = b;
      this.caminhoDe = tr.mostrar ?? tr.de;
    }
  }

  limparExtras() {
    this.extras.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    this.extras.clear();
  }

  atualizar(t, passoCor = 1, deCima = false) {
    const mov = this.movimento, pose = mov.em(t);
    this.boneco.aplicar(pose);
    const J = this.boneco.juntas;
    this.sombra.position.set(J.quadril.x, 0.002, J.quadril.z);

    const i = mov.etapaEm(t);
    const etapa = mov.etapas[i];
    this.porEtapa.forEach((g, k) => { g.visible = k === i; });
    for (const s of this.porEtapa[i].children) {
      const em = s.userData.em;
      if (em === 'quadril') s.position.copy(J.quadril);
      else if (em === 'ombros') s.position.copy(J.ombroE).add(J.ombroD).multiplyScalar(0.5);
      else if (em) s.position.set(J[em === 'peE' ? 'bolaE' : 'bolaD'].x, 0.015, J[em === 'peE' ? 'bolaE' : 'bolaD'].z);
    }
    this.boneco.destacar(etapa.destaque ?? [], passoCor);
    this.boneco.verPes(deCima && !!etapa.verPes, passoCor);
    if (this.caminho) this.caminho.visible = t >= this.caminhoDe;

    if (this.golpe) {
      const p = mov.golpeEm(t);
      this.golpe.visible = !!p;
      if (p) {
        this.golpe.position.set(...p.pos);
        const dir = new THREE.Vector3(...p.pos).sub(new THREE.Vector3(...p.origem)).normalize();
        this.golpe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      }
    }

    // A silhueta só aparece quando o corpo está longe da posição inicial
    let v = 0;
    if (this.mostrarSilhueta && mov.fantasma) {
      const S = this.silhueta.juntas;
      let longe = 0;
      for (const k of ['maoE', 'maoD', 'cabeca', 'cotoveloE', 'cotoveloD', 'tornozeloD']) longe = Math.max(longe, J[k].distanceTo(S[k]));
      v = Math.min(1, Math.max(0, (longe - 0.05) / 0.12)) * 0.15;
    }
    this.silhueta.opacidade(v);
    this.etapa = i;
    return i;
  }

  descartar() {
    this.cena.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); });
  }
}
