<div align="center">

# Mega Predictor

**Estatística, acaso e um jacaré da sorte.**

<img src="./assets/readme/jacare-dados.gif" width="680" alt="Jacaré verde em pixel art, de óculos escuros e com trevo de quatro folhas, brincando com números vermelhos, moedas decorativas e um baú." />

[**Conheça o projeto →**](https://mmillenaa.github.io/mega-predictor/) &nbsp;·&nbsp; [Série histórica](#o-que-encontra-por-aqui) &nbsp;·&nbsp; [Como funciona](#de-onde-vêm-os-dados) &nbsp;·&nbsp; [Publicação](#publicação-no-github-pages)

`60 dezenas` · `Histórico desde 1996` · `HTML + CSS + JavaScript`

*O jacaré mastiga os números. A estatística mastiga as ilusões.*

[Versão estática do mascote](./assets/readme/jacare-dados.png)

</div>

---

## O que encontra por aqui

Mega Predictor é um projeto independente, documental e recreativo dedicado à série histórica da **Mega-Sena**. Reúne os resultados dos concursos regulares e da **Mega da Virada**, com uma interface serifada, responsiva e uma boa dose de humor.

| Recurso | O que mostra |
| :--- | :--- |
| Resultados históricos | Dezenas sorteadas e quantidades de apostas premiadas na sena, quina e quadra; filtros por concurso, data, ano e tipo. |
| Mega da Virada | Consulta das edições especiais, identificadas separadamente. |
| Série histórica | Gráfico de linhas e ranking completo das 60 dezenas. Escolha todos os concursos ou somente a Mega da Virada, consulte contagens e frequências observadas e destaque linhas com o cursor. |
| Nosso jacaré | Jacaré animado com números vermelhos e uma pequena explosão ao clicar. Seis números são escolhidos ao acaso, apenas como brincadeira — sem relacioná-los a previsões. |
| Teorias da conspiração | Rankings de pares e sequências consecutivas, dezenas e grupos exatos repetidos, com consulta aos concursos correspondentes e recortes regular/Virada; fases lunares aproximadas. Não são recomendações de apostas. |
| Extras | Redes circulares, hipergrafos, geometria de Johnson, diagnósticos do acaso e auditoria de dez modelos com gráficos e tabelas suplementares. |
| Bolão Organizer | Simulação de orçamento em tempo real para 6 a 20 dezenas, estimativa de volantes, preço e sobra; composição manual com controle de saldo. Não registra apostas. |
| Exportação | Dados das consultas de resultados e da Mega da Virada em CSV. |

> **O nome é uma brincadeira.** Observar a história não é prever o próximo sorteio. Sob um modelo justo e uniforme, existem 50.063.860 combinações possíveis de seis dezenas, todas igualmente prováveis.

## De onde vêm os dados

A aplicação consulta diretamente o arquivo público [`data/draws.jsonl`](https://github.com/mneves75/megasena-analyser-webapp/blob/main/data/draws.jsonl) do projeto [Mega-Sena Analyzer, de mneves75](https://github.com/mneves75/megasena-analyser-webapp), que atribui os dados à CAIXA. Os registros são validados quanto à sequência dos concursos, datas, dezenas distintas e contagens de apostas premiadas.

```text
Fonte pública remota → Validação → Consolidação → Visualização
```

- Consulta ao abrir a página; nova verificação a cada 15 minutos enquanto a aba estiver visível, ou manualmente pelo botão **Atualizar resultados**.
- A base não é versionada manualmente. O GitHub Actions gera uma cópia de contingência na publicação do site, em `dados/draws.jsonl`, a partir da fonte atribuída acima.
- O horário da consulta e o último concurso disponível são mostrados separadamente. **A atualização não é instantânea junto à CAIXA.**
- Em caso de falha da fonte principal, tenta a cópia publicada no próprio site e o espelho jsDelivr; por último, utiliza a última cópia validada do navegador, identificada como desatualizada. A publicação automática é programada a cada 30 minutos e pode atrasar.

O Bolão Organizer usa como referência a aposta simples de R$ 6,00, conferida no portal da CAIXA em 25/12/2026. O preço pode ser editado e a tentativa de consulta direta pode falhar por CORS; o cálculo local continua disponível. Cada cenário é independente, não inclui tarifas e não valida o registro de bolões oficiais.

A aba Teorias da conspiração usa comparações combinatórias com um modelo uniforme de seis dezenas sem reposição; fases lunares são estimadas para o meio-dia UTC−03 da data civil do sorteio, em oito setores. Trata-se de uma aproximação astronômica, não de uma demonstração causal. Datas próximas dos limites entre fases podem divergir de efemérides oficiais.

**Coincidências exploráveis:** selecione Mega-Sena comum, Mega da Virada ou todos os concursos. Os pares numéricos consecutivos são contados dentro de cada concurso; os blocos de três ou mais são máximos, sem duplicar subsequências. A repetição entre concursos comuns exige numeração imediatamente consecutiva e ambos regulares; na Virada, compara edições anuais consecutivas. Os grupos repetidos são exatos. Clique em uma sequência, dezena ou grupo para ver todos os concursos correspondentes e as dezenas realçadas. Faixas de dez e fases lunares continuam disponíveis; a contagem de primos, paridade e último algarismo foi removida da interface.

Os totais de premiação se referem a apostas premiadas, não a pessoas identificadas. Para conferência oficial, consulte o [portal das Loterias CAIXA](https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx).

## Por dentro do projeto

Uma aplicação estática, sem instalação de dependências de produção, sem backend e sem processo de build. A identidade visual combina as fontes Lora e Cormorant Garamond, tons de verde e pixel art original.

```text
mega-predictor/
├── index.html            # Página, navegação e rodapé
├── src/
│   ├── app.mjs           # Interface, filtros e atualização
│   ├── data.mjs          # Consulta e validação da fonte
│   ├── history.mjs       # Consolidação e linhas das 60 dezenas
│   ├── rankings.mjs      # Rankings de frequência e recortes
│   ├── bolao.mjs         # Cálculo de orçamento em centavos
│   ├── organizer.css     # Estilo dos rankings e do orçamento
│   ├── conspiracao.mjs   # Distribuições e classificação lunar aproximada
│   ├── visualizacoes.css # Estilo dos gráficos e do laboratório
│   ├── mascote.mjs       # Interação recreativa
│   ├── mascote.css       # Animação do mascote e pop-up
│   └── style.css         # Identidade visual responsiva
├── assets/
│   ├── jacare.gif        # Mascote original preservado
│   ├── jacare.png        # Versão estática
│   ├── readme/           # GIF e PNG do mascote no site e no README
│   └── *.woff            # Fontes locais e respectivas licenças OFL
├── tests/                # Testes de dados, gráficos, fases e amostragem
└── CLAUDE.md             # Orientações para manutenção
```

### Testes

Com Node.js 20 ou posterior, execute na raiz:

```bash
node --test tests/*.test.mjs
```

O projeto não integra uma API de inteligência artificial. As orientações em [`CLAUDE.md`](./CLAUDE.md) servem à manutenção com agentes de edição de código. Não adicione segredos ou chaves de API ao frontend público.

## Publicação no GitHub Pages

1. Mantenha `index.html`, `src/` e `assets/` na raiz do seu repositório.
2. Faça commit e push para `main`.
3. Em **Settings → Pages → Build and deployment**, selecione **Deploy from a branch**, branch `main` e pasta `/(root)`.
4. Confirme a publicação no endereço informado pelo GitHub.

Para uma nova publicação, preencha os dados de responsabilidade e contato no rodapé e confira os termos, as licenças da fonte e as políticas de privacidade dos provedores.

## Transparência e jogo responsável

Este projeto possui finalidade educacional, documental e recreativa; **não realiza apostas, não prevê sorteios e não aumenta as chances de ganhar**. O Mega Predictor não é afiliado, patrocinado ou endossado pela CAIXA. O mascote é original e os elementos de sorte são figurativos.

- Apostas lotéricas não são destinadas a menores de idade.
- Caso o jogo esteja causando dificuldades, veja o [guia de jogo responsável do Governo Federal](https://www.gov.br/fazenda/pt-br/composicao/orgaos/secretaria-de-premios-e-apostas/jogo-responsavel) e o [Jogadores Anônimos](https://www.jogadoresanonimos.com.br/).
- Termos de uso, privacidade e direitos LGPD permanecem acessíveis no rodapé do site.
- A aplicação não possui cadastro, publicidade nem analytics próprios; a hospedagem e a consulta à fonte podem envolver registros técnicos dos provedores.

---

<div align="center">

Feito com curiosidade, dados e um pouco de irreverência.

**Mega Predictor · projeto independente**

</div>




### Fases da história dos sorteios (v1.6)

A linha do tempo apresenta sete períodos documentais, iniciados em 11/03/1996, 24/10/1999, 01/08/2001, 31/12/2009, 14/05/2019, 09/12/2021 e 22/08/2023. O concurso 1.140 é o marco mecânico documentado do globo individual; os demais cortes são início da modalidade, registros técnicos, mudanças de calendário e local documentado. As fontes e o tipo de evidência são exibidos na própria linha do tempo. Não foi encontrada comprovação de data de adoção de sistema a vácuo. As dimensões de 66 g e 50 mm já estão noticiadas em 2021 e reafirmadas em 2023/2025.

Selecione uma faixa na linha do tempo ou no seletor global. É possível delimitar somente a faixa ou todo o período a partir de seu marco inicial, e combinar com ano inicial/final inclusivos. A seleção por datas civis é compartilhada pelos resultados, Mega da Virada, séries, rankings, tabelas de coincidência, mapa lunar e CSV; o Bolão Organizer não usa resultados históricos. Os intervalos são consecutivos e sem sobreposição, com início inclusivo e fim na véspera do próximo marco. A comparação entre as fases também recebe somente os concursos selecionados: selecione Toda a série para compará-las. Comparações de repetições não atravessam lacunas ou marcos de fase.

As datas e fontes estão centralizadas em `src/periods.mjs`. O arquivo não incorpora resultados; o acervo continua vindo da fonte remota.

### Pares próximos no mesmo concurso
O ranking reúne todos os 174 pares não ordenados com diferença 1, 2 ou 3. Conta-se o par mesmo quando há outra dezena entre os seus elementos na lista sorteada. Cada par é contado uma vez por concurso e possui uma lista de concursos correspondentes, com ambas as dezenas destacadas. A distância pode ser filtrada ou pesquisada por dezenas. Os indicadores por fase e por distância contam concursos com pelo menos um par dessa diferença (categorias sobrepostas). A repetição entre concursos e os blocos de três ou mais consecutivas permanecem disponíveis; paridade, primos e último algarismo não são exibidos.

### Observatório de coincidências

A aba Teorias da conspiração oferece auditoria exploratória da uniformidade, pares e trios de quaisquer distâncias, progressões aritméticas, concursos quase idênticos, espelhos com soma 61, distribuição das somas, maiores ausências completas e simulação interativa de Monte Carlo. As análises são recalculadas ao abrir a aba ou alterar o recorte histórico e o tipo de concurso. Os gráficos e rankings permitem consultar as dezenas originais de cada concurso. Em Concursos quase idênticos, uma nota textual conta concursos distintos que compartilham exatamente uma a seis dezenas com pelo menos um outro concurso do recorte, em qualquer direção temporal. Cada concurso entra uma única vez por categoria e pode estar presente em várias; o denominador é o total de concursos, e os percentuais não são aditivos. A categoria sem qualquer coincidência reúne somente concursos que não compartilham nenhuma dezena com todos os demais. As barras e listas detalhadas de quatro a seis continuam contabilizando pares distintos como antes. Uma tabela complementar expansível classifica cada concurso exclusivamente pela maior interseção com qualquer outro do recorte (0 a 6), totalizando 100% dos concursos, com arredondamento percentual por maiores restos. As contagens de pares e as categorias não exclusivas permanecem inalteradas. Os valores-p são aproximados, exploratórios e não demonstram causalidade mecânica ou capacidade de previsão.

### Composições de bolões para diferentes orçamentos

O Organizador aceita valores em centavos, formatos monetários PT-BR e entradas como “500 mil” ou “meio milhão”, até R$ 1 bilhão. Listas de até 1.000 composições são exibidas integralmente em páginas de 20 linhas; para universos maiores, são gerados exemplos de todos os tamanhos acessíveis, sempre com total e sobra explícitos. A contagem exata usa BigInt até o limite computacional de 100.000 equivalentes simples; acima desse limite, não é apresentada uma contagem total. A impressão inclui a lista escolhida no filtro. São simulações de quantidades, não recomendações de apostas nem registro de bolão oficial.

### Calculadora de padrões

Ao final de Teorias da conspiração, a calculadora cruza o recorte histórico global e o tipo de concurso com uma seleção que, por padrão, começa no concurso 1.140. Pode-se optar por todo o recorte global. O corte de validação é cronológico (até 2019 / desde 2020, ou 60/40, 70/30, 80/20), com mínimo de 50 concursos em cada parte. Exibe correlação das frequências, erro de Brier do modelo de frequências históricas e da referência uniforme de 10% por dezena, e intervalo aproximado da diferença. A avaliação é retrospectiva; não constitui previsão.

Os testes incluem uniformidade por extração sem reposição, homogeneidade entre faixas históricas por permutação de concursos completos e repetição temporal por permutação dentro de fases sem atravessar lacunas. As simulações usam semente fixa, ajuste de Monte Carlo e Bonferroni dentro das famílias exibidas. A execução em pequenos lotes permite cancelar ou alterar o recorte sem bloquear a interface por toda a simulação. Os intervalos entre aparições e as taxas históricas de retorno são descritivos.

#### Forecaster experimental — cenários históricos

Escolha uma hipótese: proximidade e soma; progressões e espelhos; estrutura que sucede concursos análogos ao último; repetição; cruzamento estrutural; intervalos entre aparições; frequência acumulada ou em janela móvel; ou condição livre de dezenas fixas. As classes de cada cenário são contadas retrospectivamente e exibidas por frequência, inclusive empates e indicação de amostras pequenas. Frequências e intervalos são computados usando apenas os concursos anteriores a cada evento; transições não atravessam lacunas nem marcos. A data final é a do recorte escolhido, não necessariamente o concurso real mais recente.

A simulação ilustra até três conjuntos de seis dezenas uniformemente condicionados à classe escolhida e, opcionalmente, a dezenas pessoais fixas. Uma referência de 10.000 amostras uniformes (condicionadas somente às dezenas fixas, quando presentes) contextualiza a classe. Se seis dezenas estiverem fixas, apenas se verifica a condição, sem gerar outro conjunto. Uma busca limitada pode não encontrar amostras; isso não prova impossibilidade. Não há classificação de chances individuais nem pesos preditivos. Todas as combinações específicas têm a mesma probabilidade sob o modelo uniforme. O observatório lunar permanece separado.

#### Seus números na história

A consulta aceita de uma a vinte dezenas digitadas ou marcadas na grade, sem duplicação. Somente as seis primeiras, na ordem de entrada, participam das análises e transferências. A grade mantém essas seis verdes e marca as excedentes em laranja, azul e roxo, repetindo o ciclo a partir da décima. A consulta usa **todo o recorte global** e o tipo de concurso selecionado. Identifica o maior grau de coincidência, a distribuição do número de dezenas em comum, correspondências completas (uma combinação idêntica se forem seis), pares e trios presentes no mesmo concurso, ocorrências individuais e concursos correspondentes. As dezenas coincidentes são destacadas e os registros paginados. Pode-se transferir a seleção para o cenário experimental como restrição, sem alteração automática. É uma consulta documental que não avalia uma combinação como boa ou ruim para apostar.

Ao completar seis dezenas, os alertas documentais mostram se elas já foram sorteadas juntas, os concursos com maior coincidência e os quartetos e quintetos com ocorrências distintas, com datas e consulta integral. Subconjuntos com exatamente os mesmos concursos que um grupo maior ficam em um painel expansível para evitar duplicação. Repetições em concursos oficiais consecutivos são sinalizadas explicitamente. Não são conhecidos os números das apostas registradas por terceiros; a verificação é somente dos resultados publicados.

O DNA numérico apresenta a soma e os cinco intervalos entre dezenas ordenadas. "Gêmeos estruturais" têm intervalos idênticos na mesma ordem, mas dezenas diferentes; "mesma soma" e "mesmo perfil de proximidade e soma" incluem eventuais combinações idênticas. As dez configurações não idênticas mais próximas são ordenadas pela soma das diferenças absolutas entre os cinco intervalos, desempatada pela diferença absoluta das somas e pelo concurso mais recente. São descrições de similaridade e não medidas de chance futura. As métricas estruturais ficam em uma seção expansível; os resultados de cada consulta são reunidos em uma única tabela compartilhada.

### Magnetismo numérico

Escolha de uma a seis dezenas, em uma cadeia interativa. Em cada etapa, contando apenas concursos do recorte global e tipo selecionado que contêm **todas** as dezenas escolhidas, são calculadas a contagem e a frequência condicional das demais. A referência uniforme ao selecionar k dezenas é (6 − k)/(60 − k); a amostra diminui conforme a seleção cresce. Se o conjunto não aparece, a interface informa ausência de suporte histórico. Com seis dezenas e suporte positivo, consulta-se um resultado histórico idêntico, não uma previsão. O ranking inicial mostra as dez primeiras dezenas, as demais e os concursos ficam expansíveis. Magnetismo é uma metáfora para coocorrência documental.

### Persistência das dezenas

Antes dos observatórios lunar e celeste, a seção conta sequências temporais máximas de cada dezena individualmente. Uma sequência de três concursos consecutivos conta uma vez, e não como dois blocos de dois. Utiliza o recorte global e o tipo de concurso: numeração oficial consecutiva para a Mega-Sena em geral; no recorte regular, não atravessa Viradas ou outras lacunas; na Virada, compara edições anuais consecutivas. Sequências observadas nos limites do recorte podem continuar fora dele. A taxa de continuidade é a quantidade de repetições dividida pelas aparições da dezena que têm sucessor elegível. A referência uniforme é 10%; não se trata de chance estimada de repetir no próximo concurso. A tabela das 60 dezenas é ordenável e paginada, com consulta a cada bloco e resultados lado a lado. Escolhendo uma dezena, abre-se sua trajetória cronológica: todos os concursos ou apenas aparições, com os seis números de cada resultado, intervalos de retorno em concursos (distância 1 significa retorno imediatamente seguinte), ausências intermediárias, dias entre ocorrências, média, mediana, máximo, ausência atual e gráfico expansível dos intervalos. A navegação pode saltar a um concurso específico. O seletor local 'Desde o Espaço da Sorte' restringe a consulta ao marco de 09/12/2021, sem desfazer o recorte global. A distância usa a cadeia de concursos/edições consecutivas; lacunas interrompem o cálculo, e a primeira ocorrência de um trecho não constitui intervalo completo. A dezena não identifica individualmente a bola física nem documenta a continuidade de um conjunto de bolas.

### Resultados por fase da Lua e observatório celeste e meteorológico

As duas seções encerram Teorias da conspiração. Na Lua, os concursos correspondentes à fase selecionada ficam em um painel expansível. No céu, o usuário escolhe data e hora (padrão: 01/01/2027 às 11h UTC−03) e a comparação é automática. Considera o recorte global e o tipo de concurso, desde o concurso 1.140 (31/12/2009) ou desde 09/12/2021 (Espaço da Sorte na Avenida Paulista). Só entram concursos anteriores à data de referência. Usa coordenadas fixas (-23,5654; -46,6518), não a localização efetiva verificada de todos os concursos, e a mesma hora de referência em todas as datas (UTC−03 fixo, sem horário de verão), não o horário real da extração.

O cálculo local e em lotes usa [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy/tree/v2.1.19) (MIT, cópia upstream em src/vendor). Para comparar dois céus, calcula três componentes em graus: P, raiz da média dos quadrados das nove separações entre astros correspondentes (posições topocêntricas); A, raiz da média dos quadrados das diferenças dos 36 ângulos formados entre os pares Sol, Lua e sete planetas; L, menor diferença circular entre os ângulos orientados de fase lunar geocêntrica. Escore = sqrt(0,30 P² + 0,50 A² + 0,20 L²). Os pesos são escolhas explícitas da métrica exploratória, não parâmetros treinados sobre resultados. Por padrão, exige mesma etapa lunar entre fases principais e diferença de fase de até 15°; pode-se escolher a mesma etapa sem tolerância adicional ou todas as fases. A etapa contínua (por exemplo, minguante final após o quarto minguante) não é o mesmo que os oito setores centrados de 45° da seção lunar. Seleciona as 25, 50 (padrão), 100 ou 200 configurações mais próximas dentre as elegíveis e conta a frequência das dezenas, comparando com as demais datas que passaram pelo filtro. Os mapas sinalizam separações próximas de 0°, 60°, 90°, 120° e 180° (tolerância de 5°); os 36 ângulos podem ser conferidos individualmente e integram o escore mesmo quando não correspondem a esses aspectos. São rankings descritivos, não estimativas da chance do próximo concurso. O usuário pode consultar dezenas pessoais, os concursos correspondentes e comparar mapas lado a lado.

O mapa apresenta os nove astros em setores tropicais de 30° segundo sua longitude eclíptica geocêntrica (não casas astrológicas) e, nos detalhes, um mapa do horizonte e coordenadas de 17 astros, incluindo oito estrelas de referência ([Hipparcos/J2000](https://rwoconne.github.io/rwoclass/astr1230/table-of-brightest-stars-Cosmobrain.html), sem movimento próprio). Estrelas não integram a métrica de distância; estar acima do horizonte não significa visibilidade real. Não há catálogo validado de órbitas históricas de satélites artificiais.

Ao abrir o observatório ou alterar data/hora, são solicitados automaticamente os dados horários de clima para o ponto fixo. Usa [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api?models=era5) (ERA5, Copernicus) para datas históricas disponíveis e [Open-Meteo Forecast API](https://open-meteo.com/en/docs) para datas recentes ou futuras dentro do horizonte de previsão ([CC BY 4.0](https://open-meteo.com/en/license)). A previsão é identificada como tal; pode mudar. Os dados são regionais e não medem as condições internas da máquina. O clima não é usado na métrica de distância do céu; nenhum dado pessoal ou dezenas selecionadas são enviados. O observatório continua funcionando se o clima estiver indisponível.

### Ordem e dinâmica de extração (v1)

A aplicação preserva a ordem crescente do acervo principal para coocorrências, sequências numéricas, DNA numérico e demais análises de conjuntos. Uma série complementar, [dados/draw-orders.jsonl](dados/draw-orders.jsonl), registra a ordem de extração por concurso, data civil e procedência. Foi inicializada com o Excel de As Loterias (“ordem de sorteio”, concursos 1–3099, baixado em 26/12/2026). Os conjuntos das seis dezenas foram comparados com a base principal integralmente; o concurso 2.955 teve a data civil corrigida de 31/12/2025 para 01/01/2026 conforme o [comunicado da CAIXA](https://caixanoticias.caixa.gov.br/Paginas/Not%C3%ADcias/2026/01-JANEIRO/Mega-da-Virada-2025-premia-06-apostas-com-R%24-181-892-881%2C09-milh%C3%B5es-para-cada-uma.aspx). As ordens dos concursos 1, 1140, 3000 e 3050 foram conferidas inicialmente no endpoint institucional. Os registros restantes são identificados como As Loterias até a conferência.

O script `scripts/sync-draw-orders.mjs` consulta o [endpoint público do portal CAIXA](https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena/), sem credenciais, e busca concursos novos incrementalmente, com limite de requisições. Em cada execução, confere até três registros históricos pendentes (prioridade aos concursos desde 2436, depois desde 1140 e por fim aos demais). Se a CAIXA confirmar o conjunto e a data, sua ordem e a localidade registrados substituem a versão inicial; conflitos de data ou conjunto são registrados no log para revisão. O endpoint institucional não oferece contrato público de disponibilidade. Em caso de falha, o arquivo anterior é preservado. O workflow de publicação tenta versionar as mudanças automaticamente na main e inclui a cópia estática em `dados/`. Se as permissões do GitHub bloquearem o push, a persistência depende de revisão manual do workflow.

Localmente, para tentar a atualização: `node scripts/sync-draw-orders.mjs`. Para conferir mais registros em uma execução consciente do limite de rede, use `ORDER_VERIFY_BATCH=10 node scripts/sync-draw-orders.mjs`.

A seção **Ordem e dinâmica de extração** em Teorias da conspiração permite comparar frequências das dezenas e cores por posição, transições cromáticas, distâncias entre extrações sucessivas, composição e repetição posicional. O padrão é desde 09/12/2021, sempre limitado pelo recorte global e pelo tipo de concurso. Há filtro para considerar somente registros conferidos diretamente com a CAIXA. A análise usa somente ordens compatíveis com o conjunto e a data do registro principal. Ordens ausentes ou divergentes são excluídas e contabilizadas. As dez cores são inferidas pela terminação da dezena conforme o regulamento de sorteios da CAIXA, sem pressupor confirmação física de todos os lotes históricos.

Nas abas Resultados e Mega da Virada, há cinco modos de recorte temporal independentes por aba: sem filtro, dia e mês em todos os anos, data exata, ano civil e intervalo inclusivo de datas. Apenas o modo selecionado é aplicado; os demais filtros permanecem ocultos. A seleção se intersecta com o recorte global e a exportação CSV a respeita.

#### Contingência da ordem de extração

Se o endpoint institucional recusar a consulta (por exemplo HTTP 403) ou não permitir completar a atualização, o sincronizador tenta o [CSV público da Mega-Sena do Resultado Loteria Hoje](https://www.resultadoloteriahoje.com/dados/mega-sena.csv). Esta fonte secundária declara a origem dos dados em sua própria coluna `fonte`; isso não equivale à nossa conferência direta com a CAIXA. Os novos registros são identificados com a procedência `resultadoloteriahoje`. O arquivo é auditado contra as ordens existentes: divergências são relatadas sem substituir a série anterior, e a inclusão de novos concursos exige correspondência de data, conjunto e ordem no último concurso local. Registros inválidos, provisórios ou sem ordem não geram lacunas nem novas ordens artificiais. A interface volta a identificar um registro como CAIXA apenas após consulta institucional bem-sucedida. Para auditar e testar exclusivamente a contingência, execute `ORDER_CAIXA_ENABLED=0 node scripts/sync-draw-orders.mjs`. Se ambas as fontes falharem, o último arquivo versionado permanece intacto.

### Conferência do bolão

No Bolão Organizer, **Conferir resultado do bolão** reutiliza o leitor de 6 a 20 dezenas do registro, com suporte a cabeçalhos de participantes, e mantém a lista separada durante a sessão. É possível copiar a lista do registro ou colar outra, selecionar o número do concurso ou a data civil exata e conferir inclusive concursos antigos. Jogos inválidos bloqueiam a conferência; duplicatas são contabilizadas como linhas distintas e sinalizadas. Nenhum jogo é enviado a serviços externos. Na conferência histórica do registro, a duplicidade integral na lista é sinalizada junto à entrada repetida, com referência à primeira ocorrência e sem impedir o registro; o resultado da consulta ao acervo permanece independente. A aposta múltipla é considerada correspondente se contiver todas as seis dezenas de um concurso, sem enumerar as combinações internas. A conferência manual ao vivo é liberada somente para o concurso do dia ainda sem resultado localizado (cronograma conhecido ou número do próximo concurso). As seis dezenas distintas informadas não integram o acervo e a tela e o PDF são provisórios, sem rateio. A consulta automática permanece ativa e bloqueia o manual ao encontrar um resultado publicado, comparando e corrigindo divergências. Na conferência do resultado do bolão, os acertos continuam limitados a seis por jogo e a faixa indicada é a maior atingida, não o cálculo do total de prêmios internos.

A conferência tenta consultar o endpoint público de Mega-Sena da CAIXA diretamente; se houver bloqueio, resposta incompleta ou indisponibilidade, utiliza o acervo validado já carregado e, para concursos ainda não localizados, consulta novamente as fontes de contingência. Em caso de divergência entre resultado oficial e acervo, não classifica as apostas. O estado de espera é distinto de um resultado sem premiação; enquanto estiver aberto e visível, o conferidor tenta novamente a cada minuto. A fonte, a hora da tentativa e o link de conferência oficial são informados. O restante do site mantém sua atualização automática original de 15 minutos; a publicação da cópia estática tem cronograma próprio de 30 minutos, sem garantia de latência. A consulta direta depende da disponibilidade e permissão de acesso do endpoint.

A data do próximo concurso é lida quando informada pela CAIXA; o horário só é mostrado quando há cronograma documentado (por exemplo, a Virada 2026, concurso 3100, prevista para 01/01/2027, 11h, no cronograma oficial). Se não houver informação, não é inferido um horário. Após a publicação, a seção mostra o resultado, a distribuição de zero a seis acertos, o ranking paginado, os jogos mais próximos e os jogos com sena, quina ou quadra. O rateio nacional apresenta os ganhadores e valores quando presentes na fonte, sem transformar dados desconhecidos em zero. A conferência compara combinações coladas; a premiação efetiva depende do bilhete registrado e do rateio oficial.


**Relatório em PDF.** Após conferir um resultado conhecido, o botão Gerar PDF abre a impressão específica da conferência, preservando a marca, o mascote e o endereço do site. É possível escolher um título e um relatório completo (todos os jogos, sem a paginação da tela) ou resumido (quadros gerais e todos os premiados; sem premiação, até os oito melhores jogos). A distribuição de acertos inclui as sete faixas, de zero a seis; quando os participantes foram informados por cabeçalhos, o quadro individual mostra número de jogos, total e média de acertos, melhor resultado e senas, quinas e quadras. As dezenas coincidentes ficam marcadas, e a fonte, data, concurso e rateio disponível permanecem identificados. O botão utiliza a opção Salvar como PDF do navegador. A impressão de orçamento e composição do bolão nas demais seções não é alterada.


### Laboratório matemático: relações, geometria e modelos

A aba independente Extras reúne quatro painéis expansíveis, com gráficos na leitura inicial e tabelas suplementares. Respeita o recorte histórico global e tem seletor independente de modalidade. O hipergrafo circular usa regiões coloridas para representar grupos completos; selecione um grupo para os destacar. A rede de 60 dezenas compara contagens, resíduos padronizados e frequências entre metades; transições respeitam concursos adjacentes, fases documentadas e edições da Virada. O hipergrafo exibe grupos de 3 a 6 dezenas, e comunidades por propagação de rótulos, centralidades, triângulos e pontes são exploratórios. Simulações uniformes com semente fixa comparam máximos de pares e trios e o autovalor dominante da covariância, com correção Monte Carlo por estatística. O grafo de Johnson J(60,6) calcula vizinhanças sem materializar 50 milhões de combinações.

O painel de estrutura contém entropia marginal e perda de codificação binária em treino/teste, informação mútua temporal, autocorrelação e periodograma no maior trecho contíguo, covariância/autovalor e pontos de mudança candidatos, e risco empírico e sobrevivência por idade. São diagnósticos descritivos; não confundem varreduras exploratórias com testes confirmatórios.

A auditoria de modelos usa validação cronológica pré-sequencial e dez referências fixas: uniforme, frequência, móvel, Beta(10,90), risco, Markov, rede, log-linear de máxima entropia aproximada (amostragem de importância; sem ajuste exato das interações), aprendizado logístico online e híbrido. Brier, perda binária marginal, calibração e top 6/10 são avaliados usando somente o passado; p marginais somam seis. O registro prospectivo voluntário guarda, no próprio navegador, estimativas para o próximo concurso oficial sem sobrescrever registros, e os confronta com o acervo na atualização. Não é um registro externo inviolável; exporte JSON para backup. Nenhum resultado demonstra vantagem de aposta.
