import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as sass from 'sass';
import { catalogar, descricaoOficial, releasesOficiais, type Versao } from './catalogo.ts';
import { paginasDosDocumentos } from './documentos.ts';
import { caminhoVersao, dominio, inicio } from './pagina.ts';

const raiz = fileURLToPath(new URL('.', import.meta.url));

export async function montar(versoes: Versao[], destino: string, descricaoRepositorio = '') {
  const paginas = new Map<string, string>([['/index.html', inicio(versoes, descricaoRepositorio)]]);
  const caminho = caminhoVersao((versoes.find(v => v.documentos) ?? versoes[0]).tag);
  paginas.set('/docs/index.html', `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta http-equiv="refresh" content="0;url=${caminho}"><link rel="canonical" href="${dominio + caminho}">
<title>Documentação · Caminus</title><p><a href="${caminho}">Abrir a documentação do Caminus</a></p></html>`);
  for (const v of versoes) {
    for (const [arquivo, html] of paginasDosDocumentos(v, versoes)) paginas.set(arquivo, html);
  }
  const css = sass.compile(join(raiz, 'site.scss'), { style: 'compressed' }).css;
  const assinatura = createHash('sha256');
  const assets = ['marca.png', 'paisagem.webp'];
  await mkdir(join(destino, 'assets'), { recursive: true });
  for (const nome of assets) {
    const fonte = join(raiz, nome);
    assinatura.update(await readFile(fonte));
    await copyFile(fonte, join(destino, 'assets', nome));
  }
  for (const [arquivo, html] of paginas) {
    const local = join(destino, arquivo.slice(1));
    await mkdir(dirname(local), { recursive: true });
    await writeFile(local, html, { flag: 'wx' });
    assinatura.update(arquivo).update(html);
  }
  await writeFile(join(destino, 'assets/site.css'), css);
  assinatura.update(css);
  const catalogo = {
    padrao: versoes.find(v => v.documentos)?.tag ?? null,
    versoes: versoes.map(v => ({ versao: v.tag, documentacao: !!v.documentos, url: v.url })),
    sha256: assinatura.digest('hex')
  };
  await writeFile(join(destino, 'catalogo.json'), JSON.stringify(catalogo) + '\n');
  return catalogo;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const versoes = await catalogar(await releasesOficiais());
  const trabalho = await mkdtemp(join(raiz, '.portal-'));
  const estagio = join(trabalho, 'publico');
  const anterior = join(trabalho, 'anterior');
  const destino = join(raiz, 'dist');
  try {
    const descricao = versoes.some(v => v.documentos) ? '' : await descricaoOficial();
    const catalogo = await montar(versoes, estagio, descricao);
    let preservado = false;
    try { await rename(destino, anterior); preservado = true; }
    catch (erro) { if (erro.code !== 'ENOENT') throw erro; }
    try { await rename(estagio, destino); }
    catch (erro) { if (preservado) await rename(anterior, destino); throw erro; }
    console.log('Versões oficiais:', catalogo.versoes.length, '| Documentação padrão:', catalogo.padrao ?? 'indisponível');
  } finally {
    await rm(trabalho, { recursive: true, force: true });
  }
}
