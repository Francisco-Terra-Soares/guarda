// Card da aula com o professor: o que foi treinado e o que ele corrigiu.
import { apagar, el, escolha, lado, lerJSON } from '../util.js';
import { hojeISO, ler, mudar } from '../store.js';
import { aulaDe, ehAula, guardarAula, somar } from '../plano.js';

// Sem data no endereço, sugere o último dia de aula
function ultimaAula() {
  for (let i = 0; i < 7; i++) if (ehAula(somar(hojeISO(), -i))) return somar(hojeISO(), -i);
  return hojeISO();
}

export async function montar(dia) {
  const funds = await lerJSON('data/fundamentos.json');
  const data0 = /^\d{4}-\d\d-\d\d$/.test(dia ?? '') ? dia : ultimaAula();
  const aula = aulaDe(data0);
  let corrigido = aula?.fundamento ?? '';
  const sair = () => { if (history.length < 2) location.hash = '#/hoje'; else history.back(); };

  const data = el('input', { type: 'date', id: 'data', max: hojeISO() });
  data.value = data0;
  const treinado = el('textarea', { id: 'treinado', placeholder: 'Ex.: jab e direto no saco' });
  treinado.value = aula?.treinado ?? '';
  const correcoes = el('textarea', { id: 'correcoes', placeholder: 'Ex.: voltar a mão para o rosto mais rápido' });
  correcoes.value = aula?.correcoes ?? '';
  const erro = el('p', { classe: 'erro', role: 'alert', hidden: true });

  function salvar() {
    const campos = { data: data.value, treinado: treinado.value.trim(), correcoes: correcoes.value.trim(), fundamento: corrigido };
    const falta = !campos.data || campos.data > hojeISO() ? 'Escolha o dia da aula, até hoje.'
      : aulaDe(campos.data) && aulaDe(campos.data) !== aula ? 'Já existe uma aula registrada nesse dia. Abra essa aula no Progresso para mudar.'
      : !campos.treinado && !campos.correcoes ? 'Escreva o que foi treinado ou o que o professor corrigiu.'
        : corrigido && !campos.correcoes ? 'Escreva a correção, ou marque “Nenhum específico”.' : '';
    erro.textContent = falta;
    erro.hidden = !falta;
    if (falta) return;
    guardarAula(aula?.id, campos);
    sair();
  }

  return {
    conteudo: [
      el('button', { type: 'button', classe: 'voltar', onclick: sair }, '‹ Voltar'),
      el('h1', {}, 'Aula com o professor'),
      el('div', { classe: 'campos', style: 'margin-top:20px' },
        el('div', {}, el('label', { for: 'data' }, 'Dia'), data),
        el('div', {}, el('label', { for: 'treinado' }, 'O que foi treinado'), treinado),
        el('div', {}, el('label', { for: 'correcoes' }, 'O que o professor corrigiu'), correcoes),
        el('div', {}, el('span', { classe: 'rotulo' }, 'A correção é de qual fundamento?'),
          el('p', { classe: 'suave pequeno', style: 'margin-bottom:10px' }, 'Seu próximo treino em casa repete esse fundamento e mostra a correção.'),
          escolha('Fundamento corrigido', [['', 'Nenhum específico'], ...funds.map((f) => [f.id, lado(f.nome)])], corrigido, (v) => { corrigido = v; }))),
      erro,
      el('div', { classe: 'rodape-fixo sobre-barra' }, el('button', { type: 'button', classe: 'principal', onclick: salvar }, 'Salvar a aula')),
      aula && apagar('Apagar esta aula', () => { mudar((d) => { d.aulas = d.aulas.filter((a) => a !== aula); }); sair(); }),
    ],
  };
}
