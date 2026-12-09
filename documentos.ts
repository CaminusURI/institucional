import { posix } from 'node:path';
import Slugger from 'github-slugger';
import MarkdownIt from 'markdown-it';
import { repositorio, type Versao } from './catalogo.ts';
import { caminhoVersao, escapar, licencaVersao, pagina, seletor } from './pagina.ts';

const md = new MarkdownIt({ html: false });
md.renderer.rules.table_open = () => '<div class="table-scroll"><table>';
md.renderer.rules.table_close = () => '</table></div>';

function mapear(nome: string): [string, string] {
  if (nome === 'README.md') return ['index.html', 'Projeto'];
  if (nome === 'LICENSE.md') return ['licenca.html', 'Projeto'];
  if (nome === 'RCF.md') return ['rcf/index.html', 'RCF'];
  if (nome.startsWith('_i.rcf/')) return ['rcf/' + nome.slice(7, -3) + '.html', 'RCF'];
  const caminho = nome.slice('_i.caminus/docs/'.length, -3) + '.html';
  return [caminho, caminho.startsWith('uso/') ? 'Uso' : caminho.startsWith('tecnica/') ? 'Técnica' : 'Projeto'];
}

export function paginasDosDocumentos(v: Versao, versoes: Versao[]): Map<string, string> {
  const base = caminhoVersao(v.tag);
  const saidas = new Map<string, string>();
  if (!v.documentos) {
    const corpo = `<main class="layout" id="conteudo"><aside>${seletor(versoes, v, outra => caminhoVersao(outra.tag))}</aside>
<article class="article"><h1>Documentação indisponível</h1><p>O release ${v.tag} não publicou um pacote documental.</p><p><a href="${v.url}">Consultar o release no GitHub ↗</a></p></article></main>`;
    saidas.set(base + 'index.html', pagina('Documentação ' + v.tag, 'Disponibilidade da documentação do Caminus.', base, corpo, licencaVersao(v)));
    return saidas;
  }
  const docs = new Map([...v.documentos].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([nome, conteudo]) => {
    const [caminho, grupo] = mapear(nome);
    // O README pode trazer a marca decorativa inline no primeiro título.
    const texto = conteudo.replace(/^#\s+<img\b[^>\n]*>\s+/i, '# ');
    const tokens = md.parse(texto, {});
    const slug = new Slugger();
    const ids = new Set<string>();
    let titulo = '';
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'heading_open') continue;
      const nomeTitulo = tokens[i + 1].children?.filter(t => t.type === 'text' || t.type === 'code_inline').map(t => t.content).join('') ?? '';
      const id = slug.slug(nomeTitulo);
      ids.add(id);
      tokens[i].attrSet('id', id);
      if (tokens[i].tag === 'h1' && !titulo) titulo = nomeTitulo;
    }
    if (!titulo) throw Error('Título principal ausente em ' + nome);
    return [nome, { nome, caminho, grupo, tokens, ids, titulo }] as const;
  }));
  const saidasNormalizadas = new Set<string>();
  for (const doc of docs.values()) {
    if (saidasNormalizadas.has(doc.caminho.toLowerCase())) throw Error('Página repetida: ' + doc.caminho);
    saidasNormalizadas.add(doc.caminho.toLowerCase());
    for (const bloco of doc.tokens) for (const item of bloco.children ?? []) {
      if (item.type !== 'link_open' && item.type !== 'image') continue;
      const attr = item.type === 'image' ? 'src' : 'href';
      let href = item.attrGet(attr) ?? '';
      const githubMain = repositorio + '/blob/main/';
      const fonteRaiz = href.startsWith(githubMain);
      if (fonteRaiz) href = href.slice(githubMain.length);
      else if (/^(?:https?:\/\/|mailto:)/i.test(href)) continue;
      if (/^\/|^[a-z][a-z0-9+.-]*:/i.test(href)) throw Error('Endereço inesperado em ' + doc.nome + ': ' + href);
      const [nome, ancora] = href.split('#');
      const alvo = nome ? posix.normalize(posix.join(fonteRaiz ? '.' : posix.dirname(doc.nome), decodeURIComponent(nome))) : doc.nome;
      if (alvo === '..' || alvo.startsWith('../') || alvo.includes('\\')) throw Error('Caminho fora da documentação: ' + href);
      const outro = docs.get(alvo);
      if (outro && ancora && !outro.ids.has(decodeURIComponent(ancora))) throw Error('Âncora ausente em ' + doc.nome + ': ' + href);
      if (!outro && (alvo.startsWith('_i.rcf/') || alvo.startsWith('_i.caminus/docs/')) && alvo.endsWith('.md')) throw Error('Documento ausente no ZIP: ' + alvo);
      const externo = item.type === 'image' ? 'https://raw.githubusercontent.com/CaminusURI/Caminus/' + v.tag + '/' : repositorio + '/blob/' + v.tag + '/';
      const link = outro ? (nome ? base + outro.caminho : '') :
        alvo === '_i.caminus/site/marca.png' ? '/assets/marca.png' : externo + alvo.split('/').map(encodeURIComponent).join('/');
      item.attrSet(attr, link + (ancora ? '#' + ancora : ''));
    }
    const caminho = base + doc.caminho;
    const versao = seletor(versoes, v, outra => caminhoVersao(outra.tag) + (outra.documentos?.has(doc.nome) ? doc.caminho : ''));
    const nav = ['Projeto', 'Uso', 'Técnica', 'RCF'].map(grupo => {
      const links = [...docs.values()].filter(d => d.grupo === grupo).map(d =>
        `<a href="${escapar(base + d.caminho)}"${d === doc ? ' aria-current="page"' : ''}>${escapar(d.titulo)}</a>`).join('');
      return links ? `<details${grupo === doc.grupo ? ' open' : ''}><summary>${grupo}</summary><nav aria-label="${grupo}">${links}</nav></details>` : '';
    }).join('');
    const corpo = `<main class="layout" id="conteudo"><aside aria-label="Documentação"><strong>Documentação</strong>${versao}${nav}</aside><article class="article">${md.renderer.render(doc.tokens, md.options, {})}</article></main>`;
    saidas.set(caminho, pagina(doc.titulo, doc.titulo + ' · ' + v.tag, caminho, corpo, licencaVersao(v)));
  }
  return saidas;
}
