# 🐺 Tiggo Cyber — Daily Cybersecurity Podcast

O Tiggo Cyber é um podcast diário de cibersegurança, em português do Brasil, produzido e publicado automaticamente utilizando o Meta Muse, assistente pessoal de inteligência artificial da Meta.

O projeto nasceu com o objetivo de demonstrar, na prática, como agentes de inteligência artificial podem assumir uma cadeia completa de produção, engenharia, integração e operação contínua de um serviço digital, com mínima intervenção humana.

## 🎙️ Sobre o podcast

Novos episódios são produzidos de **segunda a sexta-feira** às **7h**, no horário de Brasília, para estarem disponíveis para consumo às **8h**. A edição de segunda-feira cobre também o fim de semana. Desde **29 de dezembro de 2026**, o programa segue um novo formato editorial, com duração de **20 a 25 minutos** por episódio, já incluindo abertura, vinhetas e encerramento.

O objetivo é manter profundidade prática para profissionais de cibersegurança e segurança da informação, traduzindo termos muito técnicos de forma natural e destacando o impacto de negócio, o risco operacional e as decisões relevantes para gestores e executivos, incluindo público C-level.

### Quadros do programa

- **Cyber News (toda edição):** notícias e incidentes de cibersegurança no Brasil e no mundo. Cada item apresenta o que aconteceu, por que importa, qual é o impacto para o negócio e o que priorizar na prática.
- **Cyber Flash (quando há destaque):** novidades relevantes de cibersegurança, como lançamentos, novas tecnologias, pesquisas, atualizações de mercado e tendências. O quadro só entra quando há uma novidade realmente relevante, sem forçar pauta.
- **Cyber Drops (às quintas-feiras):** pílula rápida de conhecimento sobre uma disciplina de cibersegurança ou segurança da informação, com conceitos essenciais, boas práticas, métricas e decisões para gestores, além de incentivo ao aprofundamento no tema. As pautas seguem primeiro uma lista inicial de sugestões do criador; depois dela, novas sugestões são apresentadas às quartas-feiras para escolha, e, se não houver escolha até às 22h, o agente seleciona a pauta mais relevante para a quinta-feira.

Nos dias em que há Cyber Flash e/ou Cyber Drops, o Cyber News é enxugado para manter o episódio dentro do limite de duração e preservar o ritmo ágil.

### Identidade sonora

