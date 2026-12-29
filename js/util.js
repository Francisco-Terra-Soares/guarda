import { canhoto } from './store.js';

const cache = new Map();
export function lerJSON(caminho) {
  if (!cache.has(caminho)) {
    const pedido = fetch(caminho).then((r) => {
      if (!r.ok) throw new Error(`${caminho}: ${r.status}`);
      return r.json();
    });
    pedido.catch(() => cache.delete(caminho));
    cache.set(caminho, pedido);
  }
  return cache.get(caminho);
}

// Os textos são escritos para destros. Para canhotos, troca esquerda e direita.
const TROCA = { esquerda: 'direita', direita: 'esquerda', esquerdo: 'direito', direito: 'esquerdo' };
export function lado(texto, trocar = canhoto()) {
  if (!trocar) return texto;
  return texto.replace(/\b(esquerd[ao]|direit[ao])(s?)\b/gi, (_, p, s) => {
    const novo = TROCA[p.toLowerCase()];
    return (p[0] === p[0].toUpperCase() ? novo[0].toUpperCase() + novo.slice(1) : novo) + s;
  });
}

// Cria elementos sem innerHTML, para que textos digitados nunca virem código.
export function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'classe') e.className = v;
    else if (k === 'html') e.innerHTML = v; // só para ícones escritos no próprio código
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...filhos.flat().filter((f) => f != null && f !== false));
  return e;
}

export const minutos = (seg) => {
  const m = Math.floor(seg / 60), s = Math.round(seg % 60);
  return s ? `${m} min ${s} s` : `${m} min`;
};

// Grupo de botões em que só um fica marcado.
export function opcoes(rotulo, itens, atual, aoEscolher) {
  const grupo = el('div', { classe: 'opcoes', role: 'group', 'aria-label': rotulo });
  for (const [valor, texto] of itens) {
    grupo.append(el('button', {
      type: 'button', 'aria-pressed': String(valor === atual), 'data-valor': String(valor),
      onclick: () => { marcar(grupo, valor); aoEscolher(valor); },
    }, texto));
  }
  return grupo;
}
// Igual, mas para listas compridas: os botões quebram em várias linhas.
export function escolha(...args) {
  const grupo = opcoes(...args);
  grupo.className = 'escolha';
  return grupo;
}
// Apagar pede um segundo toque.
export function apagar(texto, fazer) {
  let armado = false;
  return el('button', {
    type: 'button', classe: 'largo discreto', onclick: (e) => {
      if (armado) { fazer(); return; }
      armado = true;
      e.currentTarget.textContent = 'Toque de novo para apagar';
      e.currentTarget.classList.add('perigo');
    },
  }, texto);
}
export function marcar(grupo, valor) {
  for (const b of grupo.children) b.setAttribute('aria-pressed', String(b.dataset.valor === String(valor)));
}
