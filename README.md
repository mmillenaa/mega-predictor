# Mega-Sena — Observatório histórico

Projeto independente de consulta documental dos resultados da Mega-Sena, pronto para publicação como site estático no GitHub Pages. Não é uma ferramenta de previsão ou de apostas.

## Publicar

1. Crie um repositório GitHub próprio (não altere o repositório de terceiros que é a fonte).
2. Extraia o conteúdo deste pacote na **raiz** do seu repositório. O `index.html` deve estar na raiz; mantenha as pastas `src` e `assets`.
3. Faça o commit e push para a branch `main`.
4. Em **Settings → Pages → Build and deployment**, escolha **Deploy from a branch**, branch `main`, pasta `/(root)`, e salve.
5. Aguarde o GitHub publicar o endereço. O caminho relativo dos recursos funciona em `https://usuario.github.io/repositorio/`.

Não é necessário instalar dependências nem configurar um servidor. Antes da publicação, complete o responsável e contato do rodapé e verifique as condições de privacidade do provedor e da fonte, bem como termos/licenças aplicáveis.

## Atualização

A aplicação não inclui uma cópia da base de resultados. Ao abrir, ela consulta **o arquivo público JSONL remoto** do projeto [mneves75/megasena-analyser-webapp](https://github.com/mneves75/megasena-analyser-webapp). Uma nova consulta ocorre a cada 15 minutos numa aba visível ou pelo botão Atualizar resultados. O formato JSONL é apenas o formato de intercâmbio da fonte: não é necessário baixar ou importar arquivos manualmente.

A fonte remota pode estar atrasada ou indisponível. A aplicação não afirma que a CAIXA tenha publicado um concurso só porque ocorreu uma consulta. O horário da consulta e a data do último concurso recebido são mostrados separadamente. Se o provedor bloquear a consulta entre origens (CORS), a interface apresentará erro; não existe proxy ou backend neste pacote.

## Arquivos

- `index.html`: página, navegação e rodapé permanente.
- `src/style.css`: visual serifado e responsivo.
- `src/data.mjs`: consulta, validação e consolidação documental.
- `src/app.mjs`: filtros, tabelas, gráficos de contagens anuais e atualização.
- `assets/jacare.png`: emblema original pixel art, fundo transparente, 576 × 360.
- `assets/jacare.gif`: emblema animado; PNG estático para preferência de movimento reduzido.
- `assets/*.woff` e OFL: fontes incorporadas, Lora e Cormorant Garamond.
- `tests/data.test.mjs`: testes do processamento histórico.

Execute os testes com Node.js 20 ou posterior: `node --test tests/data.test.mjs`.

O código não integra uma API de modelo de IA. O arquivo `CLAUDE.md` documenta a arquitetura para manutenção com agentes de edição de código. Não adicione chaves de API ao frontend público.
