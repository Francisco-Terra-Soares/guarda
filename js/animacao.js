// Lê data/animacoes.json e calcula a pose em qualquer instante.
//
// Cada quadro diz só o que muda naquele instante. Cada valor (por exemplo, o giro do pé
// de trás) tem a sua própria linha do tempo; por isso o pé pode sair antes do braço.

const GRUPOS = {
  corpo: ['giro', 'px', 'pz'], // gira o boneco inteiro em torno do ponto (px, pz)
  quadril: ['x', 'y', 'z', 'giro', 'frente', 'lado'],
  tronco: ['giro', 'frente', 'lado'],
  cabeca: ['giro', 'frente', 'lado', 'olhos'],
  peE: ['x', 'z', 'alto', 'giro', 'calcanhar'],
  peD: ['x', 'z', 'alto', 'giro', 'calcanhar'],
  bracoE: ['x', 'y', 'z', 'cotovelo', 'punho', 'ombro'],
  bracoD: ['x', 'y', 'z', 'cotovelo', 'punho', 'ombro'],
};

// Curva suave que passa por todos os quadros sem ultrapassar nenhum valor (PCHIP).
export function curva(ts, vs) {
  const n = ts.length;
  if (n === 1) return () => vs[0];
  const h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h[i] = ts[i + 1] - ts[i]; d[i] = (vs[i + 1] - vs[i]) / h[i]; }
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] > 0) {
      const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return (t) => {
    if (t <= ts[0]) return vs[0];
    if (t >= ts[n - 1]) return vs[n - 1];
    let i = 0;
    while (t > ts[i + 1]) i++;
    const s = (t - ts[i]) / h[i], s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * vs[i] + (s3 - 2 * s2 + s) * h[i] * m[i]
      + (3 * s2 - 2 * s3) * vs[i + 1] + (s3 - s2) * h[i] * m[i + 1];
  };
}

function pontos(quadros, poses) {
  const p = {};
  const por = (grupo, canal, t, v) => {
    const lista = (p[`${grupo}.${canal}`] ??= []);
    if (lista.at(-1)?.[0] === t) lista.pop(); // dois valores no mesmo instante: vale o último
    lista.push([t, v]);
  };
  for (const q of quadros) {
    for (const grupo of Object.keys(GRUPOS)) {
      const v = q[grupo];
      const deOutra = typeof v === 'string' ? v : q.pose;
      for (const canal of GRUPOS[grupo]) {
        const proprio = typeof v === 'object' ? v[canal] : undefined;
        const valor = proprio ?? (deOutra ? poses[deOutra][grupo]?.[canal] ?? 0 : undefined);
        if (valor !== undefined) por(grupo, canal, q.t, valor);
      }
    }
  }
  return p;
}

export class Movimento {
  constructor(def, poses, erro = null) {
    this.def = def;
    this.erro = erro;
    this.etapas = erro?.etapas ?? def.etapas;
    this.duracao = erro?.duracao ?? def.duracao;
    const p = pontos(def.quadros, poses);
    if (erro) {
      // No erro, só as partes citadas mudam; o resto continua como no movimento certo.
      const pe = pontos(erro.quadros, poses);
      const trocados = new Set(Object.keys(pe).map((k) => k.split('.')[0]));
      for (const k of Object.keys(p)) if (trocados.has(k.split('.')[0])) delete p[k];
      Object.assign(p, pe);
    }
    this.canais = Object.entries(p).map(([k, lista]) => {
      const [grupo, canal] = k.split('.');
      return { grupo, canal, f: curva(lista.map((x) => x[0]), lista.map((x) => x[1])) };
    });
    this.fantasma = def.fantasma ? poses[def.fantasma] : null;

    // Soco do adversário, nas defesas
    this.golpes = ((erro && 'golpe' in erro ? erro.golpe : def.golpe) ?? []).map(({ origem, quadros }) => {
      const ts = quadros.map((k) => k.t);
      return { origem, de: ts[0], ate: ts.at(-1), pos: ['x', 'y', 'z'].map((c) => curva(ts, quadros.map((k) => k[c]))) };
    });
  }

