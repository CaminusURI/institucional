import { repositorio, type Versao } from './catalogo.ts';

import { resumo } from './markdown.ts';

export const dominio = 'https://caminus.jcem.pro';
export const escapar = (v: string) => v.replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function pagina(titulo: string, descricao: string, caminho: string, corpo: string, licenca: string) {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapar(titulo)} · Caminus</title><meta name="description" content="${escapar(descricao)}">
<link rel="canonical" href="${dominio}${escapar(caminho)}"><link rel="icon" href="/assets/marca.png">
<link rel="stylesheet" href="/assets/site.css"></head><body>
<a class="skip" href="#conteudo">Pular para o conteúdo</a><div class="wrap">
<header><a class="wordmark" href="/"><i aria-hidden="true"></i>Caminus</a>
<nav aria-label="Principal"><a href="/#guias">Documentação</a><a href="/#downloads">Downloads</a><a href="${repositorio}">GitHub ↗</a></nav></header>
${corpo}
<footer class="foot"><span>Caminus · <a href="${repositorio}">Repositório do produto</a></span>
<nav aria-label="Rodapé"><a href="${escapar(licenca)}">Licença</a><a href="${repositorio}/releases">Releases no GitHub ↗</a></nav></footer></div></body></html>`;
}

export const caminhoVersao = (tag: string) => '/docs/' + tag + '/';
export function licencaVersao(v: Versao) {
  return v.documentos ? caminhoVersao(v.tag) + 'licenca.html' : repositorio + '/blob/' + v.tag + '/LICENSE.md';
}

export function seletor(versoes: Versao[], atual: Versao, destino: (v: Versao) => string) {
  const itens = versoes.map(v => `<li><a href="${escapar(destino(v))}"${v.tag === atual.tag ? ' aria-current="page"' : ''}>${v.tag}${v.documentos ? '' : ' · sem pacote documental'}</a></li>`).join('');
  return `<details class="versoes"><summary>Versão ${atual.tag}</summary><ul>${itens}</ul></details>`;
}

export function inicio(versoes: Versao[], descricaoRepositorio: string) {
  const documentada = versoes.find(v => v.documentos);
  const atual = documentada ?? versoes[0];
  const base = caminhoVersao(atual.tag);
  const textos = documentada?.documentos;
  const apresentacao = textos ? resumo(textos.get('README.md')!) : {
    titulo: 'Caminus', descricao: descricaoRepositorio, recursos: []
  };
  const instalacao = textos?.has('_i.caminus/docs/uso/instalacao.md');
  const guias = [
    ['_i.caminus/docs/uso/instalacao.md', 'uso/instalacao.html'],
    ['_i.caminus/docs/tecnica/arquitetura.md', 'tecnica/arquitetura.html'],
    ['RCF.md', 'rcf/index.html']
  ].flatMap(([nome, caminho]) => {
    const fonte = textos?.get(nome);
    if (!fonte) return [];
    const { titulo } = resumo(fonte);
    return [`<a href="${base + caminho}"><strong>${escapar(titulo)}</strong><span aria-hidden="true">→</span></a>`];
  }).join('');
  const recursos = apresentacao.recursos.map(r => `<div>${r.nome ? '<h3>' + escapar(r.nome) + '</h3>' : ''}<p>${escapar(r.detalhe)}</p></div>`).join('');
  const atalhos = `<div><h3><a href="https://d.caminus.jcem.pro/">Demonstração ↗</a></h3></div>
<div><h3><a href="${versoes[0].url}">Release ${versoes[0].tag} ↗</a></h3></div>`;
  const downloads = versoes.map(v => `<li><div><a href="${escapar(v.url)}">Caminus ${v.tag}</a><br>
<a href="${caminhoVersao(v.tag)}"><small>${v.documentos ? 'Documentação' : 'Documentação indisponível'}</small></a></div>
<div class="actions">${v.arquivos.map(a => `<a class="button" href="${escapar(a.browser_download_url)}">Baixar ${escapar(a.name)} <small>(${a.size.toLocaleString('pt-BR')} bytes)</small></a>`).join('')}</div></li>`).join('');
  return pagina(apresentacao.titulo, apresentacao.descricao, '/', `<main id="conteudo">
<section class="hero"><div><h1>${escapar(apresentacao.titulo)}</h1>
${apresentacao.descricao ? '<p>' + escapar(apresentacao.descricao) + '</p>' : ''}
<div class="actions"><a class="button" href="${instalacao ? base + 'uso/instalacao.html' : '#downloads'}">${instalacao ? 'Instalar no meu site' : 'Baixar o Caminus'}</a><a href="https://d.caminus.jcem.pro/">Abrir a demonstração ↗</a></div>
</div><figure><img src="/assets/paisagem.webp" width="852" height="626" alt="Placa de estrada com uma seta luminosa."></figure></section>
<section class="band"><h2>${recursos ? 'Sobre o projeto' : 'Explorar o Caminus'}</h2><div class="features">${recursos || atalhos}</div></section>
<section class="band" id="guias"><div><h2>Documentação</h2>${seletor(versoes, atual, v => caminhoVersao(v.tag))}</div><div class="guides">${guias || '<p>As versões publicadas ainda não oferecem um pacote de documentação.</p>'}</div></section>
<section class="band" id="downloads"><div><h2>Downloads</h2></div><ul class="downloads">${downloads}</ul></section>
</main>`, licencaVersao(atual));
}
