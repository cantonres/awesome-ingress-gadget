import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dataPath = path.join(root, 'data', 'projects.json');

const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const categories = data.categories;

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll("'", '&#39;');
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function localized(value, zh, lang) {
  return lang === 'zh' && zh ? zh : value;
}

function catTitle(category, lang) {
  return localized(category.title, category.title_zh, lang);
}

function itemDescription(item, lang) {
  return localized(item.description, item.description_zh, lang);
}

function linkLabel(link, lang) {
  return localized(link.label, link.label_zh, lang);
}

function checkImages() {
  let missing = 0;
  for (const category of categories) {
    for (const item of category.items) {
      if (!item.image) continue;
      const imagePath = path.join(root, item.image);
      if (!fs.existsSync(imagePath)) {
        console.warn(`  [warn] missing image: ${item.image} (${item.name})`);
        missing++;
      }
    }
  }
  return missing;
}

function stageAssets() {
  const destDir = path.join(root, 'docs', 'assets');
  fs.mkdirSync(destDir, { recursive: true });
  const needed = new Set();
  let copied = 0;
  for (const category of categories) {
    for (const item of category.items) {
      if (!item.image) continue;
      const file = path.basename(item.image);
      needed.add(file);
      const src = path.join(root, item.image);
      if (!fs.existsSync(src)) continue;
      fs.copyFileSync(src, path.join(destDir, file));
      copied++;
    }
  }
  let removed = 0;
  for (const file of fs.readdirSync(destDir)) {
    if (!needed.has(file)) {
      fs.unlinkSync(path.join(destDir, file));
      removed++;
    }
  }
  return { copied, removed };
}

const T = {
  en: {
    nav: '[English](README.md) | [中文](README_zh.md)',
    generated: 'This file is generated from `data/projects.json` by `scripts/build.mjs`. Do not edit it directly. See [contributing.md](contributing.md) to add a project.',
    contents: 'Contents',
    project: 'project',
    projects: 'projects',
    maintained: 'maintained by',
    tags: 'Tags',
    links: 'Links',
    website: 'Website',
    added: 'added',
    updated: 'updated',
    license: 'License',
    licenseText: 'MIT. See [LICENSE](LICENSE).',
    disclaimer: 'Fan-made and community-maintained. Not affiliated with Niantic, Inc. Ingress is a registered trademark of Niantic, Inc.'
  },
  zh: {
    nav: '[English](README.md) | [中文](README_zh.md)',
    generated: '本文件由 `scripts/build.mjs` 从 `data/projects.json` 生成，请勿直接编辑。添加项目请参阅 [contributing.md](contributing.md)。',
    contents: '目录',
    project: '个项目',
    projects: '个项目',
    maintained: '维护者',
    tags: '标签',
    links: '链接',
    website: '网站',
    added: '收录于',
    updated: '更新于',
    license: '许可',
    licenseText: 'MIT。详见 [LICENSE](LICENSE)。',
    disclaimer: '粉丝自发维护，与 Niantic, Inc. 无官方关联。Ingress 是 Niantic, Inc. 的注册商标。'
  }
};

function renderEntryMarkdown(item, lang) {
  const t = T[lang];
  const lines = [];
  const badges = item.maintainedBy ? ` *(${t.maintained} [${item.maintainedBy}](https://github.com/${item.maintainedBy}))*` : '';
  lines.push(`### [${item.name}](${item.url})${badges}`);
  lines.push('');
  lines.push(`![${item.name}](${item.image})`);
  lines.push('');
  lines.push(itemDescription(item, lang));
  lines.push('');
  if (item.tags && item.tags.length) {
    lines.push(`**${t.tags}:** ${item.tags.map((tag) => `\`${tag}\``).join(' · ')}`);
    lines.push('');
  }
  const links = item.links && item.links.length
    ? item.links.map((link) => `[${linkLabel(link, lang)}](${link.url})`).join(' · ')
    : `[${t.website}](${item.url})`;
  lines.push(`**${t.links}:** ${links}`);
  lines.push('');
  const dates = [`${t.added} ${item.added}`];
  if (item.updated) dates.push(`${t.updated} ${item.updated}`);
  lines.push(`<sub>${dates.join(' · ')}</sub>`);
  lines.push('');
  return lines.join('\n');
}

function buildReadme(lang) {
  const t = T[lang];
  const name = lang === 'zh' ? 'Awesome Ingress Gadget（中文）' : data.meta.name;
  const desc = lang === 'zh' ? data.meta.description_zh : data.meta.description;
  const lines = [];
  lines.push(`# ${name}`);
  lines.push('');
  lines.push(desc);
  lines.push('');
  lines.push(t.nav);
  lines.push('');
  lines.push(`> ${t.generated}`);
  lines.push('');
  lines.push(`## ${t.contents}`);
  lines.push('');
  for (const category of categories) {
    lines.push(`- [${catTitle(category, lang)}](#${slugify(catTitle(category, lang))})`);
  }
  lines.push('');
  lines.push('---');
  lines.push('');
  for (const category of categories) {
    const title = catTitle(category, lang);
    lines.push(`## ${title}`);
    lines.push('');
    lines.push(`_${category.items.length} ${category.items.length === 1 ? t.project : t.projects}_`);
    lines.push('');
    for (const item of category.items) {
      lines.push(renderEntryMarkdown(item, lang));
    }
  }
  lines.push(`## ${t.license}`);
  lines.push('');
  lines.push(t.licenseText);
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push(`_${t.disclaimer}_`);
  lines.push('');
  return lines.join('\n');
}

