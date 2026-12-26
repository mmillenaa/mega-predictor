# Orientações de manutenção

- Projeto estático, sem build, sem dependências externas obrigatórias em tempo de execução além da consulta pública ao arquivo de resultados. O observatório usa Astronomy Engine 2.1.19 incluído em src/vendor (MIT) e consultas meteorológicas ao abrir o observatório celeste via Open-Meteo.
- Mantenha todos os caminhos de assets e módulos relativos ao diretório do projeto para compatibilidade com GitHub Pages.
- Mantenha o visual serifado (Lora/Cormorant), a marca original e a identidade independente.
- O rodapé deve aparecer em todas as abas. Não transformar termos ou privacidade em uma aba separada.
- A fonte é definida em `src/data.mjs`. Preserve a validação de datas, sequência de concursos, números e contagens. Não embuta credenciais, não exponha chaves no cliente público.
- Limite o conteúdo a documentação de resultados passados e contagens históricas. Não inferir capacidade preditiva nem identificar pessoas ganhadoras.
- Use `node --test tests/*.test.mjs` antes de alterar ou publicar.
- Preencha e revise os dados de responsabilidade e contato no rodapé antes de publicar.
