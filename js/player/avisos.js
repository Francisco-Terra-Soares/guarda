// Bipes, vibração, voz e tela acesa.
import { ler } from '../store.js';
import { lado } from '../util.js';

// ---------- Bipes ----------
let audio = null;

// Só funciona depois de um toque na tela; por isso é chamada pelos botões.
export function ligarSom() {
  try {
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume();
  } catch { audio = null; }
}

function bipe(freq, dur, em = 0) {
  const vol = ler().perfil.volumeBipes;
  if (!audio || !vol) return;
  const t = audio.currentTime + em;
  const osc = audio.createOscillator(), ganho = audio.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  ganho.gain.setValueAtTime(0.0001, t);
  ganho.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  ganho.gain.setValueAtTime(vol, t + dur * 0.7);
  ganho.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(ganho).connect(audio.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const vibrar = (padrao) => { try { navigator.vibrate?.(padrao); } catch { /* aparelho sem vibração */ } };

export const avisar = {
  inicio() { bipe(1050, 0.6); vibrar(500); },
  fim() { bipe(520, 0.35); bipe(520, 0.7, 0.45); vibrar([300, 150, 300]); },
  dezSegundos() { bipe(880, 0.14); bipe(880, 0.14, 0.24); },
  troca() { bipe(760, 0.2); vibrar(120); },
};

// ---------- Voz ----------
const NUMEROS = { 1: 'um', 2: 'dois', 3: 'três', 4: 'quatro', 5: 'cinco', 6: 'seis' };
export const falaDaChamada = (chamada) => lado(chamada.split('-').map((p) => NUMEROS[p] ?? p).join(', '));

const sintese = window.speechSynthesis;
let voz = null, vozes = [];
function escolherVoz() {
  vozes = sintese?.getVoices() ?? [];
  const lingua = (v) => v.lang.replace('_', '-').toLowerCase();
  // Prefere a que funciona sem internet
  const boas = (inicio) => vozes.filter((v) => lingua(v).startsWith(inicio)).sort((a, b) => b.localService - a.localService);
  voz = boas('pt-br')[0] ?? null;
}
escolherVoz();
sintese?.addEventListener?.('voiceschanged', escolherVoz);

// 'ok', 'outra' (existe voz, mas não em português do Brasil) ou 'nenhuma'. A lista pode demorar a chegar.
export async function situacaoDaVoz() {
  if (!sintese) return 'nenhuma';
  for (let i = 0; i < 15 && !vozes.length; i++) { await new Promise((r) => setTimeout(r, 100)); escolherVoz(); }
  return voz ? 'ok' : vozes.length ? 'outra' : 'nenhuma';
}

let falando = null; // guardar a fala evita que o Chrome a descarte no meio
export function falar(texto, { juntar = false } = {}) {
  if (!sintese || !ler().perfil.voz) return;
  if (!juntar) sintese.cancel();
  falando = new SpeechSynthesisUtterance(texto);
  falando.lang = 'pt-BR';
  if (voz) falando.voice = voz;
  sintese.speak(falando);
}
export const calar = () => sintese?.cancel();

// ---------- Tela acesa ----------
let trava = null, querAcesa = false;
async function pedirTrava() {
  if (!querAcesa || document.hidden || (trava && !trava.released)) return;
  try {
    const nova = await navigator.wakeLock.request('screen');
    if (querAcesa) trava = nova; else nova.release();
  } catch { trava = null; }
}
// O navegador solta a trava quando o app sai da frente; ao voltar, pede de novo.
document.addEventListener('visibilitychange', () => { pedirTrava(); if (!document.hidden && querAcesa && audio) audio.resume(); });

export const telaAcesa = {
  disponivel: 'wakeLock' in navigator,
  ligar() { querAcesa = true; return pedirTrava(); },
  desligar() { querAcesa = false; trava?.release(); trava = null; },
  get ativa() { return !!trava && !trava.released; },
};