function biAttr(en, zh) {
  const zhValue = zh || en;
  return `data-en="${escapeAttr(en)}" data-zh="${escapeAttr(zhValue)}"`;
}

function buildCardHtml(item) {
  const parts = [];
  const searchTerms = [item.name, item.description, item.description_zh, ...(item.tags || [])]
    .filter(Boolean).join(' ').toLowerCase();
  parts.push(`<article class="card" data-search="${escapeAttr(searchTerms)}">`);
  parts.push(`  <img class="card-img" src="assets/${escapeAttr(path.basename(item.image))}" alt="${escapeAttr(item.name)}" loading="lazy">`);
  parts.push('  <div class="card-body">');
  parts.push('    <div class="card-head">');
  parts.push(`      <h3><a href="${escapeAttr(item.url)}" target="_blank" rel="noopener">${escapeHtml(item.name)}</a></h3>`);
  if (item.maintainedBy) {
    parts.push(`      <span class="badge-own" ${biAttr('Maintained by ' + item.maintainedBy, '由 ' + item.maintainedBy + ' 维护')}>${escapeHtml('by ' + item.maintainedBy)}</span>`);
  }
  parts.push('    </div>');
  const links = item.links && item.links.length ? item.links : [{ label: 'Website', label_zh: '网站', url: item.url }];
  parts.push('    <div class="card-links">' + links.map((link) => {
    const label = linkLabel(link, 'en');
    const labelZh = linkLabel(link, 'zh');
    return `<a href="${escapeAttr(link.url)}" target="_blank" rel="noopener"><span ${biAttr(label, labelZh)}>${escapeHtml(label)}</span> ↗</a>`;
  }).join('') + '</div>');
  parts.push(`    <p class="card-desc" ${biAttr(item.description, item.description_zh)}>${escapeHtml(item.description)}</p>`);
  if (item.tags && item.tags.length) {
    parts.push('    <div class="card-tags">' + item.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join('') + '</div>');
  }
  const dates = `${item.added}` + (item.updated ? ` · ${item.updated}` : '');
  parts.push(`    <div class="card-meta"><span ${biAttr('added ' + dates, '收录于 ' + dates)}>added ${dates}</span></div>`);
  parts.push('  </div>');
  parts.push('</article>');
  return parts.join('\n');
}

function buildContentHtml() {
  const lines = [];
  for (const category of categories) {
    const id = slugify(category.title);
    const count = category.items.length;
    lines.push(`<section class="category" id="${id}">`);
    lines.push(`  <div class="category-head"><h2 ${biAttr(category.title, category.title_zh)}>${escapeHtml(category.title)}</h2><span class="count">${count}</span></div>`);
    lines.push('  <div class="cards">');
    for (const item of category.items) {
      lines.push(buildCardHtml(item));
    }
    lines.push('  </div>');
    lines.push('</section>');
  }
  return lines.join('\n');
}

function buildTocHtml() {
  return categories
    .map((category) => {
      const id = slugify(category.title);
      return `<a href="#${id}" data-section="${id}" ${biAttr(category.title, category.title_zh)}>${escapeHtml(category.title)}</a>`;
    })
    .join('\n        ');
}

function buildHtml() {
  const toc = buildTocHtml();
  const content = buildContentHtml();
  const total = categories.reduce((sum, category) => sum + category.items.length, 0);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(data.meta.name)}</title>
