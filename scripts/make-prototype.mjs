import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/projects.json'), 'utf8'));
const categories = data.categories;
const total = categories.reduce((s, c) => s + c.items.length, 0);
const assetPrefix = '../../docs/assets/';

function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

const toc = categories.map((c) => `<a href="#${c.id}">${esc(c.title)}</a>`).join('\n        ');

let sections = '';
for (const cat of categories) {
  const rows = cat.items.map((item) => {
    const links = (item.links?.length ? item.links : [{ label: 'Website', url: item.url }])
      .map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('');
    const tags = (item.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('');
    const own = item.maintainedBy ? `<span class="own">by ${esc(item.maintainedBy)}</span>` : '';
    return `<article class="entry">
      <img class="entry-img" src="${assetPrefix}${esc(path.basename(item.image))}" alt="" loading="lazy">
      <div class="entry-main">
        <h3><a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.name)}</a> ${own}</h3>
        <p class="entry-desc">${esc(item.description)}</p>
        <div class="entry-links">${links}</div>
      </div>
      <div class="entry-meta">
        <div class="entry-tags">${tags}</div>
        <time>added ${esc(item.added)}</time>
      </div>
    </article>`;
  }).join('\n        ');
  sections += `<section class="cat" id="${cat.id}">
      <div class="cat-head"><h2>${esc(cat.title)}</h2><span class="count">${cat.items.length}</span></div>
      <div class="entries">
        ${rows}
      </div>
    </section>`;
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>P1 prototype — list vs cards</title>
<style>
:root{--bg:#fff;--fg:#1f2328;--muted:#59636e;--border:#d1d9e0;--accent:#0969da;--on-accent:#fff;--surface:#f6f8fa;--tag-bg:#ddf4ff;--tag-fg:#0969da;--own-bg:#fff8c5;--own-fg:#7d4e00}
*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;color:var(--fg);background:var(--bg);font-size:14px;line-height:1.5}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.switchbar{position:sticky;top:0;z-index:5;display:flex;gap:8px;align-items:center;justify-content:center;padding:10px;background:var(--fg);color:#fff;font-size:13px}
.switchbar button{font:inherit;padding:6px 14px;border:1px solid #fff;background:transparent;color:#fff;border-radius:6px;cursor:pointer}
.switchbar button.on{background:#fff;color:var(--fg)}
.switchbar .hint{opacity:.7;font-size:12px}
.layout{display:grid;grid-template-columns:240px minmax(0,1fr);gap:32px;max-width:1280px;margin:0 auto;padding:32px 24px}
.layout>*{min-width:0}
.sidebar{position:sticky;top:52px;align-self:start}
.brand{font-size:18px;font-weight:600;margin:0 0 4px}
.tagline{font-size:13px;color:var(--muted);margin:0 0 16px}
.toc-title{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin:0 0 8px}
.toc{display:flex;flex-direction:column;gap:2px}
.toc a{padding:4px 8px;border-radius:6px;color:var(--fg);font-size:13px}
.toc a:hover{background:var(--surface);text-decoration:none}
.cat{margin-bottom:36px}
.cat-head{display:flex;align-items:center;gap:10px;margin:0 0 8px;padding-bottom:6px;border-bottom:1px solid var(--border)}
.cat-head h2{font-size:15px;margin:0;font-weight:600}
.count{background:var(--surface);border:1px solid var(--border);border-radius:20px;padding:1px 8px;font-size:12px;color:var(--muted)}
.entries{display:flex;flex-direction:column}
.entry{display:grid;grid-template-columns:48px minmax(0,1fr) 200px;gap:16px;align-items:start;padding:12px 4px}
.entry-img{width:48px;height:48px;border-radius:6px;object-fit:cover;background:var(--surface)}
.entry h3{font-size:14px;margin:0 0 3px;font-weight:600}
.own{background:var(--own-bg);color:var(--own-fg);border-radius:20px;padding:1px 8px;font-size:12px;font-weight:400;margin-left:4px}
.entry-desc{font-size:13px;color:var(--muted);margin:0 0 5px}
.entry-links{font-size:12px;display:flex;gap:12px;flex-wrap:wrap}
.entry-meta{text-align:right;font-size:12px;color:var(--muted)}
.entry-tags{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;margin-bottom:5px}
.tag{background:var(--tag-bg);color:var(--tag-fg);border-radius:20px;padding:2px 8px;font-size:12px}
/* Direction B: two-column compact cards, uses the same DOM */
body.variant-b .entries{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
body.variant-b .entry{grid-template-columns:40px minmax(0,1fr);gap:10px;padding:14px;border:1px solid var(--border);border-radius:8px;align-items:start}
body.variant-b .entry-img{width:40px;height:40px}
body.variant-b .entry-meta{grid-column:2;text-align:left}
body.variant-b .entry-tags{justify-content:flex-start}
@media(max-width:900px){.layout{grid-template-columns:minmax(0,1fr)}.sidebar{position:static}.toc{flex-direction:row;flex-wrap:wrap}.entry{grid-template-columns:40px minmax(0,1fr)}.entry-meta{grid-column:2;text-align:left}.entry-tags{justify-content:flex-start}body.variant-b .entries{grid-template-columns:minmax(0,1fr)}}
</style>
</head>
<body class="variant-a">
<div class="switchbar">
  <button type="button" class="on" data-variant="a">A · 分隔线列表</button>
  <button type="button" data-variant="b">B · 紧凑双列卡片</button>
  <span class="hint">点击切换 · 同一份真实数据</span>
</div>
<div class="layout">
  <aside class="sidebar">
    <h1 class="brand">Awesome Ingress Gadget</h1>
    <p class="tagline">A curated collection of gadgets, tools, and resources for the Ingress community.</p>
    <p class="toc-title">Contents</p>
    <nav class="toc">
        ${toc}
    </nav>
  </aside>
  <main>
    ${sections}
  </main>
</div>
<script>
document.querySelectorAll('.switchbar button').forEach(function(b){
  b.addEventListener('click',function(){
    document.querySelectorAll('.switchbar button').forEach(function(x){x.classList.remove('on');});
    b.classList.add('on');
    document.body.className = 'variant-' + b.getAttribute('data-variant');
  });
});
</script>
</body>
</html>
`;

fs.writeFileSync(path.join(root, 'designs/nav-list-change/index.html'), html, 'utf8');
console.log('prototype written, variants A/B, ' + total + ' entries');
