import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { unzipSync } from 'fflate';

const exec = promisify(execFile);
export const repositorio = 'https://github.com/CaminusURI/Caminus';
export const identificador = 'CaminusURI/Caminus';
const limiteZip = 8 * 1024 * 1024;
type Asset = { name: string; size: number; state: string; browser_download_url: string; digest?: string };
export type Release = { tag_name: string; html_url: string; draft: boolean; prerelease: boolean; assets: Asset[] };
export type Versao = {
  tag: string; url: string; arquivos: Asset[]; pacote?: Asset; documentos?: Map<string, string>;
};

export async function descricaoOficial(): Promise<string> {
  const { stdout } = await exec('gh', ['api', 'repos/' + identificador], { encoding: 'utf8' });
  const dados = JSON.parse(stdout);
  if (dados.html_url !== repositorio) throw Error('Origem dos metadados do projeto inválida.');
  if (dados.description !== null && typeof dados.description !== 'string') throw Error('Descrição do projeto inválida.');
  return dados.description?.trim() ?? '';
}

export async function releasesOficiais(): Promise<Release[]> {
  const { stdout } = await exec('gh', ['api', '--paginate', '--slurp', 'repos/' + identificador + '/releases'],
    { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  return JSON.parse(stdout).flat();
}

export async function baixar(tag: string, pacote: Asset): Promise<Buffer> {
  const temp = await mkdtemp(join(tmpdir(), 'caminus-docs-'));
  try {
    const destino = join(temp, 'docs.zip');
    await exec('gh', ['release', 'download', tag, '--repo', identificador, '--pattern', pacote.name, '--output', destino]);
    const bytes = await readFile(destino);
    if (bytes.length !== pacote.size) throw Error('Tamanho do ZIP diverge do release ' + tag);
    if (pacote.digest && pacote.digest !== 'sha256:' + createHash('sha256').update(bytes).digest('hex')) {
      throw Error('Digest do ZIP diverge do release ' + tag);
    }
    return bytes;
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

function abrirPacote(bytes: Uint8Array, tag: string): Map<string, string> {
  if (bytes.length > limiteZip) throw Error('ZIP excede 8 MiB.');
  let total = 0;
  const nomes = new Set<string>();
  const arquivos = unzipSync(bytes, { filter(entrada) {
    const nome = entrada.name;
    if (!/^[A-Za-z0-9_./-]+$/.test(nome) || nome.startsWith('/') ||
        nome.replace(/\/$/, '').split('/').some(p => !p || p === '.' || p === '..')) {
      throw Error('Caminho inválido no ZIP.');
    }
    if (nome.endsWith('/')) return false;
    const permitido = /^(VERSION|README\.md|RCF\.md|LICENSE\.md)$/.test(nome) ||
      /^(?:_i\.rcf\/|_i\.caminus\/docs\/).+\.md$/.test(nome);
    if (!permitido || nomes.has(nome.toLowerCase())) throw Error('Entrada inesperada ou repetida no ZIP: ' + nome);
    nomes.add(nome.toLowerCase());
    total += entrada.originalSize;
    if (nomes.size > 4096 || total > 32 * 1024 * 1024 || entrada.originalSize > 2 * 1024 * 1024) {
      throw Error('Documentação excede o orçamento de leitura.');
    }
    return true;
  }});
  const documentos = new Map<string, string>();
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  for (const [nome, conteudo] of Object.entries(arquivos)) documentos.set(nome, utf8.decode(conteudo));
  if (documentos.get('VERSION')?.trim() !== tag.slice(1)) throw Error('VERSION incompatível com ' + tag);
  documentos.delete('VERSION');
  for (const nome of ['README.md', 'RCF.md', 'LICENSE.md']) {
    if (!documentos.get(nome)?.trim()) throw Error('Documento obrigatório ausente: ' + nome);
  }
  for (const pasta of ['_i.caminus/docs/', '_i.rcf/']) {
    if (![...documentos.keys()].some(nome => nome.startsWith(pasta))) throw Error('Pasta documental ausente: ' + pasta);
  }
  return documentos;
}

export async function catalogar(releases: Release[], obter = baixar): Promise<Versao[]> {
  const versoes: Versao[] = [];
  for (const r of releases) {
    if (r.draft || r.prerelease || !/^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(r.tag_name)) continue;
    const tag = r.tag_name;
    if (r.html_url !== repositorio + '/releases/tag/' + tag || versoes.some(v => v.tag === tag)) {
      throw Error('Release de origem inválida ou repetida: ' + tag);
    }
    const arquivos = r.assets.filter(a => a.state === 'uploaded');
    for (const asset of arquivos) {
      if (asset.browser_download_url !== repositorio + '/releases/download/' + tag + '/' + encodeURIComponent(asset.name)) {
        throw Error('Origem de download inesperada.');
      }
    }
    const pacote = arquivos.find(a => a.name === 'caminus-docs-' + tag.slice(1) + '.zip');
    if (pacote && (!Number.isSafeInteger(pacote.size) || pacote.size < 1 || pacote.size > limiteZip)) {
      throw Error('Tamanho de ZIP inválido em ' + tag);
    }
    const documentos = pacote ? abrirPacote(await obter(tag, pacote), tag) : undefined;
    versoes.push({ tag, url: r.html_url, arquivos, pacote, documentos });
  }
  if (!versoes.length) throw Error('O catálogo oficial não contém releases estáveis.');
  return versoes.sort((a, b) => {
    const direita = b.tag.slice(1).split('.').map(BigInt);
    const esquerda = a.tag.slice(1).split('.').map(BigInt);
    for (let i = 0; i < 3; i++) {
      if (direita[i] !== esquerda[i]) return direita[i] > esquerda[i] ? 1 : -1;
    }
    return 0;
  });
}
