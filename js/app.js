import { el } from './util.js';
import { hojeISO, ler } from './store.js';
import { prepararOffline } from './instalar.js';
import * as boasvindas from './telas/boasvindas.js';
import * as hoje from './telas/hoje.js';
import * as semana from './telas/semana.js';
import * as fundamentos from './telas/fundamentos.js';
import * as progresso from './telas/progresso.js';
import * as ajustes from './telas/ajustes.js';
import * as treino from './telas/treino.js';
import * as registro from './telas/registro.js';
import * as aula from './telas/aula.js';
import * as combinacoes from './telas/combinacoes.js';
import * as espelho from './telas/espelho.js';

const telas = {
  boasvindas, hoje, semana, fundamentos, progresso, ajustes, registro, aula, combinacoes, espelho,
  treino, curto: { montar: treino.montarCurto }, livre: { montar: treino.montarLivre },
};
const CHEIAS = ['boasvindas', 'treino', 'curto', 'livre', 'registro', 'espelho']; // abrem por cima da barra
const alvo = document.getElementById('tela');
let limpar = null;
let vez = 0;
let dia = hojeISO(); // dia mostrado na tela

async function abrir() {
  const [, nome, ...resto] = location.hash.split('/');
  const primeiraVez = ler().perfil.diasCasa.length === 0;
  const tela = primeiraVez ? 'boasvindas' : telas[nome] && nome !== 'boasvindas' ? nome : 'hoje';
  const minha = ++vez;
  dia = hojeISO();

  for (const a of document.querySelectorAll('#barra a')) {
    if (a.dataset.tela === (tela === 'combinacoes' ? 'fundamentos' : tela)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }

  document.body.classList.toggle('cheia', CHEIAS.includes(tela));

  limpar?.();
  limpar = null;
  try {
    const r = await telas[tela].montar(...resto);
    if (minha !== vez) { r.limpar?.(); return; } // o usuário já foi para outra tela
    alvo.replaceChildren(...[r.conteudo].flat(Infinity).filter(Boolean));
    limpar = r.limpar ?? null;
    window.scrollTo(0, 0);
    r.aoEntrar?.();
  } catch (erro) {
    console.error(erro);
    if (minha === vez) {
      window.scrollTo(0, 0);
      alvo.replaceChildren(
        el('h1', {}, 'Esta tela não abriu'),
        el('p', { classe: 'suave' }, 'O conteúdo não carregou. Feche o app e abra de novo; se continuar, abra uma vez com internet.'),
        el('a', { classe: 'botao', href: '#/hoje' }, 'Ir para Hoje'),
      );
    }
  }
}

window.addEventListener('hashchange', abrir);
// O app pode ficar aberto de um dia para o outro
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && dia !== hojeISO() && !document.body.classList.contains('cheia')) abrir();
});
abrir();
prepararOffline();
