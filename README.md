# Eldoria • Velhos Tempos 5.28.0

## [▶ Jogar Eldoria 5.28.0](https://christianchas323.github.io/eldoria-velhos-tempos/?v=5.28.0) · [📲 Baixar App Android (.APK)](https://github.com/ChristianChas323/eldoria-velhos-tempos/releases/latest/download/Eldoria_Velhos_Tempos.apk)

Entre em **Conta** para recuperar seu progresso. Escolha **Jogar**, selecione a dupla e clique em **Entrar na Dungeon**. A campanha tem quatro setores com dez andares cada (40/100 andares).

- **App Android oficial (.APK):** baixe direto pelo [GitHub Releases](https://github.com/ChristianChas323/eldoria-velhos-tempos/releases/latest/download/Eldoria_Velhos_Tempos.apk) — atualizações futuras chegam automaticamente pelo GitHub sem precisar reinstalar o aplicativo (sincronização delta por SHA-256 + modo offline completo).
- **iPhone / iPad ou PWA no navegador:** toque em **📲 Instalar** no topo da página para abrir a **Central do App**. No Safari (iOS), escolha **Compartilhar → Adicionar à Tela de Início**; no Chrome/Edge (Android/PC), use **Instalar Agora**.
- Para jogar em grupo, abram a mesma versão. Em **Online (Salas)**, criem uma sala ou entrem pelo código.
- Confira se aparece **v5.28.0** no menu. Se ainda aparecer uma versão anterior, reabra o link e atualize a página. Evite apagar os dados do site, que podem incluir seu progresso.
- Para jogar a partir de um arquivo, [baixe o jogo](https://github.com/ChristianChas323/eldoria-velhos-tempos/archive/refs/heads/main.zip), extraia o ZIP e abra **index.html**. Mantenha as pastas **assets** e **media** junto ao arquivo. Os dados locais ficam separados dos da página instalada. Faça o backup da conta antes de mudar de endereço.

## Classes e atributos · 5.28.0

A classe é definida pelo personagem. Na seleção, veja os valores com o equipamento inicial. Em **Armaria → Atributos → Classe**, compare os perfis de nível 1. A linha pontilhada mostra a média de 5 pontos por eixo. Toque no nome de outra classe para sobrepor a ficha dela e toque novamente para voltar à média. **PA** mostra o investimento pessoal e **Totais** inclui os equipamentos, talentos, limites e conversões.

| Classe | Personagens | Vida | Mana | Armadura inicial | Afinidades |
|---|---|---:|---:|---:|---|
| Assassino | Kirk, Irk e Dravok | 180 | 125 | 6% | Força, Precisão e Agilidade |
| Híbrido | Nayel, Baltazar e Alien Von Tek | 210 | 137 | 8% | Vigor, Força e Magia |
| Tanque | Rendall, Kingdra e Tyler | 255 | 137 | 12% | Vigor, Força e Defesa |
| Mago | Noctoris e Thalion | 165 | 185 | 6% | Espírito, Magia e Foco |
| Suporte | Emília | 177 | 189 | 6,75% | Cura, Proteção e Foco |

- Todos têm 40 pontos de base em oito atributos, com 1 PA livre no nível 1. Os três atributos marcados com ★ rendem 25% a mais por PA antes dos limites. A queda de rendimento começa após 12, 24 e 48 PA aplicados no mesmo eixo. É possível investir em qualquer atributo e redistribuir os PA gratuitamente.
- As armas iniciais de combate têm o mesmo bônus total de ataque. Emília conserva a mala e os acessórios de suporte. Kingdra mantém a ficha de Tanque durante o mimetismo. O ADM continua separado.
- Defesa concede 0,4 ponto percentual de armadura por PA no primeiro intervalo, ou 0,5 para Tanques. O bônus de armadura das peças passa a valer um quarto do valor anterior. O teto permanece em 55% e cada ponto percentual excedente rende 3 PV máximos.
- As partidas salvas mantêm os itens, os níveis e os PA distribuídos. Os valores efetivos são recalculados. Os novos kits são entregues nas partidas novas.

## Chefes Anti-Burst/Anti-Tanque, Condenado Adaptativo, Tirano Glacial, Minimapa de Fauno, Anomalias e Noctoris · 5.27.0

**2 de janeiro de 2027** · Grande evolução no desafio de chefes, Anomalias, Labirinto de Fauno e recompensas do Noctoris (preservando integralmente Baltazar/Obsidiana da `5.25.0` e o Radar/PA/Progressão 1–100 da `5.26.0`):

- **Chefes contra tanques (~2000 PV) e magos de explosão:** todo golpe de chefe agora escala dano pelo nível do herói e do chefe na curva 1–100 e aplica `armorPiercePct` + `% PV máximo` progressivo via `Fights.bossDamagePayload`. No lado defensivo, todos os chefes ganham **soft/hard cap por golpe** e **Barreira Adaptativa** contra rajadas multi-hit em `damageEnemy`, impedindo que sejam apagados em segundos.
- **Tirano Glacial (`25F`) e limiares invulneráveis de 20% PV em todos os 8 chefes:** o Tirano Glacial está mais rápido (`speed: 68`, `windup: 0.36`, `cd: 1.18`), ganhou **Chuva Gélida** (lentidão intensa em área que desacelera até heróis com `coldResist` via `frostSlowTimer`) e **Chuva de Granizo** invulnerável a cada 20% de PV (80%, 60%, 40%, 20%), crescendo em frequência e quantidade a cada fase. Os demais 7 chefes (`Irk`, `Malakor`, `Capitão Corrupto`, `Barão Sanguinário`, `Rendall`, `Leviatã das Portas` e `Corsário Distorcido`) também ganham contra-ataques invulneráveis exclusivos a cada 20% de PV.
- **O Condenado (`condemnedBoss`) evoluído e adaptativo por setor:** atributos reforçados, novas habilidades (`CRUZ!`, `ASAS!`) e kit exclusivo que se adapta ao setor onde aparece (**S1 Sombras**, **S2 Carmesim**, **S3 Abismo**, **S4+ Fenda**), incluindo **Sentença** invulnerável a cada 20% de PV e aparição amaldiçoada nos andares 33 e 38. A rota secreta pacífica de 20s foi preservada.
- **Labirinto de Fauno — minimapa sob demanda:** o minimapa agora fica oculto por padrão e aparece apenas enquanto a pista `[F]` (ou o **Faro** do rato) estiver ativa. A pista foi encurtada de **6s para 4s**, mantendo a recarga de 2 minutos.
- **Anomalias escalando como chefes:** `AnomalyBoss` agora escala **PV** (`sec + 0.5×` + bônus por abates), **nível** (curva 1–100), **dano**, **velocidade**, **anti-tanque**, **cadência** e **quantidade de fendas verticais** por setor, além de ativar **Fase Glitch** imune aos 50% de PV (e 25% no Setor 3+).
- **Drops de Anomalia do Noctoris refeitos (zero mana desperdiçada):** `boss_noctoris`, `core_noctoris` e todas as **8 relíquias da Anomalia** para Noctoris tiveram `maxMana`/`manaRegen` removidos em favor de ataque, crítico, poder elemental, velocidade, esquiva, recarga e execução. Os 2 primeiros drops garantidos agora são artefatos únicos ativos de **`0 MP`**: **Astrolábio do Eclipse Rúnico** (`[Q]` *Eclipse Rúnico*) e **Selo Lunar da Ruptura** (`[Q/5/6]` *Lanças da Lua Negra*).

## Atributos e progressão · 5.26.0

Abra o inventário com **B** e entre em **Atributos**. O radar **Investimento** compara os pontos aplicados com o rendimento. Em **Totais**, confira o valor bruto e o resultado depois dos limites. O traço lilás liga os eixos quando o excedente de um aumenta outro. Por exemplo, cada 1% de armadura além de 55% vale 3 PV máximos antes dos modificadores de vida.

- Cada personagem começa com 1 ponto de atributo (PA) e ganha mais 1 por nível. Os pontos de habilidade (PH) continuam separados. Emília tem eixos próprios de cura, alcance, proteção e foco clínico.
- Escolha o passo de 1 ou 5 PA. Use **+** e **−** para testar, **Zerar** para redistribuir e **Confirmar** para salvar gratuitamente. **Desfazer** descarta a prévia. Aumentar o máximo de vida não cura o personagem.
- Os primeiros 12 PA por eixo rendem 100%. Do 13º ao 24º rendem 50%, do 25º ao 48º rendem 25% e os seguintes rendem 12,5%. A ficha separa os efeitos de nível, equipamentos, talentos e PA e mostra o que muda antes da confirmação.
- Cada setor libera 25 níveis cumulativos. Os tetos nos andares 1–10, 11–20, 21–30 e 31–40 são 25, 50, 75 e 100. Ao atingir o teto, a experiência volta a contar ao liberar o próximo setor. Campanhas anteriores conservam nível e progresso proporcional de XP e recebem os PA correspondentes.
- As criaturas têm nível por andar e ganham vida e dano extras com o avanço. Elites e chefes atingem os níveis altos da faixa mais cedo. A vida dos chefes mantém a curva própria de cada encontro. Em grupo, o anfitrião valida a distribuição de cada jogador.

## Baltazar Grayskin · 5.25.0

Na seleção de personagens, escolha **Clássico** ou **Obsidiana** pelos retratos ou pela tecla **G**. No modo online, escolha o visual na sala. O jogo guarda a preferência no dispositivo e mantém a skin da partida ao carregar o progresso.

- **Clássico** preserva o machado, o escudo e as asas vermelhas do dragão. **Obsidiana** traz uma katana, capa longa e um dragão de asas negras com escamas em brasa.
- Cada visual tem oito quadros de caminhada, novos gestos de combate e retratos expressivos. As asas continuam disponíveis em **H**.
- Quando um dos três golpes básicos, o mergulho ou as garras do dragão derrubam uma criatura, o espírito de fogo marca a derrota. Você pode continuar agindo durante a finalização. O efeito é visual e mantém o dano, a cadência e os espólios originais.
- Deixe Baltazar parado em segurança. Aos **5 s** ele faz um ritual e conversa com os ancestrais. Aos **14 s** ele segura a garganta, resiste à transformação em dhampiro e volta ao normal. As cenas se alternam e cedem aos comandos do jogador.

## Vida dos Chefes Multiplicada por Setor · 5.24.0

**1 de janeiro de 2027** · Todos os chefes de andar 5 e andar 10 receberam multiplicador progressivo de vida por setor via `Fights.bossHpMult(floor)` (aplicado de forma idempotente em `Fights.attach`, escalando também todas as barras extras, Rendall X e as fases/checkpoints do Abismo nos andares 35 e 40, sem alterar escoltas, clones nem inimigos comuns):

- **Andares 5 (`+0,5×` por setor):** Setor 1 (Irk, 5F) **`×1.5`**, Setor 2 (Capitão Corrupto, 15F) **`×2.5`**, Setor 3 (Tirano Glacial, 25F) **`×3.5`**, Setor 4 (Leviatã das Portas, 35F) **`×4.5`**.
- **Andares 10 (`+1,0×` por setor):** Setor 1 (Malakor, 10F) **`×2.0`**, Setor 2 (Barão Sanguinário, 20F) **`×3.0`**, Setor 3 (Rendall, 30F) **`×4.0`**, Setor 4 (Corsário Distorcido, 40F) **`×5.0`**.
- **Codex atualizado:** a aba **Chefes & Rendall** agora exibe os multiplicadores de vida de todos os 8 chefes, incluindo Leviatã das Portas e Corsário Distorcido.

## Chaves, Cartões & Terminais Blindados · 5.23.0

**1 de janeiro de 2027** · Auditoria completa e blindagem das chaves, cartões magnéticos, alavancas, braseiros, terminais e cartas em todas as **7 salas 2D** e nos **20 andares com porta de sala**:

- **Zero chaves/cartões sumidos ou fora do mapa:** `DungeonRoomScene` reconcilia automaticamente os objetivos canônicos (`_reconcileObjectives` / `_ensureValidObjectives`) ao entrar, restaurar save, aplicar estado online ou atualizar o frame; corrige saves legados sem `mapScale` (sem escala dupla), chaves ausentes/`NaN`/fora da área caminhável e normaliza caches antigos por alias (`12_s2_market → 12_s2_metro`). Coletar chave/cartão, hackear o terminal ou usar o selo `sp1` do ADM atualiza `floorRoomCache` imediatamente.
- **Sprites garantidos & visibilidade total:** `_hydrateAsset` agora hidrata todos os mapas/atlases v11 e v12 (`sandbox_objects_v12`, `map_s1_*`, `map_s2_*`, `map_s3_*`, entre outros) carregados em segundo plano. Caso o atlas ainda não esteja pronto, chaves, cartões, alavancas, braseiros e o portão trancado têm ícones procedurais próprios. Feixes luminosos, etiquetas acima de inimigos/escuridão, pontos de luz nas salas escuras do Setor 3, ícone do terminal no minimapa e seta-radar na borda da tela impedem perder objetivos de vista.
- **Coleta & hack mais fluidos + anti-softlock:** raio de coleta automática ampliado (`34 → 44px`), interação `[E]` mais generosa (`64px` objetivos, `66px` terminal, `76px` portão), início automático do hack ao encostar no terminal com todos os cartões, aviso claro ao coletar o último cartão e tolerância `y <= 236` também nos avisos visual/mobile das portas de sala.
- **Salas, Cartas & Co-op Online:** `ROOM` agora suporta atalhos de Cartas de Bruxa (`1/2/3`, atingindo `roomScene.enemies`), troca de herói offline (`TAB`) e recuperação automática após derrota simultânea (`floorRestartTimer`). Convidados online com modal aberta continuam recebendo transições e sincronização de chaves/cartões/terminal.

## Correções em Mapas, Salas & Minigames · 5.22.0

**1 de janeiro de 2027** · Auditoria completa dos mapas, salas 2D, Taverna, Labirinto de Fauno, arenas de chefes e *Eldoria Impostor* com correções de colisão, navegação e transições:

- **Eldoria Impostor:** corrigida a colisão de união dos retângulos caminháveis (`pointWalkable`) que bloqueava os 11 corredores — agora todas as **8/8 salas e 8/8 tarefas** são acessíveis. Bots passam a navegar via rota BFS por corredores em vez de travar em paredes, portas trancadas por Rendall expulsam jogadores presos no batente com saída garantida, e reuniões limpam âncoras (Thalion) e janelas de tarefa/câmera no convidado.
- **Taverna:** limites externos impedem sair da tela pela borda inferior, a passagem da bigorna de Bram foi ampliada, o aliado IA contorna paredes e mesas sem atravessá-las, clicar no quadro de contratos abre a Prefeitura e a tecla `interact` funciona como `confirm`.
- **Salas 2D (`rooms_v11.js`), Aliados & Habilidades:** o aliado IA não deriva mais para `y = 250` nem tenta atravessar paredes atrás de inimigos em outra câmara (com coleira de retorno), mascote pinguim e habilidades (*Chuva de Repolhos*, *Chamas do Abismo* com mira 2D, pilares de chefe e dragão aquático) deixam de prender o eixo Y em `FLOOR_MIN_Y / FLOOR_MAX_Y`, `clampEntityPos` faz resgate radial quando não há `prevX/prevY`, `leaveToCorridor` zera `z/vz/vx/vy` e `toggleHide` mantém o aliado dentro da área caminhável.
- **Labirinto de Fauno & Teleporte ADM:** `Maze.clampEntityPos` ajusta para a célula aberta mais próxima em vez de jogar o personagem de volta ao início, e o teleporte ADM para o Labirinto limpa eventos de Desmoronamento e estado do Setor 4.
- **Arenas de Chefes, Desmoronamento & Portas:** nos andares de chefe (`5, 10, 15, 20, 25, 30, 35, 40`), todos os objetos destrutíveis e abrigos agora ficam dentro da arena visível (`[380..860]`). No andar `26`, `worldLen` é estendido para cobrir a escada da vitória. Portas de sala (`roomDoor`) e do Setor 4 (`s4Doors`) agora aceitam `[E]` até `y <= 236`.

## Barreiras Progressivas & Compensação de Atributos Excedentes · 5.21.0

**1 de janeiro de 2027** · Investir demais no mesmo atributo não estraga mais a build nem desperdiça equipamentos/talentos (mantém intactas todas as novidades de Kingdra da `v5.20.0`):

- **Barreiras Progressivas (`2× → 4× → 8× → 16×`):** ao passar do limite inicial, atributos como *Contra pesados* (`25% → 60%`), *Execução* (`25% → 60%`), *Combo* (`20% → 55%`), *Poder elemental* (`60% → 115%` e multiplicador combinado `1,85× → 2,35×`), *Fogo* (`40% → 80%`), *Costas* (`3,4× → 4,8×`), *Carga da suprema* (`1,5× → 2,0×`), *Chance de item* (`45% → 100%`), *Experiência* (`15% → 45%`) e *Ouro* (`+5 → +15` inteiro) continuam crescendo, exigindo cada vez mais pontos brutos a cada degrau.
- **Compensação de Excedente (como Armadura → Vida):** atributos com teto fixo de equilíbrio convertem todo excedente em bônus complementares — *Armadura* (`55% → +3 PV/1%`), *Crítico* (`40% → +1,5% Dano Crítico/1%` com barreiras até `+60%` + `+1 ATQ/2%` marcial), *Esquiva* (`25% → +2,2 Vel. e +0,8% Combo`), *Resist. elemental* (`40% → +2,5 PV e +0,6% Poder Elem.`), *Janela de aparo* (`180 ms → +2,5 PV e +0,8 ATQ por 10 ms`), *Recarga elemental* (`35% → +0,15 MP/s e +0,75% Poder Elem.`), *Economia de mana* (`30% → +3 MP e +0,12 MP/s`) e *Furtividade* (`3 s → +8 Vel., +15% Costas e +2,5 ATQ por +1 s`).
- **Armaria, Talentos & Codex atualizados:** o cabeçalho da Armaria exibe **Dano Crítico** e selos ativos das compensações/barreiras, os avisos explicam o custo da barreira ou o bônus gerado no excedente, a comparação mostra ganhos de Dano Crítico ao passar de 40%, a árvore de talentos alerta todos os atributos afetados e o Codex (`Atributos`) documenta todas as faixas.

## Kingdra, o Soberano Slime · 5.20.0

- Kingdra ganhou 80 quadros de animação e quatro expressões para os retratos. O capuz de gel acompanha os oito passos da caminhada, com poses próprias para o salto e a aterrissagem.
- Cada ataque do combo tem preparação, impacto e recuperação. Kingdra começa com um direto, cruza o braço, encaixa um gancho ascendente e fecha com os dois punhos no chão. Os respingos deixam as mãos visíveis. O dano, o alcance, a lentidão, os tempos e as habilidades continuam iguais.
- **Após 5 segundos parado em segurança**, Kingdra examina a mão, começa a escorrer e vira uma poça de olhos vermelhos. Quando recupera a forma, seca o rosto na manga.
- **Aos 12 segundos**, ele se divide em dois Kingdras com metade da altura. Os dois se acusam, batem de frente, puxam os capuzes um do outro e se fundem de novo. As cenas se alternam enquanto ele descansa.
- Movimento, ataque, dano ou perigo próximo interrompem o repouso. A divisão é visual e mantém um único personagem, com a mesma área de colisão. Doppler e Mimetismo continuam mostrando a criatura ou o aliado copiado.
- A seleção de personagens traz uma prévia do combo e das duas cenas. As animações também aparecem na taverna e em partidas cooperativas.

## App Instalável para Celular, Novo Ícone & Atualizações Automáticas via GitHub · 5.19.0

**1 de janeiro de 2027** · Novo aplicativo mobile completo (Android APK assinado + PWA iOS/Android/PC) com atualizações automáticas diretamente do GitHub:

- **Novo ícone exclusivo:** brasão dracônico dourado com monograma **E**, espada rúnica e portal esmeralda-ciano sobre pedra obsidiana, gerado em alta nitidez (`icon-512.png`, `icon-192.png`, `apple-touch-icon.png` 180×180 e `icon-maskable-512.png` com margem segura para círculo/squircle Android) + tela de abertura nativa.
- **App Android Oficial (.APK vinculado ao GitHub):** código nativo versionado em `android_app/` e construtor `scripts/build_android_app.py`, assinado com a mesma chave oficial para atualizar instalações antigas sem perder o progresso. Inclui **atualização delta automática via GitHub** (`app_update.json` + SHA-256 + fallback automático por `manifest.webmanifest`), splash nativa, modo imersivo com recorte de tela (*notch*), compartilhamento nativo, deep links (`eldoria://`) e funcionamento 100% offline.
- **PWA Otimizado & Central do App:** `manifest.webmanifest` com `display_override` e atalhos rápidos (*Online* e *Minigames*), `sw.js` com `app_update.json` sempre ao vivo e reparo de cache (`CLEAR_CACHES`), atualização automática segura ao abrir no menu (com banner em partida), **Screen Wake Lock** no celular e nova **Central do App** dentro do jogo substituindo o diálogo antigo de instalação.
- **Controles & Ergonomia Mobile:** ajuste de **opacidade dos controles** (*Alta*, *Média*, *Suave*), opção de **travar modo horizontal**, aviso sutil para girar a tela no modo retrato durante a partida, barra `#fs-bar` contextual (oculta botões de combate no menu) e deck tátil com acabamento obsidiana-dourado.
- **Automação de Releases no GitHub:** workflow `.github/workflows/android-release.yml` para gerar e anexar o `.apk` automaticamente em tags `v*` ou disparo manual.

## Novo Visual Principal, HUD Polida & Modo Online Redesenhado · 5.18.0

**1 de janeiro de 2027** · Reforma visual completa da interface principal, da HUD em combate/online, das salas multijogador e das transições entre painéis:

- **3 novos atlas exclusivos (`ui_chrome.webp`, `online_banners.webp`, `title_plates.webp`):** molduras góticas de canto, brasão dracônico alado, molduras vazadas bronze/esmeralda para retratos, ícones RPG dedicados (*Jogar*, *Online*, *Minigames*, *Recordes*, *Armaria*, *Árvore*, *Mapa*, *Config.*), placas esculpidas para os 4 botões do menu principal (normal + brilho de destaque) e banners ilustrados com os personagens de Eldoria (*Guerreiro Draconiano*, *Ladino Alado*, *Arqueiro Espiritual* e *Emília*).
- **Menu Principal e Cabeçalho mais limpos:** botões exclusivos de combate (*Equip.*, *Árvore*, *Mapa*, *Pausa*) ficam ocultos no menu inicial e surgem dentro da partida; retratos animados do líder e do parceiro emolduram o portal principal; barra superior refinada e rodapé atualizado (`4 Setores • 40F`).
- **Modo Online Redesenhado:** cabeçalho ilustrado no Salão da Guilda com indicador ao vivo, cartões de seleção com **retratos reais emoldurados** de todos os heróis, abas em trilho estilizado, quadros temáticos (*Mesa de Guerra* no lobby e *Quadro da Taverna* em salas/criar/código) e retratos dos participantes no lobby (e também no hub **Minigames**).
- **HUD em Combate e Transições Fluidas:** painéis em gradiente obsidiana-dourado, retratos miniaturizados emoldurados nos aliados, selo Online pulsante, base dourada na barra inferior de ações, transição radial suave ao trocar de tela (`#stage-transition`) e animações de entrada nos modais e abas (sem piscar ao atualizar).

## Tela de Carregamento Animada & Fim do Carregamento Infinito · 5.17.0

**1 de janeiro de 2027** · Nova abertura totalmente ilustrada e animada desde o primeiro instante, além da correção definitiva para travamentos no carregamento em celulares e PC:

- **Arte e frames exclusivos:** `media/loading_scenes.webp` (4 cenários de Eldoria em transição suave com movimento), `media/loading_frames.webp` (molduras douradas de canto, anéis arcanos girando em sentidos opostos, 4 quadros de portal mágico e 4 quadros de braseiros acesos) e `media/loading_hero_walk.webp` (aventureiro correndo com lanterna e pequeno dragão espiritual voando sobre a barra de progresso).
- **Animações ao vivo desde 0 ms:** fagulhas e partículas em canvas dedicado (`#loading-fx-canvas`), trilha luminosa do herói, porcentagem em tempo real, dicas rotativas de Eldoria e transição suave ao abrir o menu.
- **Fim do carregamento infinito:** o carregador não trava mais em `Promise.all` de todos os 154 recursos. Agora há **fila com concorrência limitada**, **prioridade por camadas** (recursos essenciais primeiro e expansões pesadas em segundo plano), **tempo limite com 1 nova tentativa por imagem**, **limite máximo de espera** com botão **⚡ Entrar Agora** após 5s, **timeout no Service Worker (`AbortController`) + Cache-First para mídia**, registro adiado do SW para não disputar banda no início e botão **🔄 Recarregar (Limpar Cache)** caso a conexão caia.

## Espólios do Abismo · 5.16.0

- **Andar 35** — O Kraken gigante abre a **Garganta do Abismo** para arrastar o grupo ao centro. Ative a Âncora viva para deter a sucção. A **Chuva de Tinta** deixa três poças em sequência. Desvie e ataque o tentáculo enquanto ele estiver no convés.
- **Andar 40** — Os dois Corsários fecham os **Grilhões do Cais** pelas laterais e disparam três cargas de **Morteiro**. Na **Tesoura do Tempo**, saia da faixa marcada ou tire 7,5% da vida máxima de um dos dois durante a preparação. O sobrevivente mantém as correntes e o morteiro.
- Os cinco golpes têm 20 novos quadros de animação e sinais de perigo sincronizados com a área atingida.

### Relíquias de chefe

Cada jogador recebe uma relíquia pessoal ao vencer o encontro completo. Cada chefe da campanha tem um orbe, uma armadura e um acessório próprios. O sorteio prioriza peças que o jogador ainda não possui. As estrelas abaixo indicam a qualidade inicial, antes da forja.

| Setor | Andar | Chefe | Estrelas | Passiva da coleção |
| --- | --- | --- | --- | --- |
| 1 | 5 | Irk | 2 | **Emboscada** aumenta o dano contra alvos com pelo menos 80% de vida. |
| 1 | 10 | Malakor | 3 | **Incêndio** ateia fogo ao alvo. |
| 2 | 15 | Capitão Corrupto | 3 | **Formação** reduz o dano de um golpe recebido. |
| 2 | 20 | Barão Sanguinário | 4 | **Dízimo** carrega a suprema ao sofrer dano. |
| 3 | 25 | Tirano Glacial | 4 | **Degelo** prolonga a invulnerabilidade após um golpe. |
| 3 | 30 | Rendall X | 5 | **Ruptura** aumenta o dano contra elites e chefes. |
| 4 | 35 | Kraken | 5 | **Pressão abissal** expõe o alvo para o grupo causar 20% mais dano. |
| 4 | 40 | Corsário Distorcido | 6 | **Roubo de tempo** recupera mana e reduz recargas. |

- Uma peça ativa a passiva. Equipar outras do mesmo chefe soma os atributos e mantém uma única cópia do efeito. O inventário mostra a origem, os valores e os intervalos de ativação.
- Além das 24 peças da campanha, há duas para cada encontro especial com o Dragão da Água e O Condenado. O catálogo também reserva duas para o Conde Dampiro e duas para Ignis-Cryo, que continuam fora da rota normal.
- O grupo ainda recebe um tomo elemental e um orbe de sabedoria. Cada jogador tem 35% de chance de ganhar um item adicional quando houver uma peça histórica ou de personagem compatível.
- O espólio dos Corsários aparece na tela de vitória. O andar 40 encerra a campanha atual e os equipamentos da partida ficam fora da próxima expedição.

## Olho do Remoinho e Cerco do Corsário · 5.15.0

- **Andar 35.** Ao perder a primeira barra, o Kraken, conhecido como Leviatã das Portas, arrasta o grupo para o Olho do Remoinho. O corpo gigante permanece atrás da plataforma. A arena fica fechada até a vitória ou a derrota.
- **Como feri-lo.** Saia da área do esmagamento, troque de faixa durante a varredura e salte a onda da âncora. Ataque o tentáculo marcado enquanto a barra dourada estiver visível. Quando ele se recolhe, a vida do chefe fica protegida até a próxima abertura.
- **Andar 40.** Depois da terceira barra do Corsário Distorcido, dois Corsários cercam o grupo. O da esquerda dispara o canhão e o da direita puxa com o gancho. Eles também combinam fogo cruzado e golpes de espada. Durante o preparo, tire 7,5% da vida máxima de quem inicia o ataque para interrompê-lo.
- **Último sobrevivente.** O Corsário restante age mais depressa e passa a usar as duas armas. O grupo recebe a recompensa do chefe uma única vez, depois de vencer os dois.
- **Retomada.** Um salvamento feito na arena conserva a vida dos chefes e quem já caiu. O próximo ataque começa com um novo aviso. No cooperativo, o anfitrião calcula os acertos e sincroniza os alvos com o grupo.

## Tesouros da Dungeon · 5.14.0

**1º de janeiro de 2027** · São **64 equipamentos e 4 elixires novos**. Em cada setor, Bram recebe quatro peças e Morgana recebe outras quatro. Há oito equipamentos locais para saquear e uma nova receita em **Taverna → Alquimia**. No Mercado 24h da Cidade Subterrânea, a Máscara do Baile e o Estilete da Banca também podem ser comprados uma vez por campanha.

| Andares | Setor | Raridade do equipamento comum de saque | Exemplo de saque | Alquimia |
| --- | --- | --- | --- | --- |
| 1–10 | Masmorra das Sombras | Comum a incomum | Presa da Cripta | Tônico da Vigília |
| 11–20 | Cidade Subterrânea | Incomum a raro | Malho das Engrenagens | Brinde da Banca |
| 21–30 | Fenda de Gelo e Fogo | Raro a épico | Orbe da Erupção | Gota do Degelo |
| 31–40 | Vale da Estranheza | Épico a lendário | Arpão do Leviatã | Néctar Abissal |

O grau acompanha o setor nos baús, furtos, lojas e recompensas. Elites entregam a raridade superior da faixa quando soltam um equipamento comum. As peças do saque normal já vêm reforçadas em +1 no setor 3 e +2 no setor 4. As peças de chefe e amaldiçoadas mantêm suas propriedades especiais. A forja continua até +5. As cópias de campanhas salvas conservam seus atributos.

### Venda automática por personagem

1. Abra a **Armaria** com **B** ou pelo ícone da mochila. Toque em um item seu e confira o valor de referência.
2. Selecione **Vender próximos saques**. A cópia atual fica com você. A regra vale para novas cópias do mesmo item em qualquer nível, incluindo as melhores. O preço usa o nível da cópia recebida. A venda ocorre antes da equipagem automática e do envio de duplicatas ao lixo.
3. Para incluir aquisições pagas e itens enviados por outros personagens, ative **Incluir compras e repasses**. Uma compra continua custando o preço cheio e a revenda devolve apenas o preço de venda.
4. Em **Venda automática**, escolha **Desativar** para retirar uma regra, mesmo se a última cópia já saiu do inventário.

Cada herói guarda suas regras na campanha e recebe o ouro na própria carteira. Itens vinculados, reservas manuais, itens iniciais exclusivos, pontos de habilidade, tomos e o Elixir da Vida ficam protegidos. Desequipar ou recuperar um item do lixo preserva a peça.

As quatro coleções têm brilhos animados próprios. A venda exibe uma bolsa recebendo moedas e o valor do crédito. Cada um dos cinco efeitos tem 12 quadros.

## Tríades · 5.13.0

**1º de janeiro de 2027** · Chegaram **72 equipamentos inéditos**, cada um com sua ilustração. São 24 armaduras de torso, 12 adagas, 12 armas pesadas e 24 orbes. As armaduras mostram um escudo ao receber dano, as armas deixam um arco de luz no acerto básico e os orbes giram com um rastro luminoso. Os heróis mantêm seus trajes e golpes.

### Como montar uma tríade

1. Abra a **Armaria** e selecione **Tríades** na categoria da mochila. Também há filtros específicos para **Armaduras** e **Orbes**. Toque na peça para ver o que está equipado, o que está guardado e onde procurar o restante.
2. Equipe duas peças diferentes da mesma tríade para ativar o primeiro bônus. A terceira soma um segundo bônus. As três posições também contam para o conjunto de Constelações correspondente. Duas armas da mesma família continuam ocupando uma única posição na contagem do conjunto.
3. Cada setor oferece seis peças novas na taverna. As outras 48 peças da expansão entram no saque de criaturas e baús. Ao sortear uma peça de tríade, o jogo dá preferência às que faltam para o herói que vai recebê-la.
4. Com duas peças diferentes em uso ou na mochila do mesmo herói, procure a terceira na taverna a partir do setor indicado, enquanto houver estoque. **Bram** vende armas e armaduras. **Morgana** vende orbes. A compra usa ouro comum e o estoque da partida. A forja permite reforçar todas as peças até +5.

| Setor de compra | Tríades |
| --- | --- |
| 1 | Salamandra, Taiga, Beija-flor, Náutilo, Gralha e Lótus |
| 2 | Cidadela, Trovoada, Trevo, Presa, Espiral e Cometa |
| 3 | Fênix, Geleira, Dragão de Jade, Recife, Morcego e Serafim |
| 4 | Fundição, Falcão, Leão de Ouro, Alcateia, Vigia e Órbita |

**Exemplo para Kirk** · Combine o Gibão da Gralha com o Bico da Meia-noite para receber +4 de velocidade. O Orbe da Revoada completa a tríade e acrescenta +12% de dano pelas costas e +2 pontos percentuais de crítico, além dos atributos de cada peça e dos bônus de Eclipse.

## Constelações · 5.12.0

**31 de dezembro de 2026** · 12 conjuntos, 96 peças-base ilustradas e **288 variações equipáveis**. Cada peça tem versões Sol, Lua e Estrela com atributos diferentes. Os três caminhos podem ser usados juntos.

- Encontre 180 variações no saque, 96 à venda com Bram e Morgana (24 por setor) e 12 exclusivas dos chefes. A cada cinco andares, o chefe deixa uma peça de conjunto adicional por jogador, com preferência pelas que ele ainda não tem.
- Na **Armaria**, escolha um foco, uma subprioridade opcional e, se quiser, **Preferir conjunto**. Veja os bônus previstos antes de aplicar. A mochila também permite selecionar um conjunto, filtrar por raridade e ordenar por estrelas ou por um dos 24 atributos. O modo manual continua disponível.
- A cor indica a raridade da peça, de comum a chefe. As estrelas mostram o grau inicial de 1 a 4 e o progresso da forja. Um reforço +2 e outro +5 acrescentam uma estrela cada, até 6. O reforço mantém a regra de 10% por nível sobre os atributos positivos de base.
- Ative bônus cumulativos com **2, 4 e 6 posições diferentes** da mesma família. Duas versões do mesmo anel contam como uma posição. As oito posições são capacete, armadura, vestes, botas, arma, acessório, orbe e artefato.
- Os 36 artefatos concedem 12 poderes com três variantes. **Sol** dispara um ataque extra, **Lua** concede mais 0,6 s de proteção e **Estrela** devolve 7 de mana ao grupo próximo. Emília converte ataques em apoio e Sol em carga de suprema. Use **Q ou 4**, **5** e **6** ou os botões de toque. A ficha da peça e a loja mostram o efeito, o custo de base e a recarga.

| Conjunto | Especialidade | Poder do artefato |
| --- | --- | --- |
| Brasa | Fogo e execução | Asa de Cinzas |
| Geada | Resistência e controle | Inverno Suspenso |
| Vendaval | Mobilidade e esquiva | Rajada Ascendente |
| Maré | Mana e recarga elemental | Maré Cheia |
| Eclipse | Emboscada e crítico | Véu do Corvo |
| Aurora | Proteção e suporte | Rosa Guardiã |
| Muralha | Armadura e aparo | Último Reduto |
| Tempestade | Combo e magia | Arco Voltaico |
| Fortuna | Ouro, saque e experiência | Trunfo do Viajante |
| Caçada | Pesados, chefes e execução | Uivo Rubro |
| Abismo | Poder elemental e orbes | Fenda Voraz |
| Firmamento | Suprema e crítico | Chuva de Astros |

### Combinações para começar

- **Emboscada de Kirk** · 4 Eclipse e 4 Caçada combinam dano pelas costas, crítico e execução. Use Véu do Corvo para reposicionar Kirk e Uivo Rubro quando o inimigo estiver com até 40% de vida.
- **Proteção de Emília** · 6 Aurora e 2 Maré reforçam cura, alcance, barreira e recuperação de mana. Coloque o Búzio do Abismo entre os artefatos para reduzir a recarga elemental do grupo.
- **Linha de frente de Baltazar** · 6 Muralha e 2 Geada combinam aparo com defesa elemental. Use o foco Evasão para procurar esquiva nas peças restantes.
- **Caça a tesouros** · 6 Fortuna, 2 Vendaval e 2 Firmamento dão experiência, chance de item, ouro, velocidade e carga da suprema. Use os espaços adicionais de acessórios, armas e orbes para misturar famílias.


## Kirk · Manto Negro · 5.11.0

**31 de dezembro de 2026** · Selecione Kirk e toque no retrato de **Clássico** ou **Manto Negro**. No teclado, use **G** para alternar. Na sala online, escolha o traje junto ao herói. Cada visual tem 32 poses e quatro expressões. A escolha fica salva e acompanha o personagem na partida.

- Depois de 5 segundos parado em segurança, Kirk olha ao redor. Se tiver abatido uma criatura, ele se ajoelha, vasculha os pertences e guarda **1 a 4 moedas comuns** ao concluir a busca de 4,4 segundos. Cada abate rende uma busca.
- A até 56 pixels de um baú, caixa comum ou aliado parado há 5 segundos, Kirk prioriza o alvo mais próximo e encontra um **item extra** para a própria bolsa. Cada alvo rende um item por andar. O recipiente continua disponível e o aliado conserva todos os pertences.
- Mover-se, entrar em combate ou perder o alvo interrompe a busca. A oportunidade continua disponível. No cooperativo, o anfitrião confirma cada recompensa.

## Hub Minigames & Eldoria Impostor (Offline Praga + Online Clássico) · 5.10.0

**31 de dezembro de 2026** · Novo espaço separado **🎲 Minigames** (no menu inicial e no topo, totalmente fora da campanha principal — não altera ouro, progresso ou itens da masmorra), estreando **Eldoria Impostor**:

- **Sem barra de vida, 13 habilidades exclusivas (`[Q]`):** todos os 12 heróis e o ADM possuem habilidades de investigação, fuga, proteção ou tranca adaptadas ao minigame (*Sopro Luminoso*, *Olhar das Sombras*, *Sensor Espiritual*, *Impulso das Fadas*, *Manto Espectral*, *Eco de Forma*, *Fenda de Retorno*, *Empurrão de Guarda*, *Runa de Verdade*, *Radar Orbital*, *Selo do Martelo*, *Soro Diagnóstico* e *Olho da Trindade*).
- **Mapa exclusivo da Cidadela (8 salas):** *Salão do Conselho* (mesa de emergência), *Forja Arcana*, *Sala de Vigia* (**Espelhos de Vigia 2×2 ao vivo**), *Biblioteca Sombria*, *Casa dos Lampiões*, *Cripta dos Selos*, *Boticário* e *Prisão Rúnica* (com 3 Celas visuais), 4 dutos conectados, portas trancáveis e mini-tarefas interativas.
- **Modo Offline — Praga Silenciosa:** 8 personagens em campo com 1 **Paciente Zero** secreto. A praga se contagia gradualmente (`limpo → incubando com esporos → infectado`). Complete tarefas para desbloquear as **3 Celas Rúnicas** e aprisione suspeitos (`[R]` ou Conselho `[E]`). **Consequências ao prender inocentes:** acelera a praga em `+25%`, exige `+1` tarefa extra para a próxima cela, dispara apagão de pânico (`15s`) e **3 erros causam o colapso da cidadela**.
- **Modo Online — Impostor Clássico (2–8 jogadores):** salas públicas e privadas isoladas da masmorra (`mode: "impostor"`), privacidade estrita dos papéis nos pacotes de rede, abater (`[J]`), dutos e sabotagens (`[F]`: *Apagão* ou *Forja Crítica*), reportar corpos (`[R]`), debate com chat rápido/livre, votação com apuração e **cinemáticas exclusivas**.
- **Arte, HUD e cinemáticas exclusivas:** `media/impostor_ui.webp` (molduras góticas, botões octogonais, sino, corneta, duto, cadeado, praga, pergaminho e espelho) e `media/impostor_cinematics.webp` (abertura, eliminação, **cela fria para inocente aprisionado** e **jaula rúnica dourada para impostor/infectado contido**), além de suporte completo ao **Pad mobile** com joystick analógico 360°.

## Dhampira · Rosa do Eclipse · 5.9.0

**31 de dezembro de 2026**

Nos andares 1 a 4, uma rosa vermelha anuncia a chegada da Dhampira. Ela aponta para a vítima, fecha as asas e mergulha. Os espinhos acompanham o alvo e a rosa desabrocha no impacto. O desenho ao redor dos pés indica quem está em perigo e permite continuar se movendo.

- Procure um abrigo **[F]** ou use invisibilidade. A marca desaparece se ela perder o alvo.
- A Dhampira continua invulnerável. O aviso inicial dura 3,8 segundos e a preparação do ataque dura 0,85 segundo. O golpe continua letal, com o mesmo alcance e as mesmas proteções.
- As 16 poses e os oito quadros do efeito também aparecem em grupo. O Dampiro mantém o ataque de garras e o combate de antes.

## Nayel, o Arqueiro Espiritual · 5.8.0

**31 de dezembro de 2026**

Na seleção da dupla, escolha **Nayel** e toque no retrato **Jovem** ou **Adulto**. No teclado, **G** alterna os visuais. A escolha vale também para o parceiro. Em **Online**, cada jogador escolhe o visual do próprio Nayel. A campanha salva a aparência e as descobertas. Partidas antigas começam com o visual jovem.

- **Caminhada e arco.** Cada idade tem 32 poses, incluindo oito passos e oito gestos de arco. A Estrelinha continua afastando inimigos e o Cofrinho mantém a coleta e os 50% de ouro extra.
- **Horta.** Após cinco segundos parado em segurança, Nayel planta, rega e colhe repolhos. Mover ou atacar encerra a animação. A horta é decorativa.
- **Descobertas.** Nas duas primeiras visitas a cada tipo de cenário, Nayel olha ao redor e se encanta. Enquanto ele anda, a expressão aparece junto ao personagem. Salas, paisagens novas e o Labirinto de Fauno têm contagens próprias.
- **Pressão Gravitacional.** Ao usar a suprema, uma sequência de três cenas acompanha o gesto na parte inferior da tela por 1,55 s. A partida segue durante a conjuração. A cinemática respeita a idade escolhida e deixa livres os atalhos da HUD.

## Consumíveis Empilháveis, 3 Artefatos Ativos, HUD com Frames Dinâmicos e Gameplay PC/Mobile · 5.7.0

**31 de dezembro de 2026** · Evolução completa de equipamentos ativos, interface em combate e resposta nos controles de PC e celular:

- **Consumíveis e Cartas da Bruxa podem repetir:** `witchCard` e `consumable` agora estão liberados da regra antiduplicata — equipe até 3 cópias da mesma carta nos espaços `[1]`, `[2]` e `[3]`, e cópias excedentes permanecem na mochila (empilhadas com `×N`) em vez de ir para **Lixo & Componentes**. Equipamentos comuns (`elmo`, `armadura`, `armas`, `acessórios`, `orbes` e `artefatos`) continuam com bloqueio estrito de cópias repetidas.
- **Todos os 3 artefatos ativos funcionam simultaneamente:** cada artefato equipado com habilidade ativa possui agora sua própria recarga independente e seu próprio multiplicador cumulativo de mana (`"art"`, `"art2"`, `"art3"`), acionáveis por **`[Q]` / `[4]`**, **`[5]`** e **`[6]`**, por clique direto na HUD ou pelos botões dinâmicos no **Pad mobile**. Inclui sincronização online de 7 espaços preservando a privacidade do inventário e correção de duração de clone na habilidade *Fenda Escarlate* (`crimsonRift`).
- **Layout aprimorado na Armaria:** novo painel **Habilidades de Artefatos Ativas (`[Q/4] · [5] · [6]`)** exibindo até os 3 medalhões ativos com ícone, mana e recarga, selos de atalho **`Q/5/6`** nos artefatos e **`[1][2][3]`** nas Cartas da Bruxa.
- **HUD dinâmica com novos frames ilustrados (`media/hud_frames.webp`):** molduras metálicas de retrato (com brilho dourado na Suprema pronta e tremor/flash ao sofrer dano), corações de rubi, barra de vida com rastro suave de dano (`hudHpTrail`), vinheta pulsante de vida baixa (`<28%`), contador de **Combo** elástico com cores por nível e barra de tempo, barra de chefe reposicionada acima do dock (sem sobrepor `[L]`), selo de setor com bússola e ícones ornamentados nas cartas, elemento, 3 artefatos e `[L]`.
- **Jogabilidade mais imersiva (PC & Mobile):** buffer de habilidades de `0,14 s` durante a recuperação de ataques, retículo de chão no alvo mais próximo (destacando quando está na mesma faixa 2.5D), balões contextuais `[E]` sobre água/portas/escada/taverna, cliques funcionais na HUD em `PLAYING` e `ROOM` com cursor de mão no PC, e **Pad mobile** com grade mais espaçosa (`U, I, O, R`), faixa dinâmica exclusiva para até 3 artefatos ativos e joystick flutuante que acompanha o toque do polegar.

## Armaria 2.0, Inventário Geral (Lixo & Componentes) e Baltazar Grayskin · 5.6.0

**30 de dezembro de 2026** · Revisão profunda da **Armaria** com novos frames ilustrados (`media/armory_ui.webp`), organização avançada e controle rígido de duplicatas:

- **Sem itens repetidos equipados:** nenhum personagem pode equipar duas peças do mesmo modelo simultaneamente (mesmo em armas, acessórios, orbes, artefatos ou cartas). Uma cópia **superior** (`+2` sobre `+0`, por exemplo) substitui a anterior no mesmo espaço; cópias iguais ou inferiores vão automaticamente para **Geral · Lixo & Componentes**.
- **Inventário Geral (`Lixo & Componentes`):** itens repetidos e excedentes de saques, compras ou substituições saem automaticamente da mochila principal e vão para a aba **Geral · Lixo & Comp.** (compartilhada no modo offline; privada por jogador no cooperativo online). Lá você pode **desmontar** itens em **Componentes de Forja**, **forjar +1 direto na Armaria**, **resgatar** peças ou **vender** o lixo por ouro.
- **Prévia completa antes de mudar de build:** os filtros visuais da mochila não bloqueiam mais a troca automática de atributos. No modo **Guiado**, há botões rápidos de **Foco por atributo** e uma grade aberta **`Atual → Nova Build (±Δ)`** listando todas as peças que vão trocar antes de clicar em **Aplicar e equipar**.
- **Prévia de cada item e botão `Equipar` direto:** todos os itens exibem sempre **O que oferece** (atributos escalados, inclusive em itens `+1` a `+5`), **O que faz** (efeito, passiva ou habilidade `[Q]`) e uma mini-comparação contra o espaço atual. O botão **Equipar** (ou **Usar**/**Aprender**) aparece diretamente em cada peça compatível.
- **Seleção por slot com molduras ornamentadas e organizador por atributo:** todos os espaços equipados e vazios exibem molduras douradas/bronze (`media/armory_ui.webp`). Clique em qualquer slot para listar **exclusivamente** itens daquele tipo na mochila, e use as pílulas ou o menu **Maior atributo** para ordenar do maior para o menor valor (`Ataque`, `Vida`, `Armadura`, `Crítico`, `Velocidade`, `Mana`, `Mana/s`, `Orbe`, `Fogo`, `Costas` ou `Ouro`).
- **Baltazar Grayskin:** o draconiano de fogo (`dravok`) agora exibe o nome **BALTAZAR GRAYSKIN** na seleção de heróis, na Armaria e nos selos de exclusividade dos itens.

## Armaria • 5.5.0

Abra a **Armaria** com **B** ou **Equip.** e escolha o protagonista. Cada personagem guarda suas preferências na partida.

| Como quer jogar? | O que escolher |
| --- | --- |
| Montar um conjunto rápido | Em **Guiado**, escolha o foco e deixe a **Subprioridade** em **Nenhuma**. |
| Misturar estilos | Selecione outro foco ou um atributo e dê a ele 15%, 30% ou 45% do peso. |
| Escolher tudo à mão | Em **Manual**, clique em uma peça, compare e escolha o espaço. Os filtros só organizam a mochila. |

### Como combinar os focos

1. Experimente **Defesa** com **Ataque** a 30%. A Armaria combina as duas avaliações com pesos de 70% e 30%. Esses números orientam a escolha dos itens e não concedem bônus de combate.
2. Para manter uma peça essencial, abra o item em **Em uso** e marque **Proteger de trocas automáticas**. O losango ◆ identifica a peça protegida. O cristal partido explica bônus desperdiçados e o cadeado indica vínculo.
3. Para colocar um atributo à frente de ambos os focos, use **Opções avançadas → Prioridade absoluta**. Só em caso de empate a combinação dos focos decide.
4. Confira os ganhos e perdas e clique em **Aplicar e equipar**. Para repetir as escolhas em coletas futuras, marque **Também nos próximos saques** antes de aplicar. Reservas, vínculos, o atalho **Q** em uso e cartas já equipadas ficam preservados.

**Desfazer** restaura a última troca na mesma sessão enquanto a mochila e o conjunto não mudarem. Pontos de vida e mana perdidos ao reduzir os limites continuam gastos. Mudar entre Manual e Guiado ou alterar a proteção de uma peça encerra essa possibilidade.

### Montagem livre

**Manual** entra em vigor no ato e interrompe trocas automáticas. Cópias idênticas compartilham um contador, mantendo cada unidade disponível para equipar, enviar ou vender. As versões com melhorias diferentes aparecem separadamente. Voltar ao modo guiado permite ver sugestões antes de aplicar.

Emília mantém a rotina original da mala até você escolher **Manual** ou aplicar um conjunto personalizado. Depois, você decide o que vender. Voltar ao modo guiado preserva as peças guardadas.

No online, a Armaria mostra apenas suas peças. Cada convidado recebe a própria mochila, os equipamentos e as preferências. Os aliados continuam com os atributos de combate visíveis. Trocas de peças acendem os espaços envolvidos e a barra indica o peso dos focos. A interface respeita a redução de movimento do sistema.

## Árvore Marcial • 5.4.0

### Como gastar PH

Pressione **K** e abra **Árvore Marcial**. Selecione um talento para conferir o efeito e os pré-requisitos. Só o botão de desbloqueio gasta PH. As partidas salvas mantêm os talentos aprendidos.

- **Emília** tem 14 talentos de suporte adaptados à mala. Dose precisa aumenta a cura, Mira de campo estende o alcance e Ponto de sutura protege o aliado curado. O Pingente de Plantão substitui o segundo anel nas partidas novas e mantém os atributos iniciais.
- **Nayel** pode aproveitar Linha de tiro à distância. **Tyler** ganha com Punho fechado de perto. Nove protagonistas têm condições alternativas para o bônus de flanco. Kirk e Irk preservam Lâmina Oculta.
- **Maestria Suprema** produz uma onda a cada cinco impactos, inclusive à distância. A cada dois pontos percentuais de crítico marcial acima do limite, o herói ganha um ponto de ataque antes dos multiplicadores.
- O **ADM** mantém seus comandos próprios e não gasta PH na árvore marcial.

## Criaturas do Vale • 5.3.0

**30 de dezembro de 2026** · [Explorar o bestiário ilustrado do Setor 4](https://christianchas323.github.io/eldoria-velhos-tempos/docs/bestiario.html?v=5.3.0)

Os dez cenários de entrada, os 25 destinos possíveis e as três mudanças de cenário dos chefes ganharam duplas exclusivas. São 76 criaturas, mais quatro mímicos escondidos em baús. Cada campanha visita 23 dos 25 destinos, sem repetir portas.

- **Objetos de cenário** — Aproxime-se para ler o efeito antes de apertar **E** ou **Num 8** para o segundo jogador local. Cada móvel funciona uma vez para a equipe. A fornalha descongela o grupo e acende os barris. A alavanca muda o trilho ameaçado pelo trem.
- **Oito tipos de baú** — Abra com a tecla de interação ou ataque. Alguns restauram mana, protegem o grupo ou congelam inimigos. Outros soltam raízes, armadilhas ou um mímico.
- **Pólvora** — O rastro liga barris a até 142 unidades de distância. A faísca percorre a trilha. Cada barril tem seu próprio aviso sonoro de três segundos. A explosão atinge os dois lados num raio de 82 unidades. Também pode acender uma carga que acabou de chegar à área.
- **Combate** — Inimigos podem trazer barris, arremessá-los ou acender os que já estão no mapa. Até seis cargas ficam ativas por vez, incluindo as que estão no ar. Os marcadores vermelhos e laranja avisam de perigo. Os turquesa protegem o grupo ou prejudicam os inimigos.

## O Vale da Estranheza • 5.2.0

**30 de dezembro de 2026** · No Setor 4, a primeira sala de cada andar tem uma paisagem marítima própria. As **23 portas** dos andares comuns levam a **23 destinos distintos**, sorteados entre 25 a cada campanha. Há ainda três cenários exclusivos para as mudanças de fase do Leviatã e do Corsário. Ao todo, são **36 combinações de cenário e piso por percurso completo**. A mesma rota é mantida ao retomar a campanha ou repetir um andar.

- **Salas.** O Pomar dos Retratos, a Vila do Observador, o Teatro da Máscara e a Estação do Último Trem são alguns dos novos destinos. As formações de inimigos, os intervalos dos relógios, as correntes, os bombardeios e os cones de visão variam entre salas. As duas últimas mecânicas ficam fora do sorteio da próxima porta.
- **Corsário no andar 40.** As três portas têm aparência idêntica. Ataque ou aperte **E** perto de uma delas. O acerto expõe o Corsário por 4,5 s e amplia o dano em 50%. Uma porta falsa pode causar 8% da vida máxima em dano antes das defesas.
- **Barganhas.** Aproxime-se pela esquerda para ganhar 10% de dano em troca de 10% da vida máxima. Pela direita, ganhe 10% de vida máxima em troca de 10% do dano. Aperte **E** para escolher e de novo para confirmar. Afaste-se para cancelar. O altar se esgota após o uso. Cada herói pode firmar até três pactos por campanha. Os percentuais se somam, e o saldo aparece na mochila. Aumentar a vida máxima não recupera a vida atual.
- **Barris de pólvora.** O primeiro golpe acende o pavio. Uma área marcada, estalos e a contagem **3, 2, 1** avisam da explosão. Golpes seguintes não reiniciam o tempo. O dano atinge inimigos, aliados e quem acendeu o barril se ainda estiverem na área. As defesas e imunidades continuam valendo.

## Terrenos Marítimos e Chefes Colossais Animados · 5.1.0

**30 de dezembro de 2026** · Revisão visual e de combate do **Setor 4: Vale da Estranheza**:

- **15 texturas de chão distintas (`media/s4_floors.webp`) e 4 fundos marítimos (`media/s4_maritime_bgs.webp`):** cada andar `31–40` agora começa em um local marítimo próprio com textura e detalhes animados no chão (sem grades ou braseiros de calabouço medieval): **Convés do Galeão Negro**, **Cais dos Naufrágios**, **Praia da Maré Negra**, **Recife da Gruta Marinha**, **Fossa do Leviatã**, **Baía das Carcaças**, **Docas Submersas**, **Banco de Areia Lunar**, **Tombadilho da Tempestade** e **Popa do Limiar**, além de **5 pisos exclusivos** para as realidades distorcidas (**Mar Espectral**, **Realidade Espelhada**, **Ilha dos Relógios**, **Convés de Pólvora** e **Vale do Pesadelo**).
- **Chefes Colossais no canto direito (`216×242` / `208×238 px`, 9 quadros `3×3` cada):** ambos ficam ancorados na borda direita da arena (`x = 786`, câmera travada), aceitam golpes/projéteis em toda a altura das faixas e encadeiam animações diferentes para cada ataque:
  - **Leviatã das Portas (`35F`, `media/s4_kraken.webp`):** 2 barras, tentáculos articulados e espuma do mar, quadros distintos de repouso, recuo com o **Olho Dourado exposto**, chicote horizontal, esmagamento vertical com ondas de tsunami, jorro de tinta abissal e portais na coroa. Após vencê-lo, abre-se a porta dourada da **Taverna Âncora do Limiar** (`35F`).
  - **O Corsário Distorcido (`40F`, `media/s4_corsair.webp`):** 3 barras (muta para **Convés de Pólvora** e **Mar Espectral**), **5 ataques animados** (`Fenda do Sabre Abissal`, `Bateria Fantasma` com 3 canhões rúnicos, `Âncora do Naufrágio`, `Portas do Limiar` com **3 portas interativas / Porta Dourada da Verdade `+50%` dano** e `Tempestade das Mil Portas`).

## Setor 4: Vale da Estranheza (Fase 1) · 5.0.0

**30 de dezembro de 2026** · O **Setor 4 (Andares 31–40)** agora está desbloqueado após vencer **Rendall X** no andar 30:

- **Portas Aleatórias e 6 Realidades Distorcidas:** todo andar comum começa no **Convés Pirata**. Ao limpar cada zona, atravesse a **Porta da Estranheza `[E]`** (`2` portas no 31F, `3` portas nos andares 32–34 e 36–39) para mutar a realidade de forma determinística e sincronizada no co-op (`1,2 s` de invulnerabilidade ao atravessar, sem repetir seguida):
  - **Convés Pirata**, **Mar Espectral** (gravidade lunar e correntes), **Realidade Espelhada** (espelhos quebráveis e ecos), **Ilha dos Relógios** (ciclo Acelerado `+25%` / Câmera Lenta `-25%` projéteis), **Vale do Pesadelo** (visão em cone + **Altar de Barganha** `-15% PV → +35% ATQ`) e **Convés de Pólvora** (barris explosivos com dano em área e bombardeio).
- **6 novos inimigos (`media/s4_enemies.webp`):** **Marujo Afogado**, **Canhoneiro Espectral**, **Bardo da Névoa**, **Mímico de Porta** (perfura armadura), **Crono-Corsário** (teleporte + corte percentual) e **Espectro Espelhado** (escudo frontal, vulnerável pelas costas).
- **Chefe 35F — Leviatã das Portas (`media/s4_kraken.webp`):** 2 barras em `Fights` (muta para **Mar Espectral** na Barra 2). Quebre o **Tentáculo-Âncora** para expor o olho (`+50% dano`) e liberar o drop **Olho do Leviatã das Portas**.
- **Taverna S4 — Âncora do Limiar:** equipamento universal **Tier 4 (`do Limiar`)**, **Bússola de Maré (`emilia_4`)**, **Sextante da Fenda** e **Âncora Astral**, além de **Teleporte ADM** atualizado para os andares `1–40` e `tavern_4`.

## Pista a cada 2 minutos e novos tokens dos prisioneiros · 4.14.0

**30 de dezembro de 2026** · Atualização do **Labirinto de Fauno**:

- **Pista `[F]` a cada 2 minutos:** recarga ajustada para **120 s** (`2:00`), formatada no HUD como `M:SS` / `N s` e persistida ao salvar e recarregar a partida.
- **Novos tokens dos prisioneiros (`media/prisioneiros.webp`):** seis ilustrações originais em estilo gótico sombrio para **Mira**, **Téo**, **Lira**, **Nilo**, **Íris** e **Bento**, exibidas dentro das gaiolas (com barras finas e animação suave de respiração), na animação de libertação e em um medalhão circular dourado no HUD ao se aproximar ou resgatar cada prisioneiro.

## Saída no canto oposto, pista mais rápida e evolução do Minotauro · 4.13.0

**30 de dezembro de 2026** · Revisão do **Labirinto de Fauno** preservando integralmente **Emília** e os **12 heróis** (`4.12.1`):

- **Saída no canto mais distante e reféns opcionais:** o portal verde fica sempre no extremo oposto à entrada (`END = (H-2)·W+(W-2)`). Não é mais obrigatório resgatar os seis reféns para fugir — basta alcançar o portal e pressionar `[E]`. Resgatar os seis prisioneiros segue opcional e continua desbloqueando **Emília**.
- **Pista `[F]` mais rápida e clara:** dura **6 s** (recarga de **7 s**), desenha uma trilha luminosa de até **6 trechos** no corredor com seta direcional e ilumina **todo o menor caminho (BFS)** até a saída no minimapa, exibindo a distância restante (`SAÍDA • N trechos`).
- **Minotauro evolui a cada minuto e acumula velocidade fora de vista:**
  - **1 min:** mais velocidade base e **Investida Brutal** em linha reta (`330 px/s`).
  - **2 min:** **Onda Sísmica** expansiva (saltável, aplica lentidão por `2 s`).
  - **3 min+:** **espinhos de pedra em cruz** (até 5 ladrilhos) e recarga menor do machado.
  - **Ciclo de visão:** acumula velocidade fora da linha de visão; ao entrar no alcance, **insiste** com a velocidade acumulada por uma janela temporária e depois cai para a **velocidade padrão** até perder o herói de vista novamente, quando volta a acumular.

## Emília, a boticária de Fauno · 4.12.1

**30 de dezembro de 2026** · A semi-humana gata siamesa substitui o ataque básico por curas individuais. Para desbloqueá-la, solte os seis prisioneiros na mesma visita ao Labirinto de Fauno. O resgate vale para todos os jogadores presentes. Entre com a conta **Kim1003** ou **Hooster323** para ter acesso imediato.

Em dupla, o vínculo é automático. Com mais de um aliado, clique ou toque no retrato de quem vai protegê-la durante a partida. No solo, a líder Emília entra com um parceiro controlado pelo jogo.

| Situação | Como Emília reage |
| --- | --- |
| Até 76 px do aliado escolhido, sem parede entre os dois | Fica tranquila e invulnerável. Os inimigos deixam de mirá-la. |
| Apenas outro aliado por perto | Fica brava, arrepia o pelo e recebe metade do dano. |
| Sem aliado vivo por perto | Fica assustada e recebe o dano normal. |

### Vida inicial · 4.12.1

Emília começa o nível 1 com **177/177 PV**, **189/189 MP** e **22% de armadura**, como líder, parceira ou convidada. Ela veste o conjunto de suporte antes do cálculo da vida inicial. As peças extras de Hooster323 ficam em **Equip.** com a marca **Reserva da conta**. Você pode equipá-las manualmente. A mala continua cuidando dos itens conquistados durante o jogo, inclusive de cópias iguais às da reserva.

As novas partidas já usam esse conjunto. Ao continuar, o jogo mantém os PV e os itens salvos. Se uma Emília da Hooster323 começou com o catálogo antigo e ainda está no nível 1 do primeiro andar, abra **Equip. → Usar conjunto inicial**. Essa opção guarda as peças extras na reserva uma única vez. A troca respeita os novos limites de PV e MP e preserva o dano já sofrido.

### Frascos de cura e golpe final

Emília começa o andar com **cinco doses**. Cada criatura abatida deixa **uma dose**, mesmo quando outro aliado a derrota. Cada barra vencida de um chefe também deixa uma dose. Clones e ecos ficam de fora. **Caixas e baús deixam duas doses** além do saque normal.

Passe sobre o frasco em até **18 segundos**. Só quem controla Emília vê os frascos dela. Se houver duas Emílias, cada uma recolhe os seus. Se houver espaço para uma dose de um frasco duplo, a outra fica no chão pelo tempo restante. É possível recarregar a mala várias vezes no mesmo andar. A coleta geral de saque deixa os frascos onde estão.

Quando o **favorito** dá o golpe final, Emília também ganha o ouro do abate. Se a criatura concede moedas especiais, a mesma quantidade sorteada vale para os dois, até o limite individual de cinco por setor. Ao derrotar um chefe elegível, ela também recebe seu próprio núcleo, o **Coração de âmbar**, uma vez por partida. Mudar a prioridade da cura mantém o vínculo original. O abate conta uma vez para os objetivos da equipe.

### Habilidades antes do treino

| Tecla | Ação | Custo | Recarga |
| --- | --- | --- | --- |
| **J** | Uma dose restaura 6% dos PV do aliado até 76 px (máx. 18 PV). De longe, Emília lança uma ampola que restaura 4% (máx. 12 PV). | 14 MP | 2 s |
| **U** | Infusão devolve 16% da mana máxima ao aliado, até 24 MP, e remove o frio. | 24 MP | 12 s |
| **I** | Escudo absorve dano equivalente a 8% dos PV máximos do aliado, até 22 pontos, por 4 s. | 18 MP | 12 s |
| **O** | Brisa aumenta a velocidade de deslocamento do aliado em 25% por 4 s. O talento Galope estende a duração para 4,8 s. | 16 MP | 10 s |
| **P** | Nove Vidas restaura todos os PV dos aliados. Quem perdeu todas as vidas volta com uma. | Barra cheia | Uma vez por setor para a equipe |

**Prioridade de atendimento** — Toque no nome de um aliado na lista da equipe ou pressione **R** para alternar. A insígnia de orelhas de gato acompanha o escolhido. Toque de novo no mesmo nome ou volte a **Auto** para remover a marca. O favorito que protege Emília permanece o mesmo durante a partida.

Quando o marcado não precisa de cura ou está fora de alcance, **J** atende o ferido com menor porcentagem de vida ao alcance. As habilidades **U**, **I** e **O** aguardam o marcado, sem cobrar mana se ele estiver indisponível. No automático, Infusão prioriza a menor reserva proporcional de mana, Escudo a menor proporção de vida e Brisa o favorito. O alcance inicial é de 215 px e as habilidades exigem caminho livre.

**Proteção passiva** — Quem controla Emília vê bordados turquesa perto do favorito, âmbar perto dos outros aliados e espinhos rosados na área de perigo. Os contornos respeitam paredes. No jogo online, o guia e a marca de prioridade ficam na tela de quem controla Emília. Os companheiros veem os efeitos das habilidades recebidas.

### Treino da mala

Na **Taverna**, abra **Mestre · Arena · Eventos** e procure **Treino da mala**. Cada magia tem três níveis. O painel mostra o valor atual e o próximo valor antes da compra. Cada nível acrescenta novas poses à sequência e muda os efeitos e as marcas no painel de combate, de turquesa para violeta e depois dourado.

| Magia | Ganho por nível | No nível 3 | Moedas especiais por nível |
| --- | --- | --- | --- |
| **J · Mala curativa** | +1 PV por dose | Até 21 PV de perto ou 15 de longe | 1 |
| **U · Infusão** | +2 MP | Até 30 MP | 1 |
| **I · Escudo** | +2 pontos de absorção | Até 28 pontos por 4 s | 1 |
| **O · Brisa** | +0,5 s | 5,5 s ou 6,3 s com Galope | 1 |
| **P · Nove Vidas** | +10% da mana máxima de cada aliado | Restaura 30% da mana além da cura e da ressurreição | 2 |

A cura mantém os custos e recargas da tabela inicial. Ataque e crítico não aumentam a cura. O mesmo alvo aguarda 1,4 s entre aplicações, mesmo com duas Emílias. Escudos e bônus de velocidade não se acumulam. Golpes letais atravessam o escudo. Nove Vidas continua limitada a uma ativação por setor para a equipe. Ao retomar a partida, o jogo recupera o saldo de doses e os níveis comprados.

### Gestos e repouso

Emília manda um beijo para o favorito, faz uma careta ao ajudar outro aliado e pula de alegria quando traz o favorito de volta com Nove Vidas. Depois de **cinco segundos parada**, ela puxa uma cadeira e lê perto do favorito. Longe dele, abaixa as orelhas, abraça a mala e se encolhe tremendo. Perto de outro aliado, ainda recebe metade do dano. Se o favorito se aproximar, ela volta a ler. Mover-se ou agir encerra o repouso.

A personagem ganhou 16 quadros de medo e 16 de magia, chegando a **80 quadros**. As ilustrações anteriores foram mantidas.

A **Mala de Fauno** equipa automaticamente as melhores peças de suporte e vende equipamentos inferiores. Consumíveis, cartas, itens amaldiçoados e recompensas únicas ficam protegidos da venda. Procure Morgana nas tavernas dos setores 1, 2 e 3 para encontrar o **Sino de Porcelana**, a **Ampola de Luar** e o **Manto de Nove Caudas**, respectivamente. As trilhas de **Botânica**, **Instinto** e **Enfermaria** ficam na árvore de habilidades **K**.

## Fuga do Andar 26 balanceada · 4.9.0

**30 de dezembro de 2026** · Revisão completa do **Andar 26 (Desmoronamento)** e auditoria de todas as branches/atualizações anteriores:

- **Canto inferior desafiado:** corrigido o gerador de faixas (`laneY`), que antes deixava o rodapé (`y = 229..254`) totalmente livre. Agora espinhos, gêiseres, pedras e pilares alternam entre topo, meio e base — e os muros superiores têm um perigo na passagem de baixo logo à frente. O visual dos muros agora fecha até o topo/base da pista para não sugerir uma fresta falsa.
- **Fim do dano inevitável e novas mecânicas de travessia:**
  - **Runas de Impulso (`▲▲`):** surgem antes dos buracos largos (`39 px` e `44 px`) e das ondas de lava, lançando o herói no ar (`vz = 305`) para atravessar com segurança.
  - **Pontes de Basalto (`PONTE »»`):** cada onda de lava possui um trecho seguro de basalto verde-esmeralda que alterna de faixa — atravesse andando pela ponte ou pule/use a runa.
  - **Hitboxes precisas nos pés:** buracos (`34/39/44 px`) e ondas de lava (`26 px`) agora são saltáveis por todos os 11 heróis (inclusive Baltazar e Rendall) sem dano fantasma nas bordas.
  - **Pilares e pedras justos:** pilares têm aviso mais legível, janela curta de impacto e viram entulho inofensivo após desabar; pedras se despedaçam ao bater em muros; sem empurrão para trás no abismo ao levar dano; no cooperativo, a borda acompanha o último jogador vivo.
- **Auditoria do repositório:** confirmamos que **todas** as entregas das branches `codex/eldoria-3-8`, `codex/eldoria-3-9` e `codex/adm-labirinto` já estão na `main` — faltava apenas a trava `NetCoopManager.setMyHero("adm")` para convidados/não-proprietários, adicionada nesta versão.

## Labirinto Vivo, Minimapa e Poderes do ADM · 4.8.0

**30 de dezembro de 2026** · Trouxemos integralmente a atualização **4.3.1** (que havia ficado em outra branch) para a linha principal, mantendo todas as novidades das versões **4.5.0–4.7.0** (técnicas **[L]** na Taverna com Moedas Especiais e combos básicos dos 11 heróis):

- **Labirinto de Fauno vivo (`media/sombras.webp`, `media/abismo.mp3`, `media/rato.mp3`).** Novas criaturas **O Retorcido**, **O Esmagador** e **O Vigia** (congela quando você olha diretamente para ele de longe). O **Minotauro branco** agora usa o machado para **mover paredes** (abrindo uma passagem e fechando outra sem isolar corredores) e erguer **espinhos de pedra**. **Mãos** emergem das paredes e prendem por **2,2 s**. Após **3 minutos**, a cabeça da **Devoração** caça cada jogador humano vulnerável e o transforma em **rato de 12 PV** (`[U]` Toca com 120 s de recarga, `[I]` Faro de 7 s). Trilha de terror em repetição e efeitos sonoros de rato.
- **Minimapa sempre visível no Labirinto.** Exibido no canto superior direito durante toda a exploração com corredores, trilhas visitadas, gaiolas restantes, portal verde, Minotauro, aliados e rota da pista `[F]`. Ao ativar o Faro como rato, o painel alterna para o radar **FARO**.
- **ADM das três máscaras (`media/adm.webp`).** Folha animada com as três máscaras (Caveira, Cruz e Sorriso) exclusiva da conta autenticada **Hooster323** como P1/anfitrião (fora dos placares e da arena). Novos comandos:
  - **`[L]` Dízimo:** causa exatamente **25% da vida máxima do alvo** (recarga de 1,2 s; respeita as barras dos chefes sem pular fases).
  - **`[R]` ou `[M]` Teleporte:** abre o painel **Teleporte ADM** no Mapa para ir direto a qualquer **andar (1 a 30)**, às **7 salas sandbox**, ao **Labirinto de Fauno**, às **Tavernas dos setores 1, 2 e 3** ou à **Cidade Subterrânea**.

## Técnicas na Taverna e ADM · 4.7.0

**30 de dezembro de 2026** · Os **Fragmentos de Alma** foram removidos. As 22 técnicas especiais **[L]** agora são aprendidas e melhoradas na **Taverna → Sala do Mestre** usando **Moedas Especiais (◆)** — obtidas derrotando chefes (1–2 por chefe, máx. 5 por setor). Custos: **1 / 2 / 3 ◆** por nível. A aba **Alma** foi removida de **K**.

O herói exclusivo **ADM** voltou a aparecer na seleção de líder da conta autenticada **Hooster323**. Partidas com ADM continuam fora dos recordes e da arena competitiva.

## Combos dos heróis · 4.6.0

**29 de dezembro de 2026** · Cada herói ganhou um efeito próprio no ataque básico. Eles estão disponíveis desde o primeiro andar e não consomem mana. Os sprites e retratos continuam os mesmos. A nova animação combina seis poses de ataque com uma camada independente de efeitos. São **72 novos quadros de impacto**, seis por herói e seis para defesas.

[Ver os 11 combos e a defesa em câmera lenta](https://christianchas323.github.io/eldoria-velhos-tempos/docs/combate-4.6.0.webp)

### Como jogar

- **Segure J ou ATQ** para repetir o ataque básico no ritmo da arma. Solte para parar. O segundo jogador local pode segurar **/** ou **1 do teclado numérico**.
- **Leia a faixa abaixo da vida** para saber qual será o próximo ataque. Quando ficar dourada, o próximo golpe fecha a sequência. Só o acerto em um inimigo ativa o efeito. Você pode conferir a descrição na aba do herói em **K**.
- **Vire e ataque ao mesmo tempo** para acertar o novo lado. O jogo guarda um toque no ataque por até 160 ms e um pulo por até 130 ms. A breve pausa de impacto também preserva esses comandos.
- **Defenda com Baltazar** enquanto segura o ataque para manter a guarda. Para usar a pancada de escudo, aperte o ataque de novo durante a defesa.

| Herói | Golpe | Efeito do ataque básico |
| --- | --- | --- |
| Baltazar | 3º | **Basalto** reduz em 30% o próximo golpe comum recebido em até 2,5 s. |
| Kirk | 5º | **Revoada** reduz a recarga do próximo ataque em 0,25 s. |
| Nayel | 3º | **Hera** aplica 2 s de lentidão com as flechas da salva tripla. |
| Dravok | 6º | **Arco elétrico** salta para outro inimigo próximo e causa 65% do ataque. |
| Irk | 5º | **Sangria** enfraquece o primeiro alvo por 1,6 s. Ele recebe 20% a mais de dano. |
| Kingdra | 4º | **Maré de slime** espalha lentidão por 2 s ao redor do alvo. |
| Thalion | 3º | **Portal ígneo** incendeia os alvos atingidos por 2,6 s. |
| Tyler | 3º | **Contravento** prepara uma rajada. Acerte outro soco em até 1,2 s para atingir os inimigos atrás da presa. |
| Noctoris | 3º | **Lua nova** recupera 12 MP uma vez por sequência. |
| Von Tek | 3º | **Mira dupla** marca o alvo por 3 s. Alterne canhão e garras com **O** e acerte a marca com a outra arma para causar 35% a mais de dano uma vez. |
| Rendall | 3º | **Abalo** atordoa por 0,45 s os inimigos que podem ser interrompidos. |

O brilho dourado confirma o bloqueio perfeito de Baltazar, a proteção de Basalto, o aparo de Tyler e o reflexo de dano. No cooperativo online, o anfitrião calcula os acertos e envia os efeitos e o progresso da sequência aos demais jogadores. Os bônus temporários terminam na mudança de andar.

## A aparência original dos 11 heróis · 4.5.1

**29 de dezembro de 2026** · O terceiro golpe do combo e as duas técnicas de Alma voltaram a usar os sprites originais de cada herói. Os efeitos visuais agora ficam numa camada separada, atrás do personagem. Cada ação tem uma sequência de seis quadros que combina as poses originais com o movimento e as partículas da técnica.

Kingdra conserva o capuz de slime, o cabelo azul e a túnica escura. Em **Ressaca de vidro**, duas ondas se afastam do corpo. Em **Pele de mercúrio**, as gotas sobem ao redor dele. O mimetismo, a assimilação de chefes e as transformações dos demais heróis continuam disponíveis.

As 11 ilustrações da taverna foram revistas com base nos retratos e sprites do jogo. Os custos, o dano, a progressão e os salvamentos permanecem iguais.

[Ver a comparação animada dos 11 heróis](https://christianchas323.github.io/eldoria-velhos-tempos/docs/herois-4.5.1.webp) · A prévia mostra os movimentos em meia velocidade e a ilustração da taverna de cada herói.

## Técnicas especiais e tavernas de setor · 4.5.0 (atualizado na 4.7.0)

**29 de dezembro de 2026** · Cada um dos 11 protagonistas ganhou duas técnicas ativas, seis novas poses e uma cena própria na taverna. A porta abre uma única vez por setor. Faça suas compras antes de descer a escada.

### Como aprender e usar as técnicas

A partir da **4.7.0**, os Fragmentos de Alma foram removidos: abra a **Taverna → Sala do Mestre** e aprenda ou melhore as técnicas **[L]** usando **Moedas Especiais (◆)** — ganhas ao derrotar chefes (1–2 por chefe, máx. 5 por setor). Custos: **1 / 2 / 3 ◆** por nível. O saldo e as melhorias ficam no salvamento da partida.

Aprender equipa a técnica imediatamente. Você pode alternar entre as duas na **Sala do Mestre**. Use **L** ou toque em **TÉC.** durante o combate. O segundo jogador local usa **9 do teclado numérico**. As técnicas dispensam mana e compartilham a recarga, que cai de **10 s** para **9 s** e depois **8 s**.

| Herói | Ataque | Tática |
| --- | --- | --- |
| Baltazar | **Caldeira viva** incendeia os inimigos ao redor. | **Muralha de basalto** protege os aliados com escudos. |
| Kirk | **Penas de navalha** desfere três cortes no alvo mais próximo. | **Voo silencioso** concede invisibilidade e libera o ataque básico. |
| Nayel | **Flecha de hera** atravessa e desacelera inimigos em linha. | **Colheita celeste** restaura a mana do grupo próximo. |
| Dravok | **Arco voltaico** salta entre alvos e os atordoa. | **Dínamo das fadas** carrega as supremas dos aliados. |
| Irk | **Lua degolada** dobra o dano contra alvos com até 30% de vida. | **Pacto das sombras** esconde o grupo e concede breve invulnerabilidade. |
| Kingdra | **Ressaca de vidro** desacelera os inimigos e cria uma barreira. | **Pele de mercúrio** reflete um golpe comum e recupera mana. |
| Thalion | **Ninho da fênix** provoca uma erupção sob a presa. | **Pira ritual** consome as chamas dos inimigos para carregar a suprema. |
| Tyler | **Punho do tufão** arremessa criaturas comuns à frente. | **Segundo fôlego** ativa o punho de vento e prepara uma aparada. |
| Noctoris | **Eclipse de marfim** enfraquece os inimigos na área do impacto. | **Página em branco** reduz as recargas de elemento e artefato e zera o custo acumulado. |
| Von Tek | **Trilho de Órion** perfura os inimigos com um raio de longo alcance. | **Pulso de interferência** desacelera inimigos e elimina projéteis próximos. |
| Rendall | **Bigorna do rei** atordoa e enfraquece os inimigos ao redor. | **Última gargalhada** concede escudos e enfraquece quem estiver perto. |

### O que mudou nas lojas

Bram vende elmos, peitorais e botas. Morgana oferece orbes, anéis e mantos. São **18 peças novas**, com atributos melhores a cada setor. Os preços abaixo são em ouro.

| Andar | Taverna | Coleção | Raridade | Preços |
| --- | --- | --- | --- | --- |
| 5 | Dragão Musgoso | Bosque | Rara | 125 a 210 |
| 15 | Tormenta Azul | Tormenta | Épica | 210 a 295 |
| 25 | Coroa de Cinzas | Dragão Rubro | Lendária, já forjada em +1 | 295 a 380 |

### Arte e animações

A versão 4.5.0 apresentou **108 imagens** em seis folhas de sprites. A versão 4.5.1 substituiu as 66 poses redesenhadas por efeitos sobre os sprites originais. Mantivemos os seis quadros da porta, os 24 ícones e as 12 cenas da taverna, com as ilustrações revistas. Os efeitos das técnicas têm 24 quadros de animação. Ao entrar na taverna, a vista da fachada dá lugar à cena do herói ativo, com uma barra de progresso na parte inferior. A transição dura pelo menos cinco segundos.

## Desafio dos Chefes · 4.3.0

Os seis chefes ganharam 19 técnicas. Cada segmento da barra de vida representa uma fase. Ao esgotar uma barra, o chefe interrompe o ataque atual e inicia a fase seguinte. A recompensa e o desbloqueio só chegam na vitória final.

| Andar | Chefe | Barras | Como sobreviver |
| --- | --- | --- | --- |
| 5 | Irk | 2 | Saia da linha do Passo Escarlate, desvie dos espelhos e continue andando quando o rastro aparecer. |
| 10 | Malakor | 3 | Passe entre as colunas. Saia do centro do Sol de Cinzas e volte para dentro do anel verde. Corra dos cometas. |
| 15 | Capitão da Guarda Corrupta | 2 | Evite a carga, mude de faixa ao ver a falange e pule o cerco de lanças. |
| 20 | Barão Sanguinário | 3 | Saia das marcas para impedir a cura. Passe entre os espinhos e pule as correntes. |
| 25 | Tirano Glacial e Ignis-Cryo | 2 | Atravesse a avalanche. Na segunda fase, desvie do bombardeio enquanto o titã está intangível e pule as três fendas de magma. |
| 30 | Rendall e Rendall X | 2 | Salte as ondas do martelo e alterne os espaços entre as máscaras. Na forma X, os golpes atingem as posições que você acabou de deixar. |

Use **Espaço** ao ver **PULE AGORA**. Após cada técnica nova, o chefe recebe 25% mais dano por 0,85 s. Após o bombardeio do Ignis-Cryo, a janela dura 1,55 s.

**Anomalias em grupo** se revezam no bote, na fenda e na emboscada. Uma seta dourada identifica a atacante. As demais procuram os flancos e a rota de fuga. Paralisar a atacante interrompe o golpe e passa a vez.

**Kingdra** usa **O** na forma de slime para copiar um aliado por 14 s. O primeiro alvo é o parceiro, seguido pelos demais heróis disponíveis em rotação. Durante a cópia, use **J, U, I e O** para os golpes do aliado. **P** ativa a suprema dele e mantém a forma por 30, 35, 40 ou 45 s, conforme o treino. O equipamento e os talentos continuam sendo de Kingdra. Para assimilar um chefe, use **P** fora da cópia.

## Outras mecânicas

- **Avisos de perigo no cooperativo.** O anfitrião envia ao grupo as áreas de dano, suas posições e o tempo do golpe, inclusive dentro das salas. Bombas, pilares, golpes comuns e ataques de chefe usam o alcance de cada ataque. As criaturas podem voltar pelos corredores atrás dos jogadores.
- **Rendall X.** Na risada, Rendall para por 1,65 s e recebe 90% menos dano. Quando a primeira barra acaba, ele volta com o dobro da vida máxima. Fuja das faixas em X e prepare-se para trocar de posição. Durante os 5 s do vínculo vermelho, atacar o chefe também fere um aliado. No modo offline, os ecos de Kirk e Baltazar entram em combate.
- **Rendall jogável.** Derrote a segunda forma no andar 30 para desbloquear o anão mascarado. O terceiro golpe do martelo é mais forte. A risada do herói reduz o dano recebido em 45% por 2 s. Há três caminhos de talentos e equipamento próprio.
- **Andar 26.** Sobreviva por três minutos, pule os buracos e passe por cima e por baixo dos muros seguindo as setas. Os triângulos no cronômetro mostram os dois caminhos já percorridos pelo grupo. Um jogador pode completar ambos.
- **Codex → Atributos.** A armadura reduz até 55% do dano normal. Cada ponto percentual acima do teto concede 3 PV máximos. Com 65% de armadura bruta, você fica com 55% de redução e mais 30 PV de capacidade. Trocar armaduras não recupera a vida atual.

## Labirinto de Fauno · 4.14.0

Na primeira passagem pelo setor 1 após a taverna, uma escada entre os andares **6 e 9** leva ao labirinto. O portal verde fica sempre no **canto mais distante** (`(53, 41)`), e resgatar os **6 prisioneiros é opcional** para fugir (mas resgatar todos continua desbloqueando **Emília**). Cada prisioneiro (**Mira**, **Téo**, **Lira**, **Nilo**, **Íris** e **Bento**) agora possui um **token ilustrado próprio** (`media/prisioneiros.webp`). Os jogadores compartilham o mapa, o **minimapa** no canto superior direito e a trilha de terror durante a fuga.

- **Pista `[F]` até a saída:** dura **6 s** (**1 vez a cada 2 minutos** / recarga de **120 s**, persistida ao salvar), traça até **6 trechos** no corredor com seta direcional e ilumina **todo o menor caminho (BFS)** até a saída no minimapa, atualizando automaticamente quando o machado move paredes.
- **O Minotauro branco evolui a cada minuto:**
  - **Velocidade acumulada:** acumula velocidade enquanto está fora de vista (`>= 285 px` ou atrás de parede), **insiste em alta velocidade** ao entrar no alcance do protagonista e depois **volta à velocidade padrão**; se perder você de vista novamente, volta a acumular.
  - **1 min:** **Investida Brutal** em linha reta telegrafada (`330 px/s`). **2 min:** **Onda Sísmica** (`145 px`, pulável, causa dano e lentidão). **3 min+:** **espinhos em cruz** (até 5 blocos) e machado mais frequente.
- **As mãos** saem das paredes (**2,2 s** preso). **O Retorcido** drena mana, **O Esmagador** ataca em área e **O Vigia** para quando você mira nele de longe.
- **Após 3 minutos**, uma cabeça persegue cada jogador humano vulnerável e o transforma em **rato de 12 PV** sem ataques até sair (`[U]` Toca, recarga **120 s**; `[I]` Faro, **7 s**).
- Use **E** junto às gaiolas para resgates opcionais (peças de Fauno) e no portal verde para avançar e recuperar a forma original. No mesmo teclado, o P2 interage com **8 do teclado numérico**.

## Combate e exploração

- Baltazar caminha por padrão. Use **H**, o botão **Asas** ou **7 do teclado numérico** no segundo controle para alternar entre passos e voo. A mudança é visual e preserva as colisões.
- Tyler, Noctoris e Alien Von Tek podem quebrar baús e objetos com **J**. Runas e bombardeio também atingem objetos. A troca de equipamento e a forja preservam os pontos de vida atuais até o limite da nova peça.
- Adagas e armas pesadas comuns ficam disponíveis para todas as classes. Os itens de assinatura continuam com seus personagens.
- As naves trazem a **Gorja do Brejo** e o **Cirurgião de Órion** em ondas aleatórias de andares comuns. No lodo, o deslocamento fica em 36 pixels por segundo. O cirurgião recupera a vida de um aliado ferido próximo. Cada retorno depois de esgotar as vidas aumenta a chance por onda de 12,5% em 10,5 pontos percentuais, até 68%.
- O Incendiário Mascarado marca a faixa do lança-chamas antes do disparo. Malakor tem o dobro da vida base, maior dano e lança mais cinzas em intervalos menores. A vida base do Barão aumentou 60%.

## Controles dos heróis mais recentes

| Herói | J | U | I | O | P |
| --- | --- | --- | --- | --- | --- |
| Tyler | Jab, cruzado e gancho | Vento por 8 s | Puxão tentacular | Guarda e contra-ataque | Divindade |
| Noctoris | Estilhaço lunar | Mudar runa | Inscrever até 4 cargas | Avançar, estagnar e ativar | Lua cheia |
| Alien Von Tek | Disparo ou garras | Abduzir inimigo | Entrar ou sair de um aliado | Trocar de arma | Bombardeio orbital |
| Rendall | Combo de martelo | Fissura | Trocar de lugar | Risada | Máscara X |

- Tyler precisa acertar o primeiro alvo para projetar o vento sobre os inimigos atrás dele. A Divindade dobra o dano, aumenta a vida máxima em 35%, reduz o dano recebido em 32% e regenera vida.
- Noctoris usa o Livro Lunar Nocinamanur. Fogo aumenta o dano, terra protege, água acelera e vento corta. Escolha o elemento com **U** antes de cada **I**. Pressione **O** para avançar, novamente para parar e concentrar energia e outra vez para detonar. Ao alcançar um inimigo a carga para sozinha. A Lua cheia zera o gasto de mana.
- Conquiste o **andar 20** para liberar Von Tek. Aponte com o mouse ou direcional e dispare com **J**. O canhão atinge em 360° e explode no impacto em um raio de 42 pixels. **O** alterna entre canhão e garras.
- **U** lança a sonda verde. Por 1,8 s o inimigo fica parado e ainda recebe ataques. Após a captura, a pistola o lança 2 s depois na direção da mira. Chefes, anomalias e alvos imunes a deslocamento resistem.
- Perto de um aliado, **I** ativa a simbiose. Von Tek entra nele e recupera 1% da vida máxima por segundo até atingir 50%. Entrar com mais de metade da vida preserva o valor atual. Use **I** ou **Espaço** para sair.
- **P** abre a mira da nave. Ajuste a área com **↑ ↓ ← →** e confirme com **P**. Após 5 s o bombardeio começa automaticamente.

## Espectador online

O jogo passa a acompanhar um aliado vivo quando seu herói cai. Use **Tab**, **A/D** ou toque nas setas do painel **Espectando**. A câmera acompanha salas, casas e atividades individuais da taverna. Se o aliado cair, a câmera procura outro. Ao reviver, você volta ao seu herói.

## Habilidades e equipamentos

- **K** abre as técnicas do personagem. Além das duas técnicas de Alma, há 15 técnicas por herói em três caminhos. Aprenda a primeira técnica, escolha pelo menos uma das duas especializações e avance até a técnica final. A árvore marcial continua disponível. Maré, Natureza e Vazio completam os oito elementos. O nível 3 libera a magia em **R**.
- **B** abre o equipamento. Clique na lupa e em **Comparar · fixar**, depois escolha outro item do mesmo tipo. A tabela usa os atributos atuais, incluindo a forja. Selecione um atributo na mochila ou nas configurações para priorizar o menor valor equipado quando o grupo de espaços estiver cheio. A troca automática é opcional, aplicada às próximas compras e coletas que melhoram esse valor. O equipamento substituído volta à mochila.
- **G** usa a frase definida na Conta. Apague a frase para voltar às falas aleatórias.
- **E** interage e **P** ativa a suprema. Kingdra registra as formas dos chefes que finaliza. Em **K**, selecione uma forma antes de ativar **P**. A forma fica ativa até perder uma vida. As formas aprendidas continuam no salvamento da partida. **U** e **O** usam a habilidade copiada.
- Kirk ganha modo assassino. A técnica Última Sombra aumenta o dano nesse modo em 25%. O ataque básico recarrega em 0,5 s. O quarto ataque procura um inimigo acessível em até 320 px. O dano pelas costas aumenta em 55%, a chance aleatória de crítico cai pela metade e as mortes dão 50% a mais de ouro.
- Orbes amplificam o dano das habilidades. Cada herói tem um núcleo próprio. Os grimórios e os pontos de habilidade compartilhados continuam valendo para o grupo.

## Taverna, eventos e arena

Derrote a última fase do chefe do andar **5, 15 ou 25**. Pressione **T** para localizar a porta animada, aproxime-se e aperte **E** antes de descer a escada. Há **uma visita por setor** para o grupo no modo local e uma por jogador no modo online. Ao sair ou avançar para o próximo andar, a porta desaparece até o quinto andar do setor seguinte.

No salão, aproxime-se e use **E**. Bram cuida da forja, Hilda oferece comida e descanso, Morgana vende itens mágicos e Gideon recebe contratos e apostas. No modo offline, **T** abre os anexos. Online, use **E** no centro do salão para acessar o Mestre e a arena ou **T** para voltar. A tecla **B** abre a mochila para usar elixires. No cooperativo, o salão, os dois desafios individuais e a arena funcionam em paralelo à aventura. Os andares da campanha e as salas obrigatórias continuam compartilhados.

- O último golpe no chefe concede ao responsável de 1 a 2 moedas especiais, até atingir 5 naquele setor. Gastar não reinicia o limite. O saldo atravessa setores. Em salvamentos antigos, a carteira compartilhada vai para o primeiro herói.
- O Mestre ensina três níveis de golpe, defesa e canalização. Cada nível custa uma moeda especial. As supremas têm três melhorias de **2 moedas especiais** por nível. Todas começam com **30 s** e ganham **5 s e 8% de dano** por nível, chegando a **45 s e +24% de dano**. A transformação de chefe do Kingdra permanece até a perda de uma vida. A alquimia oferece quatro elixires por 35 de ouro cada.
- No PvP online, os dois jogadores devem escolher a mesma aposta, inclusive zero. Use **WASD**, **J** para golpear, **I** para disparar, **U** para defender e **Espaço** para esquivar. Todos começam com 100 de vida de arena. O duelo dura até 90 s. Vitória por nocaute, maior vida restante ou desistência. O perdedor paga a aposta ao vencedor. Empate ou desconexão cancela a cobrança. A campanha conserva vida e corações. Há um treino sem aposta contra a máquina.
- A caça aos cristais e a chuva de brasas duram até 40 s. Cada vitória concede 30 de ouro uma vez por desafio e andar.
- As salas da masmorra medem 2240 × 1260. O Condenado aparece na Mansão Congelada do andar 21. Se ele sair sem ter sofrido dano na primeira aparição, não voltará nessa campanha. As correntes avisam antes de arrancar um herói do esconderijo. As Anomalias perdem partes do corpo individualmente e as maldições de cada herói permanecem até ele perder uma vida.

## Verificação

Execute `node tests/regression.cjs` na raiz do projeto. A suíte confere o sprite de origem, as dimensões, a ordem das camadas e as seis etapas de cada ação nos dois sentidos para os 11 heróis. Também cobre as portas nos 30 andares, os 18 equipamentos, as 22 técnicas de Alma nos três níveis, as recargas e o salvamento. Também testa as dez cópias de Kingdra, grupos de duas a cinco anomalias, as 14 barras dos chefes, as 19 técnicas e o salto nas fendas. Também confere a posição e o tamanho dos avisos nas câmeras de três convidados, testa as duas formas de Rendall, a mira de Von Tek, as portas, as bordas do desmoronamento e 40 mapas, percorre uma rota completa com invulnerabilidade de teste, mede o dano em cenários separados e simula sessões locais de dois e quatro jogadores com BroadcastChannel. A conexão pela internet, o desempenho em celulares e a sincronização de contas externas exigem testes nos dispositivos e serviços correspondentes.
