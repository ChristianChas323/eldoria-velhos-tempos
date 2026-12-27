# Eldoria: Velhos Tempos — v3.8.0

RPG 2D Pixel Art Full HD (100 andares, 7 heróis jogáveis, mapas sandbox gigantes, contas sincronizadas PC ↔ Celular e **Multijogador Online 2–4 jogadores**).

## 🎮 Jogar & Instalar no PC (Windows / Mac / Linux) — Zero vírus!
Abra no **Chrome** ou **Edge**:

👉 **https://christianchas323.github.io/eldoria-velhos-tempos/**

1. Clique no botão **📲 Instalar** no topo do jogo (ou no ícone de instalação na barra de endereços do navegador).
2. Confirme **Instalar**.
3. Pronto! O jogo fica na Área de Trabalho e Barra de Tarefas com o ícone oficial de Eldoria, abre em janela própria, funciona offline e **atualiza sozinho** sem baixar `.exe`!

## 📱 Jogar & Instalar no Celular (Android / iPhone)
- **Android / iPhone via Navegador (PWA):** abra o link acima no Chrome/Safari e toque em **Instalar aplicativo** / **Adicionar à Tela de Início**.
- **APK Android Oficial (com OTA automático):** [https://drive.google.com/file/d/1euKQEBj9CExYHvIRxy0ExIAn2X_WQQuQ/view?usp=sharing](https://drive.google.com/file/d/1euKQEBj9CExYHvIRxy0ExIAn2X_WQQuQ/view?usp=sharing)

## 🌐 Multijogador Online (2–4 Jogadores)
1. Toque em **🌐 Online** no topo ou no menu principal.
2. Em **Salas**, veja salas abertas automaticamente ou toque em **🩺 Testar Conexão** para checar a latência real dos servidores.
3. Em **Criar Sala**, crie uma sala **Pública** (visível para todos sem link!) ou **Privada** (com código `ELD-XXXXXX` e link de convite).
4. Também funciona com **Contas** multiplataforma: o mesmo login funciona no PC e no Celular.


## Alterações da versão 3.8.0

- **Cooperativo.** O anfitrião valida compras, vendas, presentes e melhorias. Cada jogador mantém sua mochila, e o grupo compartilha ouro e estoque por setor. Os botões de presente indicam o jogador de destino. Para usar as novas operações e a compactação do inventário, atualizem o jogo em todos os dispositivos antes de entrar na sala.
- **Andar 26.** A fuga dura três minutos. Os obstáculos e a saída são sincronizados, e o corredor cresce para a escada continuar acessível.
- **Controles.** Use E para interagir e P para a suprema. Nas salas, direcione o golpe com o movimento. Parado, o ataque básico busca um alvo próximo com caminho livre.
- **Inventário.** Abra B, procure por nome, atributo ou efeito e filtre por categoria ou raridade. Clique no item da mochila e escolha o espaço que ele substituirá. A tabela compara os itens e o resumo indica o efeito final no herói. Cada nível da forja soma 10% dos atributos positivos de base, até +5.
- **HUD e Anomalias.** As barras numeradas mostram vidas independentes. Cada herói recebe até oito relíquias diferentes por partida. Quando o conjunto se completa, a próxima vitória concede 1 PH. As partidas antigas incorporam as relíquias que o herói ainda possui.
- **Chefes.** No andar 10, Malakor alterna Chuva de Cinzas e Coroa de Brasas. No 20, o Barão usa Dízimo Carmesim e Guilhotina. As áreas marcadas indicam onde o ataque acertará. A segunda fase começa com 55% de vida.

## Verificação

Na raiz do projeto, com Node.js 20 ou posterior, execute `node tests/regression.cjs`. O teste usa o código do jogo com uma simulação de DOM e quatro instâncias locais ligadas por BroadcastChannel. Nenhum pacote adicional é necessário.

Para testar em navegador, sirva a pasta por HTTP local e abra `/?net=local` em duas abas. Crie uma sala na primeira e entre pelo código na segunda. Confira as mochilas após uma compra e um presente. Para avaliar o ping, repita em duas redes reais sem o parâmetro local. Observe o indicador de conexão e os milissegundos no HUD do convidado.
