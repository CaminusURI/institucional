import { repositorio, type Versao } from './catalogo.ts';

export const dominio = 'https://caminus.jcem.pro';
export const escapar = (v: string) => v.replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function pagina(titulo: string, descricao: string, caminho: string, corpo: string, licenca: string) {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapar(titulo)} Â· Caminus</title><meta name="description" content="${escapar(descricao)}">
<link rel="canonical" href="${dominio}${escapar(caminho)}"><link rel="icon" href="/assets/marca.png">
<link rel="stylesheet" href="/assets/site.css"></head><body>
<a class="skip" href="#conteudo">Pular para o conteÃºdo</a><div class="wrap">
<header><a class="wordmark" href="/"><i aria-hidden="true"></i>Caminus</a>
<nav aria-label="Principal"><a href="/#guias">DocumentaÃ§Ã£o</a><a href="/#downloads">Downloads</a><a href="${repositorio}">GitHub â†—</a></nav></header>
${corpo}
<footer class="foot"><span>Caminus Â· <a href="https://www.jeancarloem.com">JeanCarloEM</a></span>
<nav aria-label="RodapÃ©"><a href="${escapar(licenca)}">LicenÃ§a MPL 2.0</a><a href="${repositorio}/releases">Releases no GitHub â†—</a></nav></footer></div></body></html>`;
}

export const caminhoVersao = (tag: string) => '/docs/' + tag + '/';
export function licencaVersao(v: Versao) {
  return v.documentos ? caminhoVersao(v.tag) + 'licenca.html' : repositorio + '/blob/' + v.tag + '/LICENSE.md';
}

export function seletor(versoes: Versao[], atual: Versao, destino: (v: Versao) => string) {
  const itens = versoes.map(v => `<li><a href="${escapar(destino(v))}"${v.tag === atual.tag ? ' aria-current="page"' : ''}>${v.tag}${v.documentos ? '' : ' Â· sem pacote documental'}</a></li>`).join('');
  return `<details class="versoes"><summary>VersÃ£o ${atual.tag}</summary><ul>${itens}</ul></details>`;
}

export function inicio(versoes: Versao[]) {
  const documentada = versoes.find(v => v.documentos);
  const atual = documentada ?? versoes[0];
  const base = caminhoVersao(atual.tag);
  const links: [string, string, string][] = [
    ['uso/instalacao.html', 'Instalar e usar', 'Da extraÃ§Ã£o do pacote ao primeiro link.'],
    ['tecnica/arquitetura.html', 'Arquitetura e operaÃ§Ã£o', 'Entenda o resolvedor, os dados e o build.'],
    ['rcf/index.html', 'EspecificaÃ§Ã£o do Caminus', 'Consulte os contratos e critÃ©rios de aceite no RCF.']
  ];
  const guiaDisponivel = (path: string) => documentada?.documentos?.has(
    path === 'rcf/index.html' ? 'RCF.md' : '_i.caminus/docs/' + path.replace(/\.html$/, '.md'));
  const guias = documentada ? links.filter(([path]) => guiaDisponivel(path)).map(([path, nome, detalhe]) =>
    `<a href="${base + path}"><span><strong>${nome}</strong><small>${detalhe}</small></span><span aria-hidden="true">â†’</span></a>`).join('')
    : '<p>As versÃµes publicadas ainda nÃ£o oferecem um pacote de documentaÃ§Ã£o.</p>';
  const downloads = versoes.map(v => `<li><div><a href="${escapar(v.url)}">Caminus ${v.tag}</a><br>
<a href="${caminhoVersao(v.tag)}"><small>${v.documentos ? 'DocumentaÃ§Ã£o' : 'DocumentaÃ§Ã£o indisponÃ­vel'}</small></a></div>
<div class="actions">${v.arquivos.map(a => `<a class="button" href="${escapar(a.browser_download_url)}">Baixar ${escapar(a.name)} <small>(${a.size.toLocaleString('pt-BR')} bytes)</small></a>`).join('')}</div></li>`).join('');
  const desc = 'Publique links curtos no seu domÃ­nio. O Caminus encontra cada destino no navegador usando os arquivos da sua hospedagem estÃ¡tica.';
  return pagina('Links curtos no seu domÃ­nio', desc, '/', `<main id="conteudo">
<section class="hero"><div><h1>Links curtos no seu domÃ­nio.</h1>
<p>Guarde os destinos em arquivos do seu site. O Caminus lÃª o endereÃ§o curto e leva quem o abriu atÃ© a pÃ¡gina certa, direto no navegador.</p>
<div class="actions"><a class="button" href="${guiaDisponivel('uso/instalacao.html') ? base + 'uso/instalacao.html' : '#downloads'}">${guiaDisponivel('uso/instalacao.html') ? 'Instalar no meu site' : 'Baixar o Caminus'}</a><a href="https://d.caminus.jcem.pro/">Abrir a demonstraÃ§Ã£o â†—</a></div>
</div><figure><img src="/assets/paisagem.webp" width="852" height="626" alt="Placa de estrada com uma seta luminosa, ilustraÃ§Ã£o da interface do Caminus."></figure></section>
<section class="band"><h2>De onde vem o destino?</h2><div class="features"><div><h3>Uma pasta para cada nome</h3><p>Use caminhos que faÃ§am sentido para quem lÃª, como <code>/guia/inicio/</code>. O destino fica em um pequeno arquivo de texto nessa pasta.</p></div>
<div><h3>Um arquivo para vÃ¡rios cÃ³digos</h3><p>Para uma coleÃ§Ã£o de links, vÃ¡rios destinos podem compartilhar um arquivo compacto. O navegador calcula qual arquivo consultar e faz um Ãºnico pedido de dados.</p></div></div></section>
<section class="band" id="guias"><div><h2>DocumentaÃ§Ã£o</h2>${seletor(versoes, atual, v => caminhoVersao(v.tag))}</div><div class="guides">${guias}</div></section>
<section class="band" id="downloads"><div><h2>Downloads</h2><p>Pacotes para hospedagem estÃ¡tica.</p></div><ul class="downloads">${downloads}</ul></section>
</main>`, licencaVersao(atual));
}
