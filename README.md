# Portal institucional do Caminus

Este repositório publica a apresentação, os downloads e a documentação do Caminus em [caminus.jcem.pro](https://caminus.jcem.pro/). A demonstração do resolvedor tem domínio e instalação próprios. [Demonstração](https://d.caminus.jcem.pro/) · [Produto](https://github.com/CaminusURI/Caminus)

## De onde vêm a apresentação e a documentação

O build consulta os releases públicos estáveis de `CaminusURI/Caminus`. Para a tag `vX.Y.Z`, lê o asset anexado `caminus-docs-X.Y.Z.zip`. As tags são ordenadas numericamente. Rascunhos e pré-releases ficam fora do catálogo. Quando um release histórico carece do ZIP, o seletor apresenta a indisponibilidade e oferece o link da versão no GitHub.

A página inicial usa o título, o primeiro parágrafo de texto e a primeira lista introdutória do README contido no ZIP da versão documentada mais recente. Os links dos guias usam seus próprios títulos. Enquanto nenhum release possui documentação, a apresentação vem do campo de descrição do repositório oficial no GitHub. Se a descrição estiver vazia, a página oferece apenas navegação e downloads.

O pacote contém `VERSION` com `X.Y.Z`, `README.md`, `LICENSE.md`, `RCF.md` e as árvores Markdown `_i.rcf/` e `_i.caminus/docs/`. O gerador confere a origem dos downloads, o tamanho, o digest quando fornecido pelo GitHub, o identificador de versão, os nomes de arquivo, links internos e âncoras. Os Markdown são tratados como conteúdo, sem executar scripts ou HTML do pacote. Uma falha na API, no download ou na validação interrompe o build e preserva a publicação anterior.

A rota `/docs/` abre a versão documentada mais recente. Os links permanentes usam `/docs/vX.Y.Z/`. Cada versão tem árvore própria de leitura e o seletor preserva a página quando ela também existe na versão escolhida. Links a fontes externas ao pacote usam a tag correspondente no repositório principal. A consulta pública do estado do portal está em [catalogo.json](https://caminus.jcem.pro/catalogo.json).

## Reconstruir

Use Node.js 24, npm e GitHub CLI. Para a consulta de releases e downloads, autentique o GitHub CLI com acesso de leitura ao repositório público, por `gh auth login` ou `GH_TOKEN`. Na raiz deste checkout, execute:

```sh
npm ci --ignore-scripts
npm test
npm run build
```

Sirva `dist/` na raiz de um servidor estático. Por exemplo, `python -m http.server 8000 --directory dist` disponibiliza `http://localhost:8000/`. O build não precisa de um checkout do produto. O teste usa arquivos ZIP sintetizados em memória para conferir duas versões documentadas, uma versão sem documentação, o conteúdo das páginas, o isolamento das versões e a rejeição de pacotes inválidos.

## Publicar

Em **Settings → Pages**, selecione **GitHub Actions** e associe o domínio `caminus.jcem.pro`. O workflow `Publicar portal institucional` executa a suíte, gera `dist/` e envia exclusivamente esse diretório ao Pages. Push em `main` ou execução manual em **Actions → Publicar portal institucional → Run workflow** reconstrói o portal. O evento `repository_dispatch` do tipo `release-publicado` também aciona o build. Uma reconciliação horária consulta os releases oficiais e publica apenas quando o catálogo ou o conteúdo renderizado mudou. Ações do GitHub podem atrasar um agendamento. Para confirmação imediata após um novo release, use a execução manual.

A etapa de montagem usa `contents: read`. Apenas a implantação recebe `pages: write` e `id-token: write`. A manutenção editorial pertence ao release do produto. Neste consumidor ficam o renderizador, o tema, os recursos visuais e as verificações da entrega.
