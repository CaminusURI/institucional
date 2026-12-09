import MarkdownIt from 'markdown-it';

export const md = new MarkdownIt({ html: false });
md.renderer.rules.table_open = () => '<div class="table-scroll"><table>';
md.renderer.rules.table_close = () => '</table></div>';

export function analisar(conteudo: string) {
  return md.parse(conteudo.replace(/^#\s+<img\b[^>\n]*>\s+/i, '# '), {});
}

type Tokens = ReturnType<typeof analisar>;
function texto(itens: Tokens) {
  return itens.map(t => t.type === 'text' || t.type === 'code_inline' ? t.content :
    t.type === 'softbreak' || t.type === 'hardbreak' ? ' ' : '').join('').trim();
}

/** Extrai texto exibível do H1, do primeiro parágrafo e da primeira lista introdutória. */
export function resumo(conteudo: string) {
  const tokens = analisar(conteudo);
  let titulo = '', descricao = '';
  const recursos: { nome: string; detalhe: string }[] = [];
  let lista = false;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'heading_open') {
      if (titulo) break;
      if (t.tag === 'h1') titulo = texto(tokens[i + 1].children ?? []);
    }
    if (t.type === 'bullet_list_open' && t.level === 0) lista = true;
    if (t.type === 'bullet_list_close' && t.level === 0) break;
    if (t.type !== 'paragraph_open') continue;
    const itens = (tokens[i + 1].children ?? []).filter(parte => parte.type !== 'text' || parte.content.length > 0);
    if (itens.some(parte => parte.type === 'image')) continue;
    if (t.level === 0 && !descricao) descricao = texto(itens);
    if (lista && t.level === 2) {
      const fim = itens.findIndex(parte => parte.type === 'strong_close');
      if (itens[0]?.type === 'strong_open' && fim > 0) {
        recursos.push({ nome: texto(itens.slice(1, fim)), detalhe: texto(itens.slice(fim + 1)) });
      } else if (texto(itens)) recursos.push({ nome: '', detalhe: texto(itens) });
    }
  }
  return { titulo, descricao, recursos };
}
