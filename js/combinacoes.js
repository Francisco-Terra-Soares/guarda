// O que é preciso saber de cada combinação: nome, fase, golpes e o fundamento de cada parte.

// Partes que não têm página própria usam a do fundamento mais próximo, com o ponto-chave certo delas
const EXTRAS = {
  4: { fundamento: 'gancho', ponto: 'Girar o pé de trás, o quadril e o tronco juntos' },
  5: { fundamento: 'uppercut', ponto: 'Dobrar os joelhos e subir com as pernas, com o punho virado para você' },
  'passo atrás': { fundamento: 'passo', ponto: 'O pé de trás sai primeiro e o da frente acompanha' },
};

export const partesDe = (chamada) => chamada.split('-');
export const nomeDaParte = (programa, p) => programa.golpes[p] ?? p[0].toUpperCase() + p.slice(1);
export const nomeCompleto = (programa, chamada) => {
  const t = partesDe(chamada).map((p) => nomeDaParte(programa, p).toLowerCase()).join(', ');
  return t[0].toUpperCase() + t.slice(1);
};

// Título curto: "1 · esquiva · 2", ou o nome quando é um golpe só
export const titulo = (programa, chamada) => {
  const partes = partesDe(chamada);
  return partes.map((p) => (partes.length > 1 && programa.golpes[p] ? p : nomeDaParte(programa, p))).join(' · ');
};

// As combinações novas de cada fase. Golpes sozinhos ficam na lista de números.
export function porFase(programa) {
  const vistas = new Set();
  return programa.fases.map((f) => {
    const novas = f.treinos[0].blocos.find((b) => b.tipo === 'sombra').chamadas.filter((c) => !vistas.has(c) && !programa.golpes[c]);
    novas.forEach((c) => vistas.add(c));
    return { ...f, combinacoes: novas };
  });
}

export function detalhar(programa, funds, anim, chamada) {
  return partesDe(chamada).map((p) => {
    const id = EXTRAS[p]?.fundamento ?? anim.chamadas[p].mov;
    return { parte: p, nome: nomeDaParte(programa, p), fundamento: id, ponto: EXTRAS[p]?.ponto ?? funds.find((f) => f.id === id).pontosChave[0] };
  });
}

export const existe = (anim, chamada) => partesDe(chamada).every((p) => Object.hasOwn(anim.chamadas, p));
export const endereco = (chamada) => encodeURIComponent(chamada);
