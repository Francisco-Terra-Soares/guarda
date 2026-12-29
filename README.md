# Guarda

App de treino de boxe para iniciantes. Roda no navegador, sem servidor e sem login. Os dados ficam no aparelho.

## Situação

| Etapa | Situação |
| --- | --- |
| 1. Esqueleto | Pronta: 5 telas e tema escuro |
| 2. Conteúdo | Pronta: textos, treinos e as 12 animações, cada uma com os seus erros comuns. Falta conferir a fluidez em um celular e a naturalidade com um professor |
| 3. Player | Pronta no computador: treino completo, timer livre, bipes, vibração, voz e boneco com as combinações. Falta conferir no celular se a tela fica acesa |
| 4. Plano e registro | Pronta: boas-vindas, semana, treino de 10 minutos, registro do treino e card da aula |
| 5. Progresso e backup | Pronta: gráfico de 12 semanas, sequência, fundamentos por estado, histórico, exportar, importar e apagar. Falta conferir no celular o arquivo salvo em Downloads |
| 6. PWA e publicação | Publicado no GitHub Pages. No computador, o app passa no teste de instalação do Chrome, abre sem internet e se atualiza. Falta instalar e conferir em um celular |

Também prontos: a página das combinações em câmera lenta, de vários ângulos, e o modo espelho com a câmera. O espelho foi testado com uma câmera simulada; falta conferir com a câmera de um celular.

Ainda por fazer: a versão 2D simplificada.

## Rodar no computador

É preciso ter Python instalado. Na pasta do projeto:

```
python servidor.py
```

Depois abra `http://localhost:8123`. Abrir o `index.html` com dois cliques não funciona, porque o navegador bloqueia os módulos.

A página `http://localhost:8123/teste.html` mostra todas as animações lado a lado, nas quatro vistas, e mede os pontos-chave de cada movimento (ordem do soco, largura da base, distância entre a luva e a cabeça). Use `teste.html?so=jab` para ver uma só. Use `teste.html?folha=jab` para ver os momentos principais em uma imagem única, e `teste.html?folha=jab&erros=1` para os erros. As combinações também funcionam: `teste.html?folha=1-2-3`.

## Publicar

O app fica no GitHub Pages, que é gratuito e tem endereço seguro (https). O endereço e o repositório são públicos: qualquer pessoa com o link abre o app. Os treinos e as anotações não vão junto, porque ficam só no celular de cada um.

### 1. Separar os arquivos

```
python preparar.py
```

Este comando não envia nada. Ele copia para a pasta `publicar` só o que deve ir ao ar e escreve em `sw.js` a lista de arquivos que o celular guarda. Rode de novo sempre que mudar algo no app.

### 2. Enviar para o GitHub (uma vez)

O site do GitHub é em inglês; os nomes entre aspas são os que aparecem na tela.

1. Crie uma conta gratuita em `github.com`. O nome de usuário vai aparecer no endereço do app.
2. No alto da página, toque no sinal de mais e em "New repository".
3. Em "Repository name", escreva `guarda`. Escolha "Public", ligue "Add README" e clique em "Create repository".
4. Na página do repositório, clique em "Add file" e em "Upload files".
5. Abra a pasta `publicar`, selecione tudo o que está **dentro** dela e arraste para a página. Espere todos os arquivos subirem.
6. Clique no botão verde no fim da página para gravar.

### 3. Ligar o endereço (uma vez)

1. No repositório, abra "Settings" e, no menu do lado, "Pages".
2. Em "Source", deixe "Deploy from a branch". Em "Branch", escolha `main` e a pasta `/(root)`. Clique em "Save".
3. Espere até 10 minutos e abra a página de novo. O endereço será `https://SEU-USUARIO.github.io/guarda/`.

### 4. Instalar no celular

1. Abra o endereço no Chrome do Android.
2. Nos Ajustes do app, em "Aplicativo", espere aparecer "Pronto para usar sem internet".
3. Toque em "Instalar no celular". Se o botão não aparecer, abra o menu do Chrome (três pontinhos) e toque em "Adicionar à tela inicial" ou "Instalar app".
4. Abra o Guarda pelo ícone novo.

### Atualizar depois

Rode `python preparar.py` e repita os passos 4 a 6 do envio; os arquivos de mesmo nome são trocados. Na próxima vez que o app abrir com internet, ele baixa a versão nova e mostra o botão "Atualizar" na tela Hoje. Sem tocar nele, a versão nova entra na abertura seguinte. Os dados do celular não mudam.

