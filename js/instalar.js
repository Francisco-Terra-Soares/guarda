// Instalação, uso sem internet e aviso de versão nova.
import { el } from './util.js';

// No endereço de desenvolvimento (servidor.py) nada é guardado, para as mudanças aparecerem na hora.
const DESENVOLVIMENTO = location.port === '8123';
const ouvintes = new Set();
const estado = { offline: DESENVOLVIMENTO ? 'desligado' : 'baixando', convite: null, nova: null };
const mudou = (parte) => { Object.assign(estado, parte); ouvintes.forEach((f) => f()); };

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); mudou({ convite: e }); });
window.addEventListener('appinstalled', () => mudou({ convite: null }));

const instalado = () => matchMedia('(display-mode: standalone)').matches;

export async function prepararOffline() {
  if (DESENVOLVIMENTO) return;
  if (!('serviceWorker' in navigator)) { mudou({ offline: 'semSuporte' }); return; }
  navigator.storage?.persist?.().catch(() => {}); // pede para o Android não apagar os dados quando faltar espaço
  try {
    const registro = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    if (registro.waiting && registro.active) mudou({ nova: registro.waiting });
    const vigiar = (sw) => sw?.addEventListener('statechange', () => {
      if (sw.state === 'installed' && registro.active) mudou({ nova: sw });
      if (sw.state === 'redundant' && !registro.active) mudou({ offline: 'falhou' });
    });
    vigiar(registro.installing);
    registro.addEventListener('updatefound', () => vigiar(registro.installing));
    // O app pode ficar dias aberto em segundo plano: procura versão nova quando ele volta para a tela
    document.addEventListener('visibilitychange', () => { if (!document.hidden) registro.update().catch(() => {}); });
    await navigator.serviceWorker.ready;
    mudou({ offline: 'pronto' });
  } catch (erro) {
    console.warn('Sem cópia offline:', erro);
    mudou({ offline: navigator.serviceWorker.controller ? 'pronto' : 'falhou' });
  }
}

function atualizar() {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  estado.nova.postMessage('trocar');
}

// Mantém um pedaço da tela em dia enquanto ele estiver na página
function vivo(caixa, desenhar) {
  const f = () => { if (caixa.isConnected || !caixa.dataset.usada) desenhar(); else ouvintes.delete(f); };
  f();
  caixa.dataset.usada = 'sim';
  ouvintes.add(f);
  return caixa;
}

// Aviso no alto da tela Hoje. Sem tocar, a versão nova entra sozinha quando o app for fechado e aberto.
export function avisoVersao() {
  const caixa = el('div', { classe: 'painel', role: 'status' });
  return vivo(caixa, () => {
    caixa.hidden = !estado.nova;
    if (estado.nova) caixa.replaceChildren(el('p', {}, 'Há uma versão nova do app. Seus dados continuam iguais.'), el('button', { type: 'button', onclick: atualizar }, 'Atualizar'));
  });
}

const TEXTO = {
  pronto: 'Pronto para usar sem internet.',
  baixando: 'Guardando o app no aparelho para funcionar sem internet…',
  falhou: 'O app ainda não foi guardado no aparelho. Abra de novo com internet.',
  semSuporte: 'Este navegador não guarda o app para uso sem internet. Use o Chrome.',
  desligado: 'Versão de desenvolvimento: precisa do servidor ligado.',
};
export function blocoInstalar() {
  const caixa = el('div', { role: 'status' });
  return vivo(caixa, () => {
    const { convite } = estado;
    const instalar = async () => { mudou({ convite: null }); await convite.prompt(); };
    caixa.replaceChildren(el('p', { classe: 'suave' }, TEXTO[estado.offline]),
      ...(instalado() || estado.offline === 'desligado' ? [] : [convite
        ? el('button', { type: 'button', classe: 'largo', onclick: instalar }, 'Instalar no celular')
        : el('p', { classe: 'suave pequeno' }, 'Para instalar, abra o menu do Chrome (três pontinhos) e toque em “Adicionar à tela inicial” ou “Instalar app”.')]));
  });
}