<style>
:root{--bg:#ffffff;--fg:#1f2328;--muted:#59636e;--border:#d1d9e0;--accent:#0969da;--surface:#f6f8fa;--tag-bg:#ddf4ff;--tag-fg:#0969da;--own-bg:#fff8c5;--own-fg:#7d4e00}
*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;color:var(--fg);background:var(--bg);line-height:1.5;font-size:14px}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.layout{display:grid;grid-template-columns:260px minmax(0,1fr);max-width:1200px;margin:0 auto;gap:32px;padding:32px 24px}
.sidebar{position:sticky;top:32px;align-self:start}
.brand{font-size:18px;font-weight:600;margin:0 0 4px}
.tagline{font-size:13px;color:var(--muted);margin:0 0 16px}
.lang-switch{display:inline-flex;border:1px solid var(--border);border-radius:6px;overflow:hidden;margin-bottom:16px}
.lang-switch button{border:none;background:var(--bg);color:var(--muted);font-size:12px;padding:4px 12px;cursor:pointer;font-family:inherit}
.lang-switch button.active{background:var(--accent);color:#fff}
.search{width:100%;padding:8px 11px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--bg);color:var(--fg);margin-bottom:20px}
.search:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 2px rgba(9,105,218,.15)}
.toc-title{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin:0 0 8px}
.toc{display:flex;flex-direction:column;gap:2px}
.toc a{padding:5px 8px;border-radius:6px;color:var(--fg);font-size:13px}
.toc a:hover{background:var(--surface);text-decoration:none}
.disclaimer{margin-top:24px;padding-top:16px;border-top:1px solid var(--border);font-size:11px;color:var(--muted);line-height:1.6}
.content-header{border-bottom:1px solid var(--border);padding-bottom:16px;margin-bottom:24px}
.content-header h1{font-size:24px;margin:0 0 6px}
.content-header p{color:var(--muted);margin:0}
.category{margin-bottom:36px;scroll-margin-top:24px}
.category-head{display:flex;align-items:center;gap:10px;margin-bottom:14px}
.category-head h2{font-size:17px;margin:0;font-weight:600}
.count{background:var(--surface);border:1px solid var(--border);border-radius:20px;padding:1px 9px;font-size:12px;color:var(--muted)}
.cards{display:flex;flex-direction:column;gap:12px}
.card{display:grid;grid-template-columns:64px minmax(0,1fr);gap:16px;padding:16px;border:1px solid var(--border);border-radius:10px;background:var(--bg)}
.card:hover{border-color:var(--accent);text-decoration:none}
.card-img{width:64px;height:64px;border-radius:8px;object-fit:cover;background:var(--surface)}
.card-body{min-width:0}
.card-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:2px}
.card-head h3{font-size:15px;margin:0}
.badge-own{background:var(--own-bg);color:var(--own-fg);border-radius:20px;padding:1px 8px;font-size:11px}
.card-links{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;margin-bottom:6px}
.card-desc{font-size:13px;color:var(--muted);margin:0 0 10px}
.card-tags{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.tag{background:var(--tag-bg);color:var(--tag-fg);border-radius:20px;padding:2px 9px;font-size:11px}
.card-meta{font-size:11px;color:var(--muted)}
.empty{display:none;padding:40px;text-align:center;color:var(--muted)}
.card.hidden,.category.hidden{display:none}
@media(max-width:760px){.layout{grid-template-columns:1fr;gap:20px;padding:20px 16px}.sidebar{position:static}.toc{flex-direction:row;flex-wrap:wrap}.card{grid-template-columns:48px minmax(0,1fr);gap:12px}.card-img{width:48px;height:48px}}
</style>
</head>
<body>
<div class="layout">
  <aside class="sidebar">
    <h1 class="brand">${escapeHtml(data.meta.name)}</h1>
    <p class="tagline" ${biAttr(data.meta.description, data.meta.description_zh)}>${escapeHtml(data.meta.description)}</p>
    <div class="lang-switch">
      <button type="button" data-lang="en">English</button>
      <button type="button" data-lang="zh">中文</button>
    </div>
    <input id="search" class="search" type="search" data-ph-en="Search ${total} projects…" data-ph-zh="搜索 ${total} 个项目…" placeholder="Search ${total} projects…" aria-label="Search">
    <p class="toc-title" ${biAttr('Contents', '目录')}>Contents</p>
    <nav class="toc">
        ${toc}
    </nav>
    <div class="disclaimer">
      <span ${biAttr('Fan-made and community-maintained. Not affiliated with Niantic, Inc. Ingress is a registered trademark of Niantic, Inc.', '粉丝自发维护，与 Niantic, Inc. 无官方关联。Ingress 是 Niantic, Inc. 的注册商标。')}>Fan-made and community-maintained. Not affiliated with Niantic, Inc. Ingress is a registered trademark of Niantic, Inc.</span>
      <br><br>
      <a href="https://github.com/cantonres/awesome-ingress-gadget" target="_blank" rel="noopener"><span ${biAttr('Source on GitHub', 'GitHub 仓库')}>Source on GitHub</span> ↗</a>
    </div>
  </aside>
  <main>
    <div class="content-header">
      <h1 ${biAttr('Projects', '项目')}>Projects</h1>
      <p ${biAttr(total + ' curated projects across ' + categories.length + ' categories.', '共 ' + total + ' 个项目，' + categories.length + ' 个分类。')}>${total} curated projects across ${categories.length} categories.</p>
    </div>
    ${content}
    <div class="empty" id="empty" ${biAttr('No projects match your search.', '没有匹配的项目。')}>No projects match your search.</div>
  </main>
</div>
<script>
(function(){
  var nodes = document.querySelectorAll('[data-en][data-zh]');
  var buttons = document.querySelectorAll('.lang-switch button');
  var input = document.getElementById('search');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  var sections = Array.prototype.slice.call(document.querySelectorAll('.category'));
  var empty = document.getElementById('empty');

  function parseHash(){
    var h = (location.hash || '').replace(/^#/, '');
    var params = {};
    h.split('&').forEach(function(part){
      var idx = part.indexOf('=');
      if(idx > -1) params[decodeURIComponent(part.slice(0,idx))] = decodeURIComponent(part.slice(idx+1));
    });
    return params;
  }

  function writeHash(lang, section){
    var parts = ['lang=' + lang];
    if(section) parts.push('section=' + section);
    var next = '#' + parts.join('&');
    if(location.hash !== next){
      history.replaceState(null, '', next);
    }
  }

  function setLang(lang, updateHash){
    if(lang !== 'zh' && lang !== 'en') lang = 'en';
    document.documentElement.lang = (lang === 'zh' ? 'zh-CN' : 'en');
    nodes.forEach(function(node){
      node.textContent = node.getAttribute('data-' + lang);
    });
    buttons.forEach(function(button){
      button.classList.toggle('active', button.getAttribute('data-lang') === lang);
    });
    input.placeholder = input.getAttribute('data-ph-' + lang);
    filter();
    var section = parseHash().section;
    if(updateHash) writeHash(lang, section);
  }

  function filter(){
    var q = input.value.trim().toLowerCase();
    var terms = q ? q.split(/\\s+/) : [];
    cards.forEach(function(card){
      var hay = card.getAttribute('data-search') || '';
      var show = terms.every(function(t){ return hay.indexOf(t) !== -1; });
      card.classList.toggle('hidden', !show);
    });
    sections.forEach(function(section){
      var any = section.querySelectorAll('.card:not(.hidden)').length > 0;
      section.classList.toggle('hidden', !any);
    });
    var visible = document.querySelectorAll('.card:not(.hidden)').length;
    empty.style.display = (q && visible === 0) ? 'block' : 'none';
  }

  buttons.forEach(function(button){
    button.addEventListener('click', function(){
      setLang(button.getAttribute('data-lang'), true);
    });
  });

  document.querySelectorAll('.toc a').forEach(function(link){
    link.addEventListener('click', function(){
      var section = link.getAttribute('data-section');
      writeHash(parseHash().lang || 'en', section);
    });
  });

  input.addEventListener('input', filter);

  window.addEventListener('hashchange', function(){
    var params = parseHash();
    setLang(params.lang || 'en', false);
    if(params.section){
      var target = document.getElementById(params.section);
      if(target) target.scrollIntoView({behavior:'smooth', block:'start'});
    }
  });

  setLang(parseHash().lang || 'en', true);
})();
</script>
</body>
</html>
`;
}

function main() {
  console.log('Building from data/projects.json…');
  const missing = checkImages();
  const { copied, removed } = stageAssets();
  fs.writeFileSync(path.join(root, 'README.md'), buildReadme('en'), 'utf8');
  fs.writeFileSync(path.join(root, 'README_zh.md'), buildReadme('zh'), 'utf8');
  fs.writeFileSync(path.join(root, 'docs', 'index.html'), buildHtml(), 'utf8');
  console.log('  wrote README.md');
  console.log('  wrote README_zh.md');
  console.log('  wrote docs/index.html');
  console.log(`  staged ${copied} image(s) into docs/assets/, removed ${removed} stale`);
  if (missing > 0) console.warn(`  ${missing} image(s) missing — build completed with warnings.`);
  else console.log('  all images present');
}

main();
