import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { catalogar, repositorio } from './catalogo.ts';
import { inicio } from './pagina.ts';
import { montar } from './gerar.ts';

function pacote(tag, extra = {}) {
  const fontes = {
    VERSION: tag.slice(1) + '\n',
    'README.md': '# Caminus ' + tag + '\n\n[Instalar](_i.caminus/docs/uso/instalacao.md#passos)',
    'RCF.md': '# RCF\n\n[Perfil](_i.rcf/perfil.md)',
    'LICENSE.md': '# Licença',
    '_i.rcf/perfil.md': '# Perfil\n\n[Regra](../config.json)',
    '_i.caminus/docs/uso/instalacao.md': '# Instalação\n\n## Passos\n\nInstalação ' + tag,
    '_i.caminus/docs/tecnica/arquitetura.md': '# Arquitetura\n\n[Instalação](../uso/instalacao.md)',
    ...extra
  };
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(fontes).map(([k, v]) => [k, strToU8(v)]))));
}
function release(tag, bytes) {
  const nome = 'caminus-docs-' + tag.slice(1) + '.zip';
  return { tag_name: tag, html_url: repositorio + '/releases/tag/' + tag, draft: false, prerelease: false,
    assets: bytes ? [{ name: nome, size: bytes.length, state: 'uploaded', browser_download_url: repositorio + '/releases/download/' + tag + '/' + nome }] : [] };
}

test('mantém conteúdo, navegação e confirmação de origem por versão', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'portal-versoes-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const versoes = ['v1.0.0', 'v0.9.0', 'v0.10.0'];
  const releases = versoes.map((tag, i) => release(tag, i ? pacote(tag) : undefined));
  const baixados = [];
  const disponiveis = await catalogar(releases, async tag => { baixados.push(tag); return pacote(tag); });
  const catalogo = await montar(disponiveis, temp);
  assert.deepEqual(baixados, ['v0.9.0', 'v0.10.0']);
  assert.equal(catalogo.padrao, 'v0.10.0');
  const abrir = path => readFile(join(temp, path), 'utf8');
  assert.match(await abrir('docs/index.html'), /url=\/docs\/v0\.10\.0\//);
  const inicio = await abrir('index.html');
  assert.match(inicio, /d\.caminus\.jcem\.pro/);
  assert.ok(inicio.includes('Abrir a demonstração'));
  for (const tag of baixados) {
    const html = await abrir('docs/' + tag + '/index.html');
    assert.ok(html.includes('/docs/' + tag + '/uso/instalacao.html#passos'));
    assert.ok((await abrir('docs/' + tag + '/uso/instalacao.html')).includes('Instalação ' + tag));
    assert.ok((await abrir('docs/' + tag + '/rcf/perfil.html')).includes('/blob/' + tag + '/config.json'));
    assert.ok((await abrir('docs/' + tag + '/tecnica/arquitetura.html')).includes('/docs/v0.10.0/tecnica/arquitetura.html'));
  }
  assert.match(await abrir('docs/v1.0.0/index.html'), /Documentação indisponível/);
  assert.deepEqual((await readdir(temp)).sort(), ['assets', 'catalogo.json', 'docs', 'index.html']);
});

test('um catálogo histórico sem ZIP não busca documentos em branches', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'portal-legado-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const releases = [release('v0.1.0'), release('v0.2.0')];
  const versoes = await catalogar(releases, () => assert.fail('Tentou baixar documentação inexistente'));
  assert.equal((await montar(versoes, temp)).padrao, null);
  for (const { tag } of versoes) {
    const html = await readFile(join(temp, 'docs', tag, 'index.html'), 'utf8');
    assert.match(html, /Documentação indisponível/);
    assert.doesNotMatch(html, /\/main\//);
  }
});

test('recusa VERSION divergente, caminhos externos e origem de download alterada', async () => {
  const r = release('v0.3.0', pacote('v0.3.0'));
  await assert.rejects(catalogar([r], async () => pacote('v0.4.0')), /VERSION/);
  await assert.rejects(catalogar([r], async () => pacote('v0.3.0', { '../outro.md': '# Outro' })), /Caminho inválido/);
  const adulterado = { ...r, assets: [{ ...r.assets[0], browser_download_url: 'https://example.org/doc.zip' }] };
  await assert.rejects(catalogar([adulterado], () => assert.fail('Download indevido')), /Origem/);
});

test('a apresentação acompanha a descrição do repositório ou o README da versão documentada', async () => {
  const historicas = await catalogar([release('v0.2.0')]);
  assert.match(inicio(historicas, 'Primeira descrição'), /<p>Primeira descrição<\/p>/);
  const revisada = inicio(historicas, 'Nova descrição');
  assert.match(revisada, /<p>Nova descrição<\/p>/);
  assert.doesNotMatch(revisada, /Primeira descrição|Uma pasta para cada nome/);
  assert.ok(!inicio(historicas, '').includes('Nova descrição'));

  for (const variante of ['Inicial', 'Revisado']) {
    const fonte = '# Produto ' + variante + '\n\n[![Build](https://example.org/badge.svg)](https://example.org/)\n\nResumo ' +
      variante + ' & detalhes.\n\n- **Recurso ' + variante + '** detalhe da versão.\n\n## Uso\n\nOutro assunto.';
    const zip = pacote('v0.3.0', { 'README.md': fonte });
    const documentadas = await catalogar([release('v0.3.0', zip)], async () => zip);
    const html = inicio(documentadas, 'Descrição externa que não deve entrar');
    assert.ok(html.includes('<h1>Produto ' + variante + '</h1>'));
    assert.ok(html.includes('<p>Resumo ' + variante + ' &amp; detalhes.</p>'));
    assert.ok(html.includes('<h3>Recurso ' + variante + '</h3><p>detalhe da versão.</p>'));
    assert.doesNotMatch(html, /Descrição externa|Outro assunto/);
  }
});