  golpeEm(t) {
    const g = this.golpes.find((k) => t >= k.de && t <= k.ate);
    return g ? { origem: g.origem, pos: g.pos.map((f) => f(t)) } : null;
  }

  em(t) {
    const pose = {};
    for (const g of Object.keys(GRUPOS)) pose[g] = {};
    for (const c of this.canais) pose[c.grupo][c.canal] = c.f(t);
    return pose;
  }

  etapaEm(t) {
    let i = 0;
    while (i < this.etapas.length - 1 && t >= this.etapas[i].ate) i++;
    return i;
  }
}

// Junta vários golpes em uma combinação ("1-2-3").
//
// Cada golpe vira a diferença entre a pose dele e a pose em que ele começou. Somando as
// diferenças, o próximo golpe já sai enquanto o anterior volta, sem parar na guarda, e a
// ordem de dentro de cada golpe (pé, quadril, ombro, braço) continua a mesma.
export class Combinacao {
  constructor(chamada, { poses, movimentos, golpes, chamadas }, nomes = {}) {
    this.partes = chamada.split('-');
    this.base = poses.guarda;
    this.def = {};
    this.erro = null;
    this.fantasma = null;
    this.trechos = [];
    this.golpes = [];
    const livre = { E: 0, D: 0 };
    let inicio = 0;
    for (const parte of this.partes) {
      const c = chamadas[parte];
      if (!c) throw new Error(`Chamada desconhecida: ${parte}`);
      const mov = new Movimento(movimentos[c.mov] ?? golpes[c.mov], poses);
      const em = Math.max(inicio, c.mao ? livre[c.mao] : 0); // a mesma mão só sai de novo depois de voltar
      const desloca = em - c.de;
      this.trechos.push({ ...c, parte, em, desloca, canais: mov.canais.map((k) => ({ ...k, v0: k.f(c.de) })) });
      if (c.mao) livre[c.mao] = desloca + c.livre;
      inicio = desloca + c.solta;
      for (const g of mov.golpes) {
        if (g.de < c.de || g.ate > c.ate + 0.5) continue;
        this.golpes.push({ origem: g.origem, de: g.de + desloca, ate: g.ate + desloca, pos: g.pos.map((f) => (t) => f(t - desloca)) });
      }
    }
    this.fim = Math.max(...this.trechos.map((x) => x.desloca + x.ate));
    this.duracao = this.fim + 0.3;
    this.fica = this.trechos.some((x) => x.fica); // termina fora do lugar inicial
    this.etapas = this.trechos.map((x, i) => ({
      ate: this.trechos[i + 1]?.em ?? this.duracao,
      texto: nomes[x.parte] ?? x.parte,
      destaque: x.mao ? [`mao${x.mao}`, `braco${x.mao}`, `cotovelo${x.mao}`] : x.fica ? ['peE', 'pontaE', 'peD', 'pontaD'] : ['cabeca', 'tronco'],
    }));
  }

  em(t) {
    const pose = {};
    for (const g of Object.keys(GRUPOS)) pose[g] = { ...this.base[g] };
    for (const x of this.trechos) {
      const s = Math.min(x.ate, Math.max(x.de, t - x.desloca));
      for (const c of x.canais) {
        if (c.canal === 'px' || c.canal === 'pz') pose[c.grupo][c.canal] = c.v0; // eixo do giro: vale inteiro
        else pose[c.grupo][c.canal] = (pose[c.grupo][c.canal] ?? 0) + c.f(s) - c.v0;
      }
    }
    return pose;
  }
}
for (const m of ['golpeEm', 'etapaEm']) Combinacao.prototype[m] = Movimento.prototype[m];
