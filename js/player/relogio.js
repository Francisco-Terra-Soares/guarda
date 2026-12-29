// Transforma os blocos do treino em trechos e conta o tempo de cada um.

export const NOMES = {
  preparar: 'Prepare-se',
  aquecimento: 'Aquecimento',
  tecnica: 'Técnica lenta',
  sombra: 'Sombra com chamadas',
  livre: 'Timer livre',
  condicionamento: 'Condicionamento',
  alongamento: 'Volta à calma',
};

export const duracaoBloco = (b) =>
  b.rounds ? b.rounds * b.duracaoSeg + (b.rounds - 1) * b.descansoSeg : b.duracaoSeg;

const PREPARO = 10; // segundos para se posicionar antes dos rounds

export function montarTrechos(blocos) {
  const trechos = [];
  blocos.forEach((b, bloco) => {
    if (!b.rounds) {
      trechos.push({ tipo: b.tipo, bloco, dur: b.duracaoSeg, dados: b });
      return;
    }
    trechos.push({ tipo: 'preparar', bloco, dur: PREPARO, dados: b, rounds: b.rounds, round: 1 });
    for (let r = 1; r <= b.rounds; r++) {
      trechos.push({ tipo: 'round', bloco, dur: b.duracaoSeg, dados: b, round: r, rounds: b.rounds });
      if (r < b.rounds) trechos.push({ tipo: 'descanso', bloco, dur: b.descansoSeg, dados: b, round: r + 1, rounds: b.rounds });
    }
  });
  return trechos;
}

// Instrução do momento: divide o tempo entre as instruções, ou troca a cada `trocaSeg`.
export function instrucaoEm({ dados, dur }, decorrido) {
  const lista = dados.instrucoes ?? [];
  if (!lista.length) return -1;
  const cada = dados.trocaSeg ?? dur / lista.length;
  return Math.min(Math.floor(decorrido / cada), dados.trocaSeg ? Infinity : lista.length - 1) % lista.length;
}

// O tempo vem do relógio do aparelho, não da contagem de tiques: se o celular travar por um
// instante, o cronômetro não atrasa.
export class Relogio {
  constructor(trechos, { aoEntrar, aoTique, aoFim }, agora = () => performance.now()) {
    Object.assign(this, { trechos, aoEntrar, aoTique, aoFim, agora });
    this.i = -1;
    this.decorrido = 0;
    this.treinado = 0; // segundos com o relógio andando
    this.rodando = false;
  }

  get trecho() { return this.trechos[this.i]; }
  get resta() { return Math.max(0, this.trecho.dur - this.decorrido); }

  iniciar() { this.continuar(); this.#ir(0); }

  continuar() {
    if (this.rodando || this.acabou) return;
    this.rodando = true;
    this.antes = this.agora();
    this.timer = setInterval(() => this.tique(), 100);
  }

  pausar() {
    if (!this.rodando) return;
    this.tique();
    this.rodando = false;
    clearInterval(this.timer);
  }

  parar() { this.rodando = false; this.acabou = true; clearInterval(this.timer); }

  tique() {
    if (!this.rodando || this.acabou) return;
    const agora = this.agora(), dt = (agora - this.antes) / 1000;
    this.antes = agora;
    this.decorrido += dt;
    this.treinado += dt;
    let i = this.i, sobra = this.decorrido;
    while (i < this.trechos.length && sobra >= this.trechos[i].dur) sobra -= this.trechos[i++].dur;
    if (i !== this.i) this.#ir(i, sobra);
    if (!this.acabou) this.aoTique(this.trecho, this.decorrido, this.resta);
  }

  // No meio dos rounds, pula o bloco inteiro; na preparação e no descanso, só a espera.
  // No timer livre só existe um bloco, então pula o round.
  get puloDoBloco() { return !['preparar', 'descanso'].includes(this.trecho.tipo) && this.trecho.dados.tipo !== 'livre'; }

  pular() {
    let i = this.i + 1;
    if (this.puloDoBloco) while (i < this.trechos.length && this.trechos[i].bloco === this.trecho.bloco) i++;
    this.#ir(i, 0, true);
    if (!this.acabou) this.aoTique(this.trecho, this.decorrido, this.resta);
  }

  #ir(i, sobra = 0, pulou = false) {
    const anterior = this.trecho;
    this.i = i;
    this.decorrido = sobra;
    if (i >= this.trechos.length) { this.parar(); this.aoFim(anterior, pulou); } else this.aoEntrar(this.trecho, anterior, pulou);
  }
}