O programa tem tema de abertura e encerramento e vinheta curta de transição antes de cada quadro, anunciando a entrada do Cyber News, do Cyber Flash e, às quintas-feiras, do Cyber Drops. As faixas foram selecionadas pelo criador no [Pixabay](https://pixabay.com/music/) — abertura de Tunetank e vinhetas de blocos e encerramento de BreakzStudios — e são mixadas ao episódio final como parte da obra, sem distribuição isolada das faixas. O crédito é opcional pela licença do Pixabay e fica registrado aqui por transparência.

Os principais temas abordados no Cyber News são:

- Vulnerabilidades críticas e zero-days.
- Vulnerabilidades com exploração ativa.
- Atualizações e patches emergenciais.
- Ataques cibernéticos e ransomware.
- Vazamentos de dados.
- Inteligência de ameaças.
- Notícias nacionais e internacionais de cibersegurança.

Cada episódio traz um título que sintetiza os destaques do dia e uma descrição com resumo e links das fontes utilizadas.

## 🎧 Como ouvir

O podcast pode ser adicionado a qualquer aplicativo compatível com feeds RSS, utilizando o endereço:

```
https://tiggo-cyber-feed.tiago-tigoss.workers.dev
```

Plataformas compatíveis:

- YouTube Music (Biblioteca → Podcasts → Adicionar podcast → Adicionar por feed RSS)
- Apple Podcasts
- Pocket Casts
- Overcast
- Outros leitores de podcasts via RSS

O feed não é listado em diretórios públicos: somente quem possui o endereço consegue assinar.

> **Endereço anterior (legado):** até dezembro de 2026 o feed era distribuído por este repositório, em `https://raw.githubusercontent.com/tig0ss/TiggoCyberPodcast/main/feed.xml`. Esse endereço segue no ar como reserva durante a transição, mas não é mais o caminho principal — veja a seção de evolução da arquitetura.

## 🏗️ Arquitetura da solução

A arquitetura combina funcionalidades nativas do Meta Muse com componentes personalizados desenvolvidos pelo próprio agente, sem necessidade de servidores próprios ou infraestrutura dedicada administrada pelo criador.

### 1. Meta Muse — Inteligência e orquestração

O Muse atua como componente central da arquitetura, sendo responsável por:

- Agendamento e execução diária.
- Pesquisa de notícias das últimas 24 horas.
- Curadoria e consolidação das informações.
- Controle histórico para evitar repetição de notícias.
- Geração de roteiros por quadro (Cyber News, Cyber Flash e Cyber Drops).
- Curadoria das pautas do Cyber Drops, incluindo sugestões às quartas-feiras após a lista inicial do criador.
- Síntese de voz em português brasileiro, por bloco.
- Mixagem da identidade sonora: abertura, vinhetas de transição e encerramento, com normalização de volume.
- Armazenamento dos arquivos originais.
- Orquestração das integrações.
- Tratamento de falhas e novas tentativas.
- Monitoramento e comunicação dos resultados.

### 2. Muse Podcast Hosting — Hospedagem de mídia

Os arquivos MP3 são publicados utilizando a funcionalidade nativa de hospedagem de podcasts do Muse.

Cada episódio recebe uma URL pública individual no domínio `muse.ai/podcasts/media/`, permitindo a reprodução diretamente pelos aplicativos de podcast. A publicação também gera um feed RSS nativo — que, porém, não traz todos os metadados exigidos por alguns aplicativos (autor, categoria e capa em tamanho aceito), limitação que motivou a camada de interoperabilidade descrita a seguir.

Os arquivos originais, roteiros e registros dos tópicos também são mantidos no ambiente computacional privado do agente.

### 3. Cloudflare Workers + R2 — Feed ao vivo e áudio com vinhetas (camada atual de distribuição)

Desde 27 de dezembro de 2026, a distribuição do feed é feita por um [Cloudflare Worker](https://workers.cloudflare.com/) gratuito, cujo código está neste repositório em [`worker.js`](worker.js).

Em vez de um arquivo `feed.xml` que alguém precisa atualizar todos os dias, o Worker funciona como um tradutor ao vivo:

1. O aplicativo de podcast pede o feed no endereço do Worker.
2. O Worker busca o feed RSS nativo do Muse naquele instante.
3. Aplica as correções de metadados: título, descrição, idioma, autor, categoria `Technology`, capa, `explicit`, proprietário (`owner`), `podcast:locked` e `podcast:guid` no canal; capa, autor e `explicit` em cada episódio.
4. Para episódios que têm versão mixada com vinhetas, troca o endereço do áudio (`enclosure`), o tamanho e a duração pelos do arquivo mixado, sem mudar o identificador do episódio (GUID).
5. Devolve o XML corrigido, sem tocar em títulos, descrições ou identificadores dos episódios.

Como não existe arquivo de feed para atualizar, não há agendador para atrasar nem aprovação diária: o episódio aparece no feed assim que é publicado, às 7h.

Desde 29 de dezembro de 2026, o mesmo Worker também entrega o áudio final com abertura, vinhetas e encerramento. O publicador RSS do Muse só aceita áudio gerado integralmente pela ferramenta, então a versão só de voz é publicada como base do episódio (título, descrição, data e GUID) e o MP3 mixado fica em um bucket privado do [Cloudflare R2](https://developers.cloudflare.com/r2/), acessível somente pelo Worker. Um manifesto no bucket liga cada GUID ao seu arquivo mixado; o Worker serve esse áudio em `/audio/<arquivo>.mp3`, com suporte a avançar e voltar nos aplicativos. A rotina diária envia o MP3 mixado e atualiza o manifesto por uma rota de upload do próprio Worker, protegida por segredo. Se esse envio falhar em algum dia, o feed mantém automaticamente a versão só de voz, sem perder o episódio.

Detalhes de implementação:

- Resposta com `Content-Type: application/rss+xml; charset=utf-8`.
- Cache curto (60 segundos) na borda e no cliente, para equilibrar atualização rápida e economia de requisições.
- Se o feed de origem estiver indisponível, o Worker responde `502` em vez de entregar um feed quebrado.
- A capa do podcast continua hospedada neste repositório (`capa.jpg`); o Worker apenas aponta para ela.
- Planos gratuitos do Cloudflare Workers (100 mil requisições/dia) e do R2 (10 GB de armazenamento e milhões de operações por mês), muito acima do uso de um feed de equipe; o custo esperado é zero.

### 4. GitHub — Repositório do projeto, capa e feed legado

Este repositório público concentra a documentação, o código e os ativos do projeto:

- `README.md` — esta documentação.
- `worker.js` — código do Cloudflare Worker que gera o feed corrigido ao vivo.
- `atualizar_feed.py` — script Python da geração anterior (ver evolução abaixo), mantido como referência e reserva.
- `.github/workflows/atualizar-feed.yml` — workflow da geração anterior.
- `feed.xml` — feed RSS da geração anterior, mantido como reserva durante a transição.
- `capa.jpg` — identidade visual do podcast (lobo cinza mesclado em escudo), referenciada pelo feed atual.

O GitHub não hospeda os arquivos de áudio. Os aplicativos consultam o RSS e recuperam os MP3 mixados do bucket privado no Cloudflare R2, servidos pelo Worker; episódios antigos sem versão mixada continuam na infraestrutura de hospedagem do Muse.

### 5. Backup dos episódios — Google Drive

Como a hospedagem pública dos áudios depende da infraestrutura do Muse, cada episódio também é copiado para uma pasta privada de backup no Google Drive do criador, nomeado com o título completo do episódio. Antes de cada upload, o conteúdo da pasta é conferido para evitar duplicidades. O acesso do agente no Drive é restrito, por combinado operacional, somente a essa pasta de backup.

Esse backup preserva o histórico de áudios de forma independente: se um dia a hospedagem original sair do ar, os MP3 podem ser republicados em outra infraestrutura e o feed, regenerado apontando para os novos endereços.

### 6. Spotify e WhatsApp — Distribuição complementar

A solução também utiliza integrações nativas para disponibilizar cópias privadas dos episódios no Spotify (programa pessoal, não listado publicamente) e entregar conteúdos, resumos e notificações operacionais via WhatsApp.

## 🔄 Fluxo operacional atual

A rotina automatizada segue as seguintes etapas:

1. Disparo da tarefa agendada às 7h (horário de Brasília).
2. Pesquisa de notícias de cibersegurança das últimas 24 horas e da possível novidade do Cyber Flash. Às quintas-feiras, definição do tema do Cyber Drops a partir da fila de pautas.
3. Curadoria e verificação do histórico para evitar repetições.
4. Geração dos roteiros por quadro, com título-resumo e descrição com fontes.
5. Síntese de voz de cada bloco em português brasileiro.
6. Mixagem do MP3 final com abertura, vinhetas de transição e encerramento, seguida de verificação de duração e volume.
7. Armazenamento dos arquivos originais.
8. Publicação da versão só de voz na infraestrutura de podcasts do Muse como base do episódio, envio do MP3 mixado ao bucket privado no Cloudflare R2, atualização do manifesto que liga o episódio ao áudio com vinhetas e conferência do episódio no feed que a equipe realmente assina.
9. Distribuição privada via Spotify, com a capa oficial do programa.
10. Backup do MP3 final na pasta privada do Google Drive.
11. Comunicação dos resultados via WhatsApp, com resumo por quadro e fontes.
12. Nos aplicativos da equipe, o feed do Cloudflare Worker já reflete o episódio novo automaticamente — nenhuma etapa manual de atualização.

Em caso de falhas transitórias, a rotina contempla novas tentativas, verificação do catálogo para evitar duplicidades e comunicação honesta de eventuais falhas parciais.

## 🧭 Evolução da arquitetura: do espelho no GitHub ao feed ao vivo

A camada de interoperabilidade passou por três gerações, e registrá-las faz parte do experimento:

1. **Feed espelho gerado por Python (13/12/2026).** O feed nativo do Muse era recusado pelo YouTube Music por falta de metadados (autor, categoria) e capa grande demais. A primeira solução foi um script Python (`atualizar_feed.py`, neste repositório) que lia o feed nativo e regenerava um `feed.xml` corrigido, publicado neste repositório. Funcionou, mas cada atualização via conector do GitHub exigia aprovação manual do criador.
2. **Automação com GitHub Actions (14–27/12/2026).** Para eliminar a aprovação diária, o script passou a rodar dentro do próprio GitHub, via workflow agendado (`.github/workflows/atualizar-feed.yml`), várias vezes a cada manhã. Na prática, o agendador do GitHub em repositório gratuito disparava com atrasos de horas ou fora de horário: o episódio das 7h não chegava ao feed da equipe até as 8h em **treze manhãs consecutivas** (15 a 27/12/2026), exigindo atualizações manuais e conferências de segurança diárias. O código e as permissões estavam corretos; o problema era o relógio da plataforma.
3. **Feed ao vivo com Cloudflare Workers (desde 27/12/2026).** Em vez de insistir em agendar melhor uma tarefa de atualização, a arquitetura eliminou a própria necessidade de atualizar: o feed passou a ser corrigido sob demanda, no momento em que cada aplicativo o solicita. Sem agendador, sem token de acesso e sem aprovação diária — validado no YouTube Music no mesmo dia da implantação.
4. **Áudio mixado no Cloudflare R2 (desde 29/12/2026).** Com o novo formato em quadros, o episódio final passou a ser mixado com abertura, vinhetas e encerramento fora da ferramenta de publicação, que só aceita no RSS o áudio gerado integralmente por ela. A estreia chegou ao feed da equipe só com a voz, enquanto WhatsApp, Spotify pessoal e backup já tinham a versão completa. A solução foi manter a versão só de voz como base publicada e hospedar o MP3 mixado em bucket privado do R2, com o Worker trocando o endereço do áudio no feed e servindo o arquivo com suporte a avançar e voltar. Mesmo endereço de feed, mesmos identificadores de episódio, nenhum aplicativo precisou assinar de novo — validado no Pocket Casts no dia da implantação.

A lição registrada: quando uma etapa agendada é o ponto frágil, às vezes a melhor engenharia não é agendar com mais insistência, e sim redesenhar o fluxo para que a etapa deixe de existir.

### Evolução editorial: novo formato em quadros (desde 29/12/2026)

Depois de um episódio de teste privado, avaliado e aprovado pelo criador, o programa foi reestruturado em quadros — Cyber News em toda edição, Cyber Flash quando há novidade de destaque e Cyber Drops às quintas-feiras — com duração de 20 a 25 minutos, identidade sonora própria e linguagem pensada tanto para profissionais técnicos quanto para executivos. A estreia do novo formato inclui uma breve explicação da reestruturação para os ouvintes.

## 🛠️ Stack tecnológica

| Tecnologia | Responsabilidade |
|---|---|
| Meta Muse | Inteligência artificial e orquestração |
| Muse Cloud Environment | Execução e armazenamento privado |
| Muse Web Search | Pesquisa de notícias |
| Muse Text-to-Speech | Síntese de voz |
| FFmpeg | Mixagem de abertura, vinhetas e encerramento e normalização de volume |
| Pixabay Music | Faixas da identidade sonora selecionadas pelo criador |
| Muse Podcast Hosting | Hospedagem pública dos MP3 e feed nativo |
| Cloudflare Workers | Feed RSS corrigido ao vivo e entrega do áudio mixado (`worker.js`) |
| Cloudflare R2 | Bucket privado com os MP3 mixados e o manifesto de episódios |
| JavaScript | Código do Worker |
| Python | Geração do feed legado (`atualizar_feed.py`) |
| GitHub | Repositório do projeto, capa e feed legado |
| GitHub Actions | Automação legada de atualização do espelho |
| Google Drive | Backup privado dos MP3 |
| RSS 2.0 + iTunes/Podcast namespaces | Padrão de distribuição |
| Spotify | Distribuição privada complementar |
| WhatsApp | Comunicação e acompanhamento |

## 📁 Estrutura do repositório

| Arquivo | Finalidade |
|---|---|
| `README.md` | Documentação do projeto |
| `worker.js` | Código do Cloudflare Worker (feed ao vivo atual) |
| `atualizar_feed.py` | Script Python do feed espelho (legado/reserva) |
| `.github/workflows/atualizar-feed.yml` | Workflow agendado do feed espelho (legado) |
| `feed.xml` | Feed RSS legado, mantido como reserva na transição |
| `capa.jpg` | Identidade visual do podcast |

Os roteiros, registros de tópicos e scripts internos de produção são executados e mantidos no ambiente computacional privado do Muse e não fazem parte deste repositório. Nenhuma credencial, token ou dado pessoal é armazenado aqui.

## ⚙️ Princípios de engenharia e operações

O projeto incorpora diversos conceitos de engenharia de software, automação e operações:

- **Orchestration:** coordenação automatizada de múltiplas etapas e serviços.
- **Scheduling:** execução recorrente e programada.
- **Persistence:** armazenamento de arquivos e histórico operacional.
- **Retry:** novas tentativas em caso de falhas transitórias.
- **Idempotency:** controle para evitar publicações duplicadas.
- **Error Handling:** identificação e comunicação de falhas.
- **Least Privilege:** permissões restritas ao necessário em cada integração.
- **Interoperability:** integração entre plataformas utilizando padrões abertos.
- **Separation of Concerns:** separação entre produção, hospedagem de mídia e distribuição de metadados.
- **Edge Computing:** correção do feed na borda, sob demanda, sem servidor próprio.
- **Observability:** conferência do resultado final que o ouvinte realmente vê, não só da etapa interna.

## 💰 Custos e eficiência operacional

Na implementação atual, o projeto opera dentro das franquias gratuitas das plataformas utilizadas, sem custos adicionais reportados.

Não requer:

- VPS ou servidores próprios.
- Infraestrutura dedicada de processamento.
- APIs externas de geração de voz.
- Pipelines de CI/CD.
- Operação manual diária.

Os custos e limites de utilização estão sujeitos às políticas comerciais das plataformas envolvidas.

## 🔒 Riscos e limitações

A principal dependência tecnológica do projeto está concentrada no Meta Muse, responsável tanto pela produção quanto pela hospedagem dos arquivos de áudio.

Entre os pontos de atenção estão:

- Dependência da disponibilidade dos serviços da Meta.
- Possíveis alterações nas políticas e franquias de utilização.
- Ausência de garantias documentadas sobre retenção dos áudios e limites de tráfego.
- Possibilidade de imprecisões no conteúdo gerado por inteligência artificial.
- Se o formato do feed nativo mudar, o `worker.js` pode precisar de ajuste.
- O feed é distribuído por endereço não listado: quem possui o link consegue ouvir, como em qualquer feed RSS sem autenticação.

Mitigações adotadas: backup independente dos MP3 no Google Drive, código e documentação públicos neste repositório, e feed legado mantido como reserva durante transições.

## 🧠 Agentic Engineering & Operations

Mais do que um podcast automatizado, o Tiggo Cyber representa uma aplicação prática do conceito de Agentic Engineering & Operations.

O agente assume simultaneamente diferentes responsabilidades:

- Pesquisador.
- Analista.
- Editor.
- Produtor de conteúdo.
- Desenvolvedor de software.
- Engenheiro de integração.
- Operador de serviços.

O principal diferencial está na capacidade do próprio agente de identificar limitações tecnológicas, desenvolver soluções alternativas, integrar diferentes plataformas e incorporar essas soluções à sua rotina operacional — incluindo reconhecer quando a solução anterior (automação agendada no GitHub) não entregava o resultado e redesenhar a arquitetura (feed ao vivo na borda).

O agente não apenas executa um workflow. Ele participa da construção, evolução e operação do próprio workflow.

O Tiggo Cyber demonstra como a inteligência artificial pode evoluir de uma ferramenta de assistência para um agente capaz de produzir, integrar e operar serviços digitais continuamente.

## ⚠️ Disclaimer

Este é um projeto experimental de inteligência artificial agêntica.

Os conteúdos são pesquisados, selecionados, sintetizados e narrados por inteligência artificial, podendo apresentar imprecisões. Informações críticas devem ser verificadas nas fontes oficiais antes de qualquer tomada de decisão.

A descrição dos mecanismos internos de automação é baseada nas informações fornecidas pelo próprio Muse, não constituindo uma auditoria independente do código ou da infraestrutura.

---

**Tiggo Cyber — Powered by Artificial Intelligence. Driven by Cybersecurity.**