## Editar o conteúdo

- `data/fundamentos.json`: textos de cada fundamento. Escreva para destros; o app troca esquerda e direita para canhotos.
- `data/programa.json`: fases, treinos (`blocos`) e quais treinos entram em cada semana (`semanas`). Os tempos são em segundos. `chamadas` é a lista do que a voz pode chamar: números de golpes e defesas separados por hífen, como `"1-esquiva-2"`. `trocaSeg` alterna as instruções a cada tantos segundos.
- `data/animacoes.json`: movimentos do boneco.

### Como funciona `animacoes.json`

- `poses`: posições completas com nome (`emPe`, `base`, `guarda`).
- `quadros`: o que muda em cada instante `t`, em segundos na velocidade 1x. Só as partes citadas mudam. Um texto no lugar dos valores copia a parte de uma pose: `"bracoD": "guarda"`.
- `etapas`: legenda, partes destacadas e setas, cada uma até o instante `ate`.
- `erros`: só as partes que saem erradas; o resto vem do movimento certo.
- `golpe`: a luva azul do adversário, com o ponto de onde ela sai (`origem`) e o caminho. É uma lista, porque pode haver mais de um soco.
- `oponente`: o adversário transparente, a `z` metros de distância.
- `corpo` (dentro de um quadro): gira o corpo inteiro em volta do ponto `px`, `pz`. Serve para o pivô.
- `camera`: ajusta uma das quatro vistas só naquele movimento ou naquele erro.
- `caminho`: pontos que mostram por onde passa a mão ou a cabeça, entre os instantes `de` e `ate`.
- `setas` (dentro de uma etapa): setas de giro, ou `reta` para uma seta no chão.
- `golpes`: o gancho de direita (4) e o uppercut de esquerda (5), que só existem nas combinações.
- `chamadas`: o pedaço de cada movimento usado nas combinações. `de` e `ate` marcam o trecho, `solta` é quando o próximo golpe pode sair e `livre` é quando a mão já voltou.

Medidas em metros e graus. O boneco olha para +z, a esquerda dele é +x. As luvas são medidas a partir da cabeça. `giro` positivo vira para a esquerda do boneco. `cotovelo` 0 aponta para o chão e 90 para o lado.

Depois de mudar qualquer valor, abra `teste.html` e veja se tudo continua "certo".

## Escolhas feitas

