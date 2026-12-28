# Eldoria • Velhos Tempos 3.9.0

## Como jogar esta versão

Baixe o [ZIP da versão 3.9.0](https://github.com/ChristianChas323/eldoria-velhos-tempos/archive/refs/heads/codex/eldoria-3-9.zip), extraia a pasta e abra **index.html** no navegador. Confira **v3.9.0** na parte inferior do menu. Escolha **Entrar como Convidado** para experimentar sem login. **Jogar** inicia uma partida. Para entrar com amigos, abram a mesma versão e usem **Online (Salas) → Código**.

O endereço público pode estar em outra versão enquanto a atualização aguarda revisão. O HTML baixado oferece o jogo completo. Não há atualização automática do arquivo local nem migração automática dos dados locais de outro endereço.

## Habilidades e equipamentos

- **K** abre as técnicas do personagem. São 15 por herói, em três caminhos. Aprenda a primeira técnica, escolha pelo menos uma das duas especializações e avance até a técnica final. A árvore marcial continua disponível. Maré, Natureza e Vazio completam os oito elementos. O nível 3 libera a magia em **R**.
- **B** abre o equipamento. Clique na lupa e em **Comparar · fixar**, depois escolha outro item do mesmo tipo. A tabela usa os atributos atuais, incluindo a forja. Selecione um atributo na mochila ou nas configurações para priorizar o menor valor equipado quando o grupo de espaços estiver cheio. A troca automática é opcional, aplicada às próximas compras e coletas que melhoram esse valor. O equipamento substituído volta à mochila.
- **G** usa a frase definida na Conta. Apague a frase para voltar às falas aleatórias.
- **E** interage e **P** ativa a suprema. Kingdra registra as formas dos chefes que finaliza. Em **K**, selecione uma forma antes de ativar **P**. A forma fica ativa até perder uma vida. As formas aprendidas continuam no salvamento da partida. **U** e **O** usam a habilidade copiada.
- Kirk ganha 30 s de modo assassino, mais tempo com orbes e especialização. O ataque básico recarrega em 0,5 s. O quarto ataque procura um inimigo acessível em até 320 px. O dano pelas costas aumenta em 55%, a chance aleatória de crítico cai pela metade e as mortes dão 50% a mais de ouro.
- Orbes amplificam o dano das habilidades. Cada herói tem um núcleo próprio. Os grimórios e os pontos de habilidade compartilhados continuam valendo para o grupo.

## Taverna, eventos e arena

Use **T** quando a taverna estiver disponível. No salão, pressione **E** para escolher serviços e **T** para voltar. A tecla **B** abre a mochila para usar elixires. No cooperativo, o salão, os dois desafios individuais e a arena funcionam em paralelo à aventura. Os andares da campanha e as salas obrigatórias continuam compartilhados.

- O último golpe no chefe concede ao responsável de 1 a 2 moedas especiais, até atingir 5 naquele setor. Gastar não reinicia o limite. O saldo atravessa setores. Em salvamentos antigos, a carteira compartilhada vai para o primeiro herói.
- O Mestre ensina três níveis de golpe, defesa e canalização. Cada nível custa uma moeda especial. A alquimia oferece quatro elixires por 35 de ouro cada.
- No PvP online, os dois jogadores devem escolher a mesma aposta, inclusive zero. Use **WASD**, **J** para golpear, **I** para disparar, **U** para defender e **Espaço** para esquivar. Todos começam com 100 de vida de arena. O duelo dura até 90 s. Vitória por nocaute, maior vida restante ou desistência. O perdedor paga a aposta ao vencedor. Empate ou desconexão cancela a cobrança. A campanha conserva vida e corações. Há um treino sem aposta contra a máquina.
- A caça aos cristais e a chuva de brasas duram até 40 s. Cada vitória concede 30 de ouro uma vez por desafio e andar.
- As salas da masmorra medem 2240 × 1260. O Condenado aparece na Mansão Congelada do andar 21. As correntes avisam antes de arrancar um herói do esconderijo. As Anomalias perdem partes do corpo individualmente e as maldições de cada herói permanecem até ele perder uma vida.

## Verificação

Execute `node tests/regression.cjs` na raiz do projeto. A suíte testa as regras do jogo e simula quatro jogadores com BroadcastChannel. A conexão pela internet, o desempenho em celulares e a sincronização de contas externas exigem testes nos dispositivos e serviços correspondentes.
