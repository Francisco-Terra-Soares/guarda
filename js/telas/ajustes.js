import { el, opcoes } from '../util.js';
import { ler, mudar } from '../store.js';
import { blocoBackup } from '../backup.js';
import { escolherDias } from '../dias.js';
import { blocoInstalar } from '../instalar.js';
import { guardarDias } from '../plano.js';
import { ajustesRound } from '../player/ajustes-round.js';
import { avisar, falar, ligarSom, situacaoDaVoz } from '../player/avisos.js';

const AVISO_VOZ = {
  outra: 'Este aparelho não tem voz em português do Brasil. O app vai usar a voz padrão. Para instalar a voz, abra as configurações do Android e procure por “conversão de texto em voz”.',
  nenhuma: 'Este aparelho não tem voz instalada. Durante o treino, siga as combinações pela tela e pelo boneco.',
};

export async function montar() {
  const p = ler().perfil;
  const avisoVoz = el('div', { classe: 'painel', hidden: true });
  situacaoDaVoz().then((s) => {
    if (s === 'ok' || ler().perfil.avisoVozVisto) return; // avisa uma vez só
    avisoVoz.append(el('p', {}, AVISO_VOZ[s]), el('button', {
      type: 'button', onclick: () => { mudar((d) => { d.perfil.avisoVozVisto = true; }); avisoVoz.remove(); },
    }, 'Entendi'));
    avisoVoz.hidden = false;
  });
  const diasFaltando = el('p', { classe: 'aviso', role: 'status', hidden: true }, 'Ainda não mudou: enquanto faltar um dia, valem os dias de antes.');
  const mudarVolume = (e) => {
    mudar((d) => { d.perfil.volumeBipes = +e.target.value; });
    ligarSom();
    avisar.dezSegundos();
  };

  return {
    conteudo: [
      el('h1', {}, 'Ajustes'),
      avisoVoz,
      el('h2', {}, 'Sua guarda'),
      opcoes('Sua guarda', [['destro', 'Sou destro'], ['canhoto', 'Sou canhoto']], p.guarda,
        (v) => mudar((d) => { d.perfil.guarda = v; })),
      el('p', { classe: 'suave pequeno', style: 'margin-top:12px' }, 'Destro fica com o pé esquerdo na frente; canhoto, com o direito. A escolha troca esquerda e direita nos textos e vira o boneco.'),
      el('h2', {}, 'Seus dias'),
      escolherDias(p.diaAula, p.diasCasa, (aula, casa, ok) => { diasFaltando.hidden = ok; if (ok) guardarDias(aula, casa); }),
      diasFaltando,
      el('h2', {}, 'Rounds'),
      el('p', { classe: 'suave pequeno' }, 'O número de rounds vale para o timer livre. Nos treinos do plano, ele vem do treino e pode ser mudado antes de começar.'),
      ajustesRound(),
      el('h2', {}, 'Voz e bipes'),
      el('div', { classe: 'campos' },
        el('div', { classe: 'campo' }, el('span', { classe: 'rotulo' }, 'Voz que chama as combinações'),
          opcoes('Voz', [[true, 'Ligada'], [false, 'Desligada']], p.voz, (v) => mudar((d) => { d.perfil.voz = v; }))),
        el('div', { classe: 'campo' }, el('label', { classe: 'rotulo', for: 'volume' }, 'Volume dos bipes'),
          el('input', { type: 'range', id: 'volume', min: '0', max: '1', step: '0.1', value: String(p.volumeBipes), onchange: mudarVolume })),
        el('button', { type: 'button', onclick: () => { ligarSom(); avisar.inicio(); setTimeout(() => falar('Um, dois'), 700); } }, 'Ouvir um teste')),
      el('h2', {}, 'Backup'),
      el('p', { classe: 'suave' }, 'Seus dados ficam só neste aparelho. Desinstalar o app ou limpar os dados do Chrome apaga tudo, então exporte de vez em quando.'),
      blocoBackup(),
      el('h2', {}, 'Aplicativo'),
      blocoInstalar(),
    ],
  };
}
