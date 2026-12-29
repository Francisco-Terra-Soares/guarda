// Modo espelho: a câmera frontal ao lado do boneco, ou por baixo dele.
// A imagem só aparece na tela. Nada é gravado nem enviado.
import { el, lado, lerJSON, opcoes } from '../util.js';
import { ler, mudar } from '../store.js';
import { criarMiniatura } from '../player/miniatura.js';
import { telaAcesa } from '../player/avisos.js';
import { endereco, existe, nomeDaParte, partesDe, titulo } from '../combinacoes.js';

const PROBLEMAS = {
  NotAllowedError: ['A câmera não foi liberada.', 'No Chrome, toque nos três pontinhos, depois em Configurações, Configurações do site e Câmera, e permita este endereço. Você pode continuar treinando só com o boneco.'],
  NotFoundError: ['Este aparelho não tem câmera.', 'Você pode continuar treinando só com o boneco.'],
  NotReadableError: ['A câmera está em uso.', 'Feche o outro app que está usando a câmera e tente de novo.'],
  semSuporte: ['A câmera não funciona neste endereço.', 'O navegador só libera a câmera em endereços seguros, que começam com https. Você pode continuar treinando só com o boneco.'],
  outro: ['A câmera não abriu.', 'Tente de novo. Se continuar, feche e abra o app.'],
};

export async function montar(codigo) {
  const [programa, funds, anim] = await Promise.all([lerJSON('data/programa.json'), lerJSON('data/fundamentos.json'), lerJSON('data/animacoes.json')]);
  let id = '';
  try { id = decodeURIComponent(codigo ?? ''); } catch { /* cai no erro abaixo */ }
  const fund = funds.find((f) => f.id === id);
  if (!fund && !existe(anim, id)) throw new Error(`Movimento não encontrado: ${id}`);

  // --- Boneco ---
  const mini = criarMiniatura(anim);
  const legenda = el('p', { classe: 'esp-legenda' });
  const volta = fund ? `#/fundamentos/${id}` : `#/combinacoes/${endereco(id)}`;
  if (fund) mini.repetir(id, 'frente', (i, etapa) => { legenda.textContent = lado(etapa.texto); });
  else {
    const partes = partesDe(id);
    mini.combinar(id, { vel: 0.5, laco: true, vista: 'frente', aoEtapa: (i) => { legenda.textContent = lado(`${partes.length > 1 ? `${i + 1}. ` : ''}${nomeDaParte(programa, partes[i])}`); } });
  }

  // --- Câmera ---
  const video = el('video', { playsInline: true, muted: true, autoplay: true, 'aria-label': 'Sua imagem na câmera', hidden: true });
  const aviso = el('div', { classe: 'esp-aviso' });
  let fluxo = null, quer = false, vivo = true, pedido = 0;

  const convidar = () => aviso.replaceChildren(
    el('p', {}, 'Apoie o celular em pé e afaste-se até aparecer dos pés à cabeça.'),
    el('p', { classe: 'suave pequeno' }, 'Nada é gravado nem enviado.'),
    el('button', { type: 'button', classe: 'principal', onclick: abrir }, 'Abrir a câmera'));

  function falhou(nome) {
    quer = false;
    soltar();
    const [problema, ajuda] =PROBLEMAS[nome] ?? PROBLEMAS.outro;
    aviso.replaceChildren(el('p', { role: 'alert' }, el('b', {}, problema)), el('p', { classe: 'suave pequeno' }, ajuda),
      ...(nome === 'semSuporte' ? [] : [el('button', { type: 'button', onclick: abrir }, 'Tentar de novo')]));
  }

  function soltar() {
    pedido++; // descarta uma câmera que ainda esteja abrindo
    fluxo?.getTracks().forEach((t) => t.stop());
    fluxo = null;
    video.srcObject = null;
    video.hidden = true;
    aviso.hidden = false;
  }

  async function abrir() {
    if (!navigator.mediaDevices?.getUserMedia) { falhou('semSuporte'); return; }
    quer = true;
    soltar();
    const meu = pedido;
    aviso.replaceChildren(el('p', {}, 'Abrindo a câmera…'));
    try {
      const novo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } } }); // 4:3 pega mais do corpo
      if (!vivo || meu !== pedido) { novo.getTracks().forEach((t) => t.stop()); return; } // saiu da tela enquanto abria
      fluxo = novo;
      fluxo.getVideoTracks()[0].addEventListener('ended', () => { if (fluxo === novo) falhou('outro'); });
      video.srcObject = fluxo;
      video.hidden = false;
      aviso.hidden = true;
      await video.play().catch(() => {});
    } catch (e) {
      if (vivo && meu === pedido) falhou(e.name);
    }
  }
  // Com o app em segundo plano, a câmera desliga
  const aoTrocarAba = () => { if (document.hidden) { if (fluxo) soltar(); } else if (quer && !fluxo) abrir(); };
  document.addEventListener('visibilitychange', aoTrocarAba);

  convidar();
  // Quem já liberou não precisa tocar de novo
  navigator.permissions?.query({ name: 'camera' }).then((p) => { if (vivo && !quer && p.state === 'granted') abrir(); }).catch(() => {});
  telaAcesa.ligar();

  // --- Controles ---
  let tocando = true;
  const btPausa = el('button', { type: 'button', classe: 'esp-pausa', onclick: () => { tocando = !tocando; mini.pausar(!tocando); btPausa.textContent = tocando ? 'Pausar' : 'Tocar'; } }, 'Pausar');
  const palco = el('div', { classe: 'esp-palco' });
  const forca = el('input', { type: 'range', min: '0.2', max: '1', step: '0.05', value: '0.6', 'aria-label': 'Transparência do boneco', oninput: (e) => palco.style.setProperty('--forca', e.target.value) });
  const linhaForca = el('label', { classe: 'esp-forca' }, 'Boneco', forca);
  const usarModo = (m) => { palco.dataset.modo = m; linhaForca.hidden = m !== 'sobreposto'; };
  const modo = ler().perfil.espelho ?? 'metades';
  palco.append(el('div', { classe: 'esp-camera' }, video, aviso), el('div', { classe: 'esp-boneco' }, mini.conteudo ?? el('p', { classe: 'suave' }, 'Este aparelho não conseguiu abrir a animação 3D.')));
  usarModo(modo);

  return {
    conteudo: el('section', { classe: 'espelho' },
      el('div', { classe: 'esp-topo' }, el('h1', {}, lado(fund?.nome ?? titulo(programa, id))), el('a', { classe: 'botao', href: volta }, 'Fechar')),
      palco,
      legenda,
      el('div', { classe: 'esp-controles' },
        linhaForca,
        el('div', { classe: 'esp-linha' }, btPausa, opcoes('Velocidade', [[0.25, '0,25x'], [0.5, '0,5x'], [1, '1x']], 0.5, (v) => mini.velocidade(v))),
        opcoes('Posição', [['metades', 'Um em cada metade'], ['sobreposto', 'Um sobre o outro']], modo, (m) => { usarModo(m); mudar((d) => { d.perfil.espelho = m; }); }))),
    limpar() {
      vivo = quer = false;
      soltar();
      document.removeEventListener('visibilitychange', aoTrocarAba);
      telaAcesa.desligar();
      mini.limpar();
    },
  };
}
