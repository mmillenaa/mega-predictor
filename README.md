<div align="center">

# Mega Predictor

**Estatística, acaso e um jacaré.**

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
| Série histórica | Mapa de calor das 60 dezenas, com os anos no eixo horizontal. Cada célula mostra aparições e a cor representa a frequência proporcional aos concursos do ano. |
| Nosso jacaré | Mascote animado com números vermelhos. Ao clicar, seis números são escolhidos ao acaso, apenas como brincadeira — sem usar frequências históricas para produzir previsões. |
| Exportação | Dados das consultas de resultados e da Mega da Virada em CSV. |

> **O nome é uma brincadeira.** Observar a história não é prever o próximo sorteio. Sob um modelo justo e uniforme, existem 50.063.860 combinações possíveis de seis dezenas, todas igualmente prováveis.

## De onde vêm os dados

A aplicação consulta diretamente o arquivo público [`data/draws.jsonl`](https://github.com/mneves75/megasena-analyser-webapp/blob/main/data/draws.jsonl) do projeto [Mega-Sena Analyzer, de mneves75](https://github.com/mneves75/megasena-analyser-webapp), que atribui os dados à CAIXA. Os registros são validados quanto à sequência dos concursos, datas, dezenas distintas e contagens de apostas premiadas.

```text
Fonte pública remota → Validação → Consolidação → Visualização
```

- Consulta ao abrir a página; nova verificação a cada 15 minutos enquanto a aba estiver visível, ou manualmente pelo botão **Atualizar resultados**.
- Nenhuma base de resultados é incorporada ao repositório; JSONL é apenas o formato de intercâmbio da fonte.
- O horário da consulta e o último concurso disponível são mostrados separadamente. **A atualização não é instantânea junto à CAIXA.**
- A fonte pode estar atrasada, indisponível ou bloquear solicitações entre origens (CORS). Em caso de falha, a aplicação informa o problema e preserva, quando disponível, a última consulta bem-sucedida na sessão.

Os totais de premiação se referem a apostas premiadas, não a pessoas identificadas. Para conferência oficial, consulte o [portal das Loterias CAIXA](https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx).

## Por dentro do projeto

Uma aplicação estática, sem instalação de dependências de produção, sem backend e sem processo de build. A identidade visual combina as fontes Lora e Cormorant Garamond, tons de verde e pixel art original.

```text
mega-predictor/
├── index.html            # Página, navegação e rodapé
├── src/
│   ├── app.mjs           # Interface, filtros e atualização
│   ├── data.mjs          # Consulta e validação da fonte
│   ├── history.mjs       # Consolidação e mapa das 60 dezenas
│   ├── mascote.mjs       # Interação recreativa
│   ├── mascote.css       # Animação do mascote e pop-up
│   └── style.css         # Identidade visual responsiva
├── assets/
│   ├── jacare.gif        # Mascote do site
│   ├── jacare.png        # Versão estática
│   ├── readme/           # Ilustração exclusiva do README
│   └── *.woff            # Fontes locais e respectivas licenças OFL
├── tests/data.test.mjs   # Testes do processamento de dados
└── CLAUDE.md             # Orientações para manutenção
```

### Testes

Com Node.js 20 ou posterior, execute na raiz:

```bash
node --test tests/data.test.mjs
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