- **Poses por posição, não só por rotação.** O documento pede a rotação de cada articulação. Aqui quadril, tronco, cabeça, pés e punhos usam rotação, mas pés e luvas também têm posição, e o app calcula joelhos e cotovelos. Só com rotações, os pés escorregam no chão e o soco não sai em linha reta.
- **Vista de frente espelhada.** Como em um espelho, a esquerda do boneco aparece à esquerda da tela. Nessa vista o giro vai até 75° para cada lado, porque atrás do boneco a imagem espelhada mostraria o lado errado. As outras vistas giram por completo.
- **Vista de cima.** O corpo fica transparente nas etapas sobre os pés.
- **12 fundamentos.** O pivô do pé da frente está nas páginas do gancho e de sair pelo lado. O gancho de direita é citado na página do gancho. O exercício da vassoura aparece no direto e no gancho.
- **Uppercut com a mão de trás.** É o golpe número 6 da lista do documento. O uppercut da frente (5) aparece só nas combinações.
- **Gancho de direita (4).** A animação existe, mas nenhuma combinação do documento usa esse golpe. Para a voz chamar, acrescente por exemplo `"4"` às `chamadas` da fase 3 em `programa.json`.
- **Combinações montadas, não desenhadas.** O app junta os golpes já conferidos: o próximo sai enquanto o anterior volta. A mesma mão só sai de novo depois de voltar ao rosto.
- **Página das combinações.** Fica em Fundamentos e na tela antes do treino. Lista os 6 golpes e as combinações novas de cada fase, tiradas das `chamadas` em `programa.json`: uma combinação nova ali aparece sozinha na página. Abre de costas, para copiar sem inverter os lados.
- **Modo espelho.** Abre pelo botão "Comparar no espelho", nos fundamentos e nas combinações. O boneco fica sempre de frente. Com um em cada metade, a imagem da câmera aparece inteira, sem cortar cabeça e pés; sobreposta, ela preenche a tela. A câmera desliga ao sair da tela ou do app. Nada é gravado nem enviado. O navegador só libera a câmera em `https` ou em `localhost`.
- **Velocidade das chamadas.** Lenta: 6 a 8 s; média: 5 a 7 s; rápida: 4 a 6 s. O boneco acelera junto. Uma chamada nunca começa antes de o boneco terminar a anterior.
- **Dez segundos de preparo** antes do primeiro round, além do tempo do treino.
- **Pular.** No round, pula o bloco inteiro; na preparação e no descanso, só a espera. No timer livre, pula o round.
- **Rounds.** Duração, descanso e velocidade ficam salvos nos Ajustes e valem para todos os treinos. O número de rounds vem do treino e pode ser mudado antes de começar.
- **Exercícios com chamada.** Na técnica lenta do bloqueio e do aparar, o próprio app chama, como pede a tabela de exercícios.
- **Botão voltar do celular.** Durante o treino, pausa e pergunta antes de encerrar.
- **Luva azul e adversário transparente.** Aparecem só nas defesas e na saída, para mostrar do que o boneco está se defendendo.
- **Semana de segunda a domingo.** O plano começa no primeiro dia de treino em casa depois das boas-vindas. Com 2 dias por semana, entram os 2 primeiros treinos da lista daquela semana.
- **Treino perdido.** Fica como "não feito" e o plano segue. Dá para fazer mesmo assim pela tela Semana, ou adiantar o próximo em um dia de descanso; ele conta no dia do plano a que pertence.
- **Treino de 10 minutos.** O descanso entre os rounds é de 30 s, para fechar em 10 minutos. Vale como o treino do dia e conta para a fase.
- **Fases.** O app avança sozinho no momento em que a fase fica completa (6 treinos de casa e todos os fundamentos firmes) e avisa na tela Hoje. Quem volta a uma fase já completa não é avançado de novo. Se passarem as 4 semanas sem completar, os treinos da fase se repetem.
- **Correção do professor.** Se o card da aula tem uma correção, o primeiro treino de casa depois dela, em até 7 dias, troca a técnica pelo fundamento corrigido e mostra a anotação. O treino de 10 minutos não tem técnica, então a correção espera o próximo treino completo.
- **Registro.** O treino é salvo assim que termina, antes da nota. Encerrar no meio também pode registrar; menos de 1 minuto não conta.
- **Sequência.** Conta semanas seguidas com 2 treinos ou mais, incluindo o timer livre. A aula com o professor não entra na conta.
- **Gravar 1 round.** A sugestão aparece uma vez por semana, depois do primeiro treino.
- **Gráfico.** Conta os treinos de casa e o timer livre, como a sequência. A linha marca 2 treinos; as semanas que chegam lá ficam verdes. Tocar em uma barra mostra os números da semana.
- **Backup.** O arquivo é uma cópia exata do que está salvo. Importar substitui tudo, não junta os dois. Antes de trocar, o app confere cada campo e recusa arquivos estragados sem mexer nos dados. A primeira tela de boas-vindas também importa, para quem trocou de celular.
- **Campos a mais nos dados.** Além do modelo do documento: `inicioFase`, `avisoFase`, `perfil.volumeBipes`, `perfil.avisoVozVisto`, `perfil.videoSemana` e `perfil.espelho` (posição do boneco no espelho); nos treinos, `titulo`, `treino`, `plano` (dia do plano), `fundamento` e `curto`; nas aulas, `fundamento`; nos fundamentos, `anotadoEm`. Um campo novo precisa entrar também na conferência de `js/backup.js`. O timer livre usa `tipo: "livre"`.
- **Checklist.** As marcas não são guardadas; servem só para a conferência do momento.
- **Uso sem internet.** Na primeira visita o celular guarda todos os arquivos (cerca de 1 MB). Uma versão nova só entra depois de baixar inteira; se o envio ou a internet falhar no meio, a antiga continua valendo. Em `localhost:8123` essa cópia fica desligada, para as mudanças aparecerem na hora. Para testar com ela: `python publicar/servidor.py 8124`.
- **Teste de instalação.** O documento pede o Lighthouse, mas as versões atuais dele não avaliam mais a instalação. No lugar, foi usada a verificação do próprio Chrome, que não apontou nenhum impedimento.
- **Three.js 0.170.0**, copiado do pacote oficial do npm para `js/vendor`.
