# Política de Segurança

## Escopo

O Mega Predictor é uma **aplicação estática** (HTML, CSS e JavaScript)
hospedada no GitHub Pages. O projeto **não possui**:

- backend próprio;
- cadastro de usuários;
- banco de dados;
- coleta de dados pessoais;
- publicidade ou analytics próprios;
- API de inteligência artificial;
- segredos ou chaves de API no frontend.

Isso reduz bastante a superfície de ataque, mas ainda há pontos que
merecem atenção.

### Em escopo

- Vulnerabilidades no código em `src/` e em `index.html` que possam
  afetar quem visita o site.
- Falhas no fluxo do GitHub Actions (`.github/workflows/`) que geram a
  cópia de contingência em `dados/draws.jsonl`.
- Problemas na validação dos dados recebidos da fonte remota
  (`data/draws.jsonl`) que possam levar a execução indevida de conteúdo.
- Exposição involuntária de informação sensível em commits, issues ou
  pull requests.
- Dependências de terceiros declaradas no projeto (por exemplo,
  Astronomy Engine em `src/vendor`).

### Fora de escopo

- Sistemas da CAIXA ou das Loterias CAIXA.
- Serviços de terceiros usados pelo projeto (Open-Meteo, jsDelivr,
  GitHub Pages).
- Provedores de dados de origem (Mega-Sena Analyzer / mneves75).
- Ataques de engenharia social contra pessoas mantenedoras.
- Questões de disponibilidade ou desempenho sem impacto de segurança.

## Como relatar uma vulnerabilidade

**Não abra uma issue pública para relatar vulnerabilidades.**

Prefira um dos canais abaixo:

1. **GitHub Private Vulnerability Reporting** — na aba
   *Security* do repositório, use "Report a vulnerability".
   Esse é o canal recomendado.
2. Se o canal acima não estiver disponível, entre em contato pelo
   endereço indicado no rodapé do site
   https://mmillenaa.github.io/mega-predictor/, informando:
   - descrição do problema;
   - passos para reproduzir;
   - impacto potencial;
   - se possível, uma sugestão de correção.

Inclua apenas a informação necessária. Não envie dados pessoais de
terceiros nem conteúdo sensível.

## O que esperar

- **Confirmação de recebimento** em até 7 dias corridos.
- **Avaliação inicial** em até 14 dias corridos.
- **Atualizações** enquanto o caso estiver em análise.
- **Crédito** na divulgação, se você desejar ser reconhecido(a).

Prazos são estimativas de boa-fé; o projeto é mantido de forma
independente e recreativa, sem equipe dedicada.

## Divulgação responsável

Pedimos que você:

- não divulgue publicamente a vulnerabilidade antes de sua correção;
- não explore a falha além do mínimo necessário para demonstrá-la;
- não acesse dados de terceiros, não cause indisponibilidade e não
  comprometa a integridade do site ou dos dados.

Corrigida a falha, a divulgação pública é bem-vinda e será registrada
no histórico do repositório.

## Versões suportadas

O projeto é publicado diretamente da branch `main`. Não há releases
versionadas no momento. Apenas o estado atual da `main` recebe
correções de segurança.

## Boas práticas já adotadas

- Nenhum segredo ou chave de API é armazenado no frontend público.
- Os dados são validados quanto à sequência dos concursos, datas,
  dezenas distintas e contagens de apostas premiadas.
- O projeto não coleta dados pessoais nem utiliza analytics próprios.
- A consulta à fonte remota utiliza fallbacks (cópia publicada,
  espelho jsDelivr e última cópia validada no navegador).

## Agradecimento

Obrigada por ajudar a manter o Mega Predictor seguro para quem visita
o site e para quem contribui com o projeto.
