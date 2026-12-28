import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { loadAndValidate } from './validate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const loaded = loadAndValidate(root);
if (loaded.errors.length) {
  console.error(`Cannot build: data validation failed with ${loaded.errors.length} problem(s):`);
  for (const error of loaded.errors) console.error(`  - ${error}`);
  process.exit(1);
}
const data = loaded.projects;
const categories = data.categories;
const communities = loaded.communities.communities;

// Optional contributors file: GitHub PR authors and people who contributed by contacting the maintainer.
const contributorsPath = path.join(root, 'data', 'contributors.json');
const contributors = fs.existsSync(contributorsPath)
    ? JSON.parse(fs.readFileSync(contributorsPath, 'utf8'))
    : { pullRequests: [], submissions: [] };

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

// XML escaping for the RSS feed: all five predefined entities.
function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

// Only allow safe schemes in generated href/src. Reject javascript:, data:, vbscript: etc.
let unsafeUrlCount = 0;
function safeUrl(value) {
  const raw = String(value ?? '').trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  unsafeUrlCount++;
  console.warn(`  [warn] unsafe URL rejected: ${raw.slice(0, 80)}`);
  return '#';
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

// GitHub-style Markdown heading anchor: keeps CJK letters, drops punctuation, spaces to hyphens.
function mdAnchor(value) {
  return value
    .toLowerCase()
    .replace(/[\s\u3000]+/g, '-')
    .replace(/[^\p{L}\p{N}\-_]/gu, '')
    .replace(/^-+|-+$/g, '');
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

function stageAssets() {
  const destDir = path.join(root, 'docs', 'assets');
  fs.mkdirSync(destDir, { recursive: true });
  const needed = new Set();
  let copied = 0;
  for (const category of categories) {
    for (const item of category.items) {
      const file = path.basename(item.image);
      needed.add(file);
      fs.copyFileSync(path.join(root, item.image), path.join(destDir, file));
      copied++;
    }
  }
  for (const community of communities) {
    const file = path.basename(community.logo);
    needed.add(file);
    fs.copyFileSync(path.join(root, community.logo), path.join(destDir, file));
    copied++;
  }
  // Site favicon (SVG) referenced by the generated page
  const faviconSvg = path.join(root, 'assets/favicon.svg');
  if (fs.existsSync(faviconSvg)) {
    needed.add('favicon.svg');
    fs.copyFileSync(faviconSvg, path.join(destDir, 'favicon.svg'));
    copied++;
  }
  // Open Graph social preview image referenced by the head meta tags
  const ogImage = path.join(root, 'assets/og-image.png');
  if (fs.existsSync(ogImage)) {
    needed.add('og-image.png');
    fs.copyFileSync(ogImage, path.join(destDir, 'og-image.png'));
    copied++;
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

// Emoji shown before each category in the sidebar table of contents.
const CATEGORY_EMOJI = {
  'resources-tutorials': '📚',
  intel: '🛰️',
  portal: '⛩️',
  'multi-field': '🔺',
  'personal-data': '📊',
  avatar: '👤',
  'calculators-planning': '🧮',
  'badges-achievements': '🏅',
  'mission-banners': '🧩',
  'events-mission-day': '📍',
  'events-anomaly': '⚡',
  'events-shard-event': '💎',
  'events-first-saturday': '📅',
  glyphs: '🔷',
  'bots-automation': '🤖',
  collections: '🗂️',
  puzzles: '🔐',
  archives: '🗄️',
  'anime-comics': '🎬',
  podcasts: '🎙️',
  'hobbies-social': '🍻',
  other: '📦'
};

const CHANGELOG = {
  en: [
    '## [2026-12-28]',
    '',
    '### Added',
    '',
    '- **Twenty-seven more Regional Communities** were added from the Telegram community index (@IngressIndex): Fujian Resistance, Enlightened Hangzhou, Ingress Nanjing, Enlightened Shandong, Shandong Resistance, Shanghai Resistance, Enlightened Shenyang, Suzhou Resistance (RES Soochow), Taichung Resistance, Enlightened Tamil Nadu, Enlightened Spain, Enlightened Portugal (ENL.PT), Resistance Rijnmond, Enlightened Poland, Enlightened Pomorskie, Belarus Enlightened, Belarus Resistance, Enlightened Russia, Enlightened Saint Petersburg, Enlightened Tolyatti, Ohio Resistance, Enlightened Mexico (ENLMX), Resistência Brasil (RESBR), Academia IRPI, Resistencia Perú, Enlightened Colombia (ILUMINADOS) and ETP - Noticias Ingress — Shandong, Belarus and Mexico pair their two factions on one marker (Mexico Resistance now shares the Mexico marker with Enlightened Mexico).',
    '- **Fifteen more Regional Communities** were added from Facebook and Instagram: Enlightened Switzerland (Central Switzerland), Enlightened Netherlands, Enlightened Sri Lanka, Enlightened Amsterdam, Enlightened Team Peru, Enlightened Bulgaria, Ingress Vancouver Island Enlightened (IVIE), Austin Enlightened, Enlightened South Africa, Canberra Enlightened, Colorado Enlightened, Enlightened Stockholm, Enlightened Erfurt, Queensland Enlightened and Enlightened Malang — Sri Lanka, Peru, Austin and Stockholm now pair their two factions on one marker.',
    '- **Foshan Resistance and Foshan Enlightened** were added as a paired marker in Foshan, Guangdong; both logos were contributed by [@AgentDiary](https://t.me/AgentDiary), and the two communities have no public link yet.',
    '',
    '### Changed',
    '',
    '- **Enlightened UK** and **ResistanceUK** now use the clearer Telegram channel avatars from t.me/enlightenedUK and t.me/JoinUKResistance.',
    '',
    '## [2026-12-25]',
    '',
    '### Added',
    '',
    '- **Emblem Wall view** was added to the site: a third tab beside Projects and Regional Communities shows all community emblems as a filterable wall (Isotope), a 3D Cover Flow (Swiper) and a letter index; clicking an emblem opens a lightbox that compares dark, light and circular crops.',
    '- **Swiper and Isotope** are now bundled under `docs/vendor/` for the Emblem Wall.',
    '',
    '## [2026-12-24]',
    '',
    '### Added',
    '',
    '- **Vancouver Ingress Resistance** was added to the Regional Communities map — the first community represented by its Facebook page.',
    '- **Twenty-two more Regional Communities** were added from social media pages (Facebook and Instagram): Finland, Sri Lanka, Taiwan, Korea, Luxembourg, New Zealand, Philippines, India, Maldives, Northern Argentina, New Mexico, Connecticut, Utah, Westchester County, Norfolk, Greater Poland, Kaohsiung, Rome, Stockholm, Warsaw, Sydney and Cheung Sha Wan.',
    '- **Eleven more Regional Communities** were added from Instagram, X (Twitter), Bluesky and Facebook: Yogyakarta, Czech Republic, Los Angeles, Enlightened India, New York City, Spain, Kanagawa, Belgium, Kansai, EnlightenedCN and Macau — Enlightened India shares the India marker with Resistance India (Resistance left, Enlightened right).',
    '- **Three more Regional Communities** were added: Sydney Resistance (sydres.org, paired with Enlightened Sydney on the Sydney marker), Enlightened New Zealand (paired with The Resistance NZ) and Enlightened Kaohsiung (paired with Kaohsiung Resistance).',
    '- **Seventeen more Regional Communities** were added: ENL Northern Ireland, Enlightened Vancouver, Quebec Resistance, Puget Sound Resistance, Bay Area Resistance, SATX Resistance, ResistanceUK, Ingress #Résistance France, Ingress Resistance YAMAGATA, Ingress Resistance Silesia, Ingress Resistance Kraków, Ingress Resistance Norway, Ingress Enlightened Norway, Ingress Enlightened Echigo, Ingress Enlightened Dresden, Ingress Bergen Enlightened and Blue Voodoo New Orleans Ingress Resistance — Enlightened Vancouver pairs with Vancouver Resistance, ResistanceUK pairs with Enlightened UK, and Norway\'s two communities share the Norway marker.',
    '- **Five more Regional Communities** were added: Ingress Townsville, Ingress El Salvador, Ingress Resistencia Mexicana, Clockwork Resistance and Ingress Enlightened Finland — Enlightened Finland pairs with Resistance Finland on the Finland marker.',
    '- **ATX Resistance** was added to the Regional Communities map, for Austin, Texas.',
    '- **New Avatar category**: Ingress Avatar Creator and Ingress Avatar Tester were added to a new *Avatar* category.',
    '- **Three more projects**: Ingress Almanac (a Telegram bot, in Bots & Automation), Glyph Predict PWA (Glyphs) and 3D Ingress Biocard (Collections) were added.',
    '- **New Portal category**: Ingress Intel, an unofficial archive of Ingress portals and the agents who held them, joins the new *Portal* category.',
    '',
    '### Changed',
    '',
    '- **Wuhan Resistance** now uses the higher-resolution circular emblem from its official GitHub organization avatar instead of the small favicon.',
    '- **Enlightened UK** now uses the higher-resolution Facebook page avatar instead of the small blog icon.',
    '- **Ingress Resistance New Mexico** now links to nmresist.com and uses a new emblem.',
    '- **Country-, province- and state-level communities** are now placed at the geographic centroid of their region instead of its capital, avoiding overlap with city-level communities.',
    '- **Community marker popups now open on hover** instead of on click and close when the pointer leaves the marker and popup.',
    '- **Category order**: Other is now second-last and Archives last; Portal sits after Intel. The Portal category also gained its ⛩️ emoji.',
    '- **Map view table of contents**: clicking a category now switches back to the projects list and scrolls to that section.',
    '- **Assets notice**: fixed the broken Per-asset sources table and added a map credits section for OpenStreetMap and Leaflet.',
    '',
    '## [2026-12-23]',
    '',
    '### Added',
    '',
    '- **Shenzhen Enlightened (SZENL)** was added to the Regional Communities map, sharing the Shenzhen marker with Shenzhen Resistance (Resistance left, Enlightened right).',
    '- **Eight more Regional Communities** were added to the map: Wuhan Resistance, Enlightened Taiwan, Ningbo Enlightened, Singapore Resistance, Ukraine Resistance, Enlightened Indonesia, Enlightened UK and Augmented Society Italia.',
    '- **Nine more Regional Communities** were added to the map: WA Resistance, Enlightened Philippines, Enlightened Korea, Enlightened Malaysia, Enlightened Nagano, ENL Saitama, Enlightened Chiba, Mie Ingress Enlightened and Enlightened Kagawa.',
    '- **Five more Regional Communities** were added to the map: Orange County Resistance, Ingress Indonesia Resistance, Ingress #Résistance Paris, Ingress Resistance Scotland and Swiss Ingress History.',
    '',
    '### Changed',
    '',
    '- **RSS feeds now include the Regional Communities and tag every item with `<category>`**: project items carry a `Projects` source tag plus their site category, community items carry `Regional Communities`, and both feeds keep only the newest 50 entries, rounded up to whole UTC days so a day is never split.',
    '',
    '## [2026-12-21]',
    '',
    '### Added',
    '',
    '- **Argo Token Calculator** — a planner for the Ingress Argo Season Medal. Added to *Calculators & Planning*.',
    '- **Ingress Insights** — a weekly Ingress podcast hosted by Agent PkmnTrainerJ. Added to the new *Podcasts* category.',
    '',
    '### Changed',
    '',
    '- **New category**: *Podcasts*.',
    '',
    '## [2026-12-16]',
    '',
    '### Added',
    '',
    '- **PortalMapBot** — a Telegram bot for looking up Ingress portals. Added to *Bots & Automation*.',
    '- **AgentMetBot** — documentation for a Telegram bot that tracks Ingress agent meetups. Added to *Bots & Automation*.',
    '- **Ingress Sojourner Reminder** — a Telegram bot that reminds players to hack daily. Added to *Bots & Automation*.',
    '- **中国奇异物质研究所** — an in-universe Niantic Project research institute site. Added to *Other*.',
    '- **Niantic Project** — the original 2012–2013 investigation archive. Added to *Other*.',
    '- **Mission Day Info** — a chronological list of past and upcoming Mission Days. Added to *Events: Mission Day*.',
    '- **Ingress Maths** — a portal range, cooldown and hack calculator. Added to *Calculators & Planning*.',
    '- **VRBB L8 Maximizer** — a planner for L8 resonator placement under Very Rare Battle Beacon mechanics. Added to *Calculators & Planning*.',
    '- **BioCard 模板存档** — Resistance Wuhan’s archive of BioCard PSD templates and fonts. Added to *Collections*.',
    '- **IngressFS** now links to its event-map mirror.',
    '- **Rules of Beergress** — the house rules of the Beergress Telegram channel. Added to *Hobbies & Social*.',
    '- **Ingress: the Animation** — the 2018 Netflix anime, with a Chinese-subtitled Bilibili upload. Added to *Anime & Comics*.',
    '- **Ingress GO** — a fan webcomic about Ingress players, with a Webtoons mirror. Added to *Anime & Comics*.',
    '- **Ingress Field Design** — a desktop tool for searching the highest control field from bookmarked portals, with English and Chinese guides. Added to *Multi-field*.',
    '',
    '### Changed',
    '',
    '- **Four new categories**: *Calculators & Planning*, *Other*, *Anime & Comics* and *Hobbies & Social*.',
    '- **Ingress AP Round** moved from *Personal Data* to *Calculators & Planning*.',
    '- **Bilingual RSS feeds**: `feed.xml` is now the Chinese edition and `feed_en.xml` the English edition; the sidebar RSS link follows the interface language.',
    '',
    '## [2026-12-15]',
    '',
    '### Added',
    '',
    '- **An RSS feed** (`feed.xml`) with one entry per project, dated by the project’s first commit time (UTC) and sorted newest first. The site advertises it for feed-reader autodiscovery and links to it in the sidebar.',
    '- **A tag cloud** in the header, right-aligned beside the view tabs, sized by frequency, randomly reordered on every page load, and wired to the existing tag filter.',
    '- **Sidebar table of contents** now shows a category emoji and a count badge for each category.',
    '- **A third PRIME theme** (violet, from the Ingress Prime logo) is now the default, alongside ENL and RES.',
    '- **Zaso Items** — a collection of Ingress graphics, a banner cropper and IITC plugins. Added to *Resources & Tutorials*.',
    '- **Ingress Wiki (wiki.gg)** — a community-written Ingress encyclopedia. Added to *Resources & Tutorials*; the existing Ingress Wiki was renamed to *Ingress Wiki (docs)* to distinguish the two.',
    '- **Ultimate Mission Maker** now links to both its tutorial blog and its original documentation/download site.',
    '- **Ingress Agent Profile Studio** — an offline agent-profile customizer with editable medals, missions and stats. Added to *Personal Data*.',
    '- **Ingress MU Calculator** and **Ingress MU Heatmap** — a control-field MU calculator with API and a global S2-cell MU density map. Added to *Multi-field*.',
    '- **Glyple** — a Wordle-like Ingress glyph guessing game. Added to *Glyphs*.',
    '- **Ingress Intel Globe** — a bookmarklet rendering loaded Intel/IITC entities on a 3D globe. Added to *Intel*.',
    '',
    '### Changed',
    '',
    '- **Duplicate tags were merged**: `mission-days`, `guides`, `tools`, `skills`, `statistics` and `agent-stats` now use `mission-day`, `guide`, `tool`, `skill` and `stats` respectively.',
    '',
    '## [2026-12-14]',
    '',
    '### Added',
    '',
    '- **Hong Kong Resistance and Enlightened Hong Kong** were added to the Regional Communities map, with each community’s own faction logo from its website.',
    '',
    '### Changed',
    '',
    '- **Communities at the same location now share one map marker and popup**, with Resistance on the left and Enlightened on the right. Both logos have transparent backgrounds so they sit together cleanly.',
    '',
    '## [2026-12-12]',
    '',
    '### Added',
    '',
    '- **Glyph Predictor** — an Android app that predicts the rest of a glyph sequence from what you have entered. Added to *Glyphs*.',
    '- **ING-reCAPTCHA** — a Telegram bot that verifies new members in Ingress groups with an image challenge. Added to *Bots & Automation*.',
    '- **Shanghai Mission Day 2026 Guide** — an interactive route guide for the six former-residence missions. Added to *Events: Mission Day*.',
    '',
    '## [2026-12-11]',
    '',
    '### Added',
    '',
    '- **Three new categories: Multi-field, Puzzles and Archives.** *Multi-field* collects fielding planners and their companion tools; *Puzzles* collects decoding tools; *Archives* keeps historical material.',
    '- **Ingress Decode Skill**, **Ingress AMA Archive** and **Mission Day China Archive**. Added to *Puzzles* and *Archives*.',
    '- **Ingress Maxfield** and **Maxfield Link Overlay**. Added to the new *Multi-field* category; Maxfield moved here from *Intel*.',
    '- **Ingress Swag Badges**. Added to *Badges & Achievements*.',
    '- **Ingress.Tools** — passcode, key and link-range calculators plus fielding guides. Added to *Resources & Tutorials*.',
    '- **Tianjin Resistance and Beijing Resistance** on the Regional Communities map, alongside Canton and Shenzhen.',
    '- **A Contributors section** in both READMEs, crediting PR authors and people who contributed by contacting the maintainer.',
    '',
    '### Changed',
    '',
    '- **The map now zooms with the scroll wheel.** Previously scrolling over the map moved the whole page.',
    '- **Corrected the IITC Next description.** It is a third-party Android app for IITC, not a next-generation IITC.',
    '- **The Canton Resistance logo was renamed** to match the image, and Tianjin now uses its own community artwork.',
    '- **The list now contains 45 projects**, up from 38.',
    '',
    '## [2026-12-10]',
    '',
    '### Added',
    '',
    '- **Automatic freshness for project dates.** GitHub-backed entries now refresh their "latest commit" date every day, so the list stays current without manual edits.',
    '- **Ingress Guide**, **Ingress Game** and **Smurfling.Guide** — three guides to playing Ingress. Added to *Resources & Tutorials*.',
    '- **Softspot Ingress** and **IITC Next**. Added to *Intel*.',
    '- **Ingress Skills Graph** — a hexagonal skills graph generator. Added to *Personal Data*.',
    '- **Shareable view links.** The address bar now keeps the current language and view, so a link opens the same page for whoever receives it.',
    '- **Site favicon.**',
    '',
    '### Changed',
    '',
    '- **The list now contains 38 projects**, up from 32.',
    '- **The Regional Communities map is now driven by `data/communities.json`**, so adding a community no longer needs a code change.',
    '- **Contributors no longer commit generated files.** Pull requests change only `data/` and `assets/`; the READMEs and the site are rebuilt automatically after merge, and every pull request is validated.',
    '',
    '## [2026-12-09]',
    '',
    '### Added',
    '',
    '- **Four visual themes.** Switch between **ENL** (green) and **RES** (blue) faction palettes, and between **dark** and **light** modes. Your choice is remembered on this device.',
    '- **Ingress Anomaly Stats** — an archive of Ingress anomalies, with a companion timeline page. Added to *Events: Anomaly*.',
    '- **Ingress Index** — a Telegram channel indexing Ingress tools, bots, and community resources. Added to *Resources & Tutorials*.',
    '- **Ultimate Mission Maker** — an IITC plugin for designing mission banners and exporting them to Niantic MAT. Added to *Mission Banners*.',
    '- **"Contribute a project" button** in the sidebar, linking to the contribution guide.',
    '',
    '### Changed',
    '',
    '- **Reorganized into 12 categories** with a clearer split for events (Mission Day, Anomaly, Shard Event, First Saturday), glyphs, and personal data. The sidebar and both READMEs follow the same structure.',
    '- **The list now contains 32 projects**, up from the initial 29.',
    '- **Regional Communities map** is now larger and shows a full-size community logo in each marker’s popup.',
    '- Clicking a category in the sidebar now keeps the current language instead of switching back to English.',
    '- Table-of-contents links in the Chinese README now jump to the correct sections.',
    '',
    '## [2026-12-04]',
    '',
    '### Added',
    '',
    '- **Initial public release** of the list: a curated set of Ingress gadgets, tools, and resources, with English and Chinese READMEs and a project website. Search and tag filtering were available from the start.'
  ].join('\n'),
  zh: [
    '## [2026-12-28]',
    '',
    '### 新增',
    '',
    '- **自 Telegram 社群索引（@IngressIndex）新增 27 个地区社群**：福建抵抗军、杭州启蒙军、南京启蒙军、山东启蒙军、山东抵抗军、上海抵抗军、沈阳启蒙军、苏州抵抗军（RES Soochow）、台中抵抗军、泰米尔纳德启蒙军、西班牙启蒙军、葡萄牙启蒙军（ENL.PT）、赖恩蒙德抵抗军、波兰启蒙军、波美拉尼亚启蒙军、白俄罗斯启蒙军、白俄罗斯抵抗军、俄罗斯启蒙军、圣彼得堡启蒙军、托里亚蒂启蒙军、俄亥俄抵抗军、墨西哥启蒙军（ENLMX）、巴西抵抗军（RESBR）、皮拉库鲁卡抵抗军（Academia IRPI）、秘鲁抵抗军、哥伦比亚启蒙军（ILUMINADOS）与拉美启蒙军资讯（ETP）——山东、白俄罗斯与墨西哥的双方阵营共用同一标记（墨西哥抵抗军现与墨西哥启蒙军共用墨西哥标记）。',
    '- **自 Facebook 与 Instagram 新增 15 个地区社群**：瑞士中部启蒙军、荷兰启蒙军、斯里兰卡启蒙军、阿姆斯特丹启蒙军、秘鲁启蒙军（ENL Team Peru）、保加利亚启蒙军、温哥华岛启蒙军（IVIE）、奥斯汀启蒙军、南非启蒙军、堪培拉启蒙军、科罗拉多启蒙军、斯德哥尔摩启蒙军、埃尔福特启蒙军、昆士兰启蒙军与玛琅启蒙军——斯里兰卡、秘鲁、奥斯汀与斯德哥尔摩的双方阵营现共用同一标记。',
    '- **新增佛山抵抗军与佛山启蒙军**，两者共用广东佛山的同一标记；两枚图标由 [@AgentDiary](https://t.me/AgentDiary) 投稿，两个社群暂无公开链接。',
    '',
    '### 变更',
    '',
    '- **英国启蒙军** 与 **英国抵抗军** 改用更清晰的 Telegram 频道头像（t.me/enlightenedUK、t.me/JoinUKResistance）。',
    '',
    '## [2026-12-25]',
    '',
    '### 新增',
    '',
    '- **徽标墙（Emblem Wall）视图**上线：在「项目」「地区社群」旁新增第三个标签页，用可筛选的墙（Isotope）、3D Cover Flow（Swiper）与字母索引展示全部社群徽标；点击徽标弹出 Lightbox，可对比深底、白底与圆形裁切。',
    '- **Swiper 与 Isotope** 以本地文件形式放在 `docs/vendor/`。',
    '',
    '## [2026-12-24]',
    '',
    '### 新增',
    '',
    '- **温哥华抵抗军（Vancouver Ingress Resistance）** 加入地区社群地图，是首个以 Facebook 主页作为入口的社群。',
    '- **自社交平台（Facebook / Instagram）新增 22 个地区社群**：芬兰、斯里兰卡、中国台湾、韩国、卢森堡、新西兰、菲律宾、印度、马尔代夫、阿根廷北部、新墨西哥、康涅狄格、犹他、威彻斯特县、诺福克、大波兰、高雄、罗马、斯德哥尔摩、华沙、悉尼与长沙湾。',
    '- **自 Instagram、X（Twitter）、Bluesky 与 Facebook 新增 11 个地区社群**：日惹、捷克、洛杉矶、印度启蒙军、纽约市、西班牙、神奈川、比利时、关西、中国启蒙军（EnlightenedCN）与澳门——印度启蒙军与印度抵抗军共用印度标记（抵抗军在左、启蒙军在右）。',
    '- **新增 3 个地区社群**：悉尼抵抗军（sydres.org，与悉尼启蒙军共用悉尼标记）、新西兰启蒙军（与新西兰抵抗军共用标记）与高雄启蒙军（与高雄抵抗军共用标记）。',
    '- **新增 17 个地区社群**：北爱尔兰启蒙军、温哥华启蒙军、魁北克抵抗军、普吉特海湾抵抗军、旧金山湾区抵抗军、圣安东尼奥抵抗军、英国抵抗军、法国抵抗军、山形抵抗军、西里西亚抵抗军、克拉科夫抵抗军、挪威抵抗军、挪威启蒙军、越后启蒙军、德累斯顿启蒙军、卑尔根启蒙军与新奥尔良抵抗军（Blue Voodoo）——温哥华启蒙军与温哥华抵抗军、英国抵抗军与英国启蒙军、挪威抵抗军与挪威启蒙军分别组对。',
    '- **新增 5 个地区社群**：汤斯维尔 Ingress 社群、萨尔瓦多 Ingress 社群、墨西哥抵抗军、发条抵抗军（Clockwork Resistance）与芬兰启蒙军——芬兰启蒙军与芬兰抵抗军共用芬兰标记。',
    '- **奥斯汀抵抗军（ATX Resistance）** 加入地区社群地图（美国德克萨斯州奥斯汀）。',
    '- **新增 Avatar 分类**：Ingress Avatar Creator 与 Ingress Avatar Tester 加入新的 *Avatar* 分类。',
    '- **新增 3 个项目**：Ingress Almanac（Telegram 机器人，机器人与自动化）、Glyph Predict PWA（画图）、3D Ingress Biocard（藏品）。',
    '- **新增 Portal 分类**：Ingress Intel（非官方的 Ingress 能量塔与特工档案）加入新的 *Portal* 分类。',
    '',
    '### 变更',
    '',
    '- **武汉抵抗军** 改用其官方 GitHub 组织头像的高清圆形徽章，替换原先较小的 favicon。',
    '- **英国启蒙军** 改用 Facebook 主页的高清头像，替换原先较小的博客图标。',
    '- **新墨西哥抵抗军** 网站链接改为 nmresist.com，并换用新徽标。',
    '- **国家、省、州级社群** 的标记改放在所在地区的地理形心，不再置于首都／省会／州府，避免与市级社群重叠。',
    '- **社群标记的弹窗改为鼠标悬停即打开**，不再需要点击；指针离开标记与弹窗后自动关闭。',
    '- **分类顺序**：Other 移到倒数第二、Archives 倒数第一，Portal 挨着 Intel；Portal 分类补上了 ⛩️ emoji。',
    '- **地图页目录**：点击任意分类会切回项目列表并滚动到该分类。',
    '- **资产声明**：修复「逐项来源」表格的 Markdown 断行（表格现可正常渲染），并新增 OpenStreetMap 与 Leaflet 的地图致谢。',
    '',
    '## [2026-12-23]',
    '',
    '### 新增',
    '',
    '- **深绿社群（SZENL）** 加入地区社群地图，与深蓝社群（SZRES）共用深圳标记（抵抗军在左、启蒙军在右）。',
    '- **地区社群地图新增 8 个社群**：武汉抵抗军、中国台湾启蒙军、宁波绿军、新加坡抵抗军、乌克兰抵抗军、印度尼西亚启蒙军、英国启蒙军与意大利 Augmented Society 社群。',
    '- **地区社群地图新增 9 个社群**：西澳抵抗军、菲律宾启蒙军、韩国启蒙军、马来西亚启蒙军、长野启蒙军、埼玉启蒙军、千叶启蒙军、三重启蒙军与香川启蒙军。',
    '- **地区社群地图新增 5 个社群**：橙县抵抗军、印度尼西亚抵抗军、巴黎抵抗军、苏格兰抵抗军与瑞士抵抗军历史。',
    '',
    '### 变更',
    '',
    '- **RSS Feed 现包含地区社群，并为每条加上 `<category>` 标签**：项目条目带来源标签 `项目` 与所属分类，社群条目带 `地区社群`；两份 feed 只保留最新 50 条，按 UTC 日期取整，同一天不会被截断。',
    '',
    '## [2026-12-21]',
    '',
    '### 新增',
    '',
    '- **Argo Token Calculator** —— Ingress Argo 赛季奖章规划计算器。加入 *计算与规划*。',
    '- **Ingress Insights** —— 由 Agent PkmnTrainerJ 主持的每周 Ingress 播客。加入新分类 *播客*。',
    '',
    '### 变更',
    '',
    '- **新增分类**：*播客*。',
    '',
    '## [2026-12-16]',
    '',
    '### 新增',
    '',
    '- **PortalMapBot** —— 查询 Ingress 传送门的 Telegram 机器人。加入 *机器人与自动化*。',
    '- **AgentMetBot** —— 记录 Ingress 特工线下见面（面基）的 Telegram 机器人文档。加入 *机器人与自动化*。',
    '- **Ingress Sojourner Reminder** —— 每天提醒入侵的 Telegram 机器人。加入 *机器人与自动化*。',
    '- **中国奇异物质研究所** —— 《奈安提克计划》世界观下的虚构研究机构网站。加入 *其它*。',
    '- **Niantic Project** —— 最初的 2012–2013 年调查档案站。加入 *其它*。',
    '- **Mission Day Info** —— 按时间整理的往期与即将举行的任务日列表。加入 *活动：任务日*。',
    '- **Ingress Maths** —— 传送门连线距离、冷却与入侵次数计算器。加入 *计算与规划*。',
    '- **VRBB L8 Maximizer** —— 极稀有战斗信标机制下 L8 谐振器布局规划工具。加入 *计算与规划*。',
    '- **BioCard 模板存档** —— 武汉抵抗军的 BioCard 模板与字体存档。加入 *藏品*。',
    '- **IngressFS** 卡片增加活动地图镜像链接。',
    '- **Rules of Beergress** —— Beergress Telegram 频道的群规。加入 *爱好与社交*。',
    '- **Ingress: the Animation** —— 2018 年 Netflix 出品的 Ingress 动画，附 B 站中字视频。加入 *动画与漫画*。',
    '- **Ingress GO** —— Ingress 玩家同人网络漫画，附 Webtoons 镜像链接。加入 *动画与漫画*。',
    '- **Ingress Field Design** —— 从书签传送门中搜索最高控制场的桌面工具，附中英使用说明。加入 *多重*。',
    '',
    '### 变更',
    '',
    '- **新增四个分类**：*计算与规划*、*其它*、*动画与漫画*、*爱好与社交*。',
    '- **Ingress AP Round** 从 *个人数据* 移入 *计算与规划*。',
    '- **双语 RSS**：`feed.xml` 改为中文版，新增 `feed_en.xml` 英文版；侧栏 RSS 链接随界面语言切换。',
    '',
    '## [2026-12-15]',
    '',
    '### 新增',
    '',
    '- **RSS Feed**（`feed.xml`）：每个项目一条，发布时间取该项目首次提交的 commit 时间（换算为 UTC），按时间倒序。页面支持阅读器自动发现，侧栏提供链接。',
    '- **顶栏标签云**：位于视图标签右侧、靠右对齐，字号按频次缩放，每次刷新随机排序，点击复用现有标签过滤。',
    '- **侧栏目录**：每个类别加 emoji 前缀，并在类别名后显示该类的条目数徽章。',
    '- **新增第三种 PRIME 主题**（取自 Ingress Prime logo 的紫色），作为默认主题与 ENL、RES 并列。',
    '- **Zaso Items** —— Ingress 图形素材、拼图裁切工具与 IITC 插件合集。加入 *资料与教程*。',
    '- **Ingress Wiki (wiki.gg)** —— wiki.gg 上的社区 Ingress 百科。加入 *资料与教程*；同名旧站改名为 *Ingress Wiki (docs)* 以示区分。',
    '- **Ultimate Mission Maker** 卡片现同时链接教程主站与原始文档/下载站。',
    '- **Ingress Agent Profile Studio** —— 离线特工档案定制器，可编辑勋章、任务与各项数据。加入 *个人数据*。',
    '- **Ingress MU Calculator** 与 **Ingress MU Heatmap** —— 控制场 MU 计算器（含 API）与全球 S2 单元 MU 密度地图。加入 *多重*。',
    '- **Glyple** —— 类似 Wordle 的 Ingress 图纹猜谜游戏。加入 *画图*。',
    '- **Ingress Intel Globe** —— 把已加载的 Intel/IITC 实体渲染到 3D 地球仪的书签工具。加入 *Intel*。',
    '',
    '### 变更',
    '',
    '- **合并重复标签**：`mission-days`、`guides`、`tools`、`skills`、`statistics`、`agent-stats` 统一为 `mission-day`、`guide`、`tool`、`skill`、`stats`。',
    '',
    '## [2026-12-14]',
    '',
    '### 新增',
    '',
    '- **香港抵抗军与香港启蒙军** 加入地区社群地图，分别使用各自网站上的阵营标志。',
    '',
    '### 变更',
    '',
    '- **同地点的社群现在共用一个地图标记与弹窗**，抵抗军在左、启蒙军在右；两个标志均去除背景色，并排更协调。',
    '',
    '## [2026-12-12]',
    '',
    '### 新增',
    '',
    '- **Glyph Predictor** —— 安卓应用，根据已输入的图纹预测后续序列。加入 *画图*。',
    '- **ING-reCAPTCHA** —— 用图片识别验证新成员的 Ingress Telegram 入群机器人。加入 *机器人与自动化*。',
    '- **上海 Mission Day 2026 路线指引** —— 六项故居任务的交互路线指南。加入 *活动：任务日*。',
    '',
    '## [2026-12-11]',
    '',
    '### 新增',
    '',
    '- **三个新分类：多重、解谜与存档。** *多重*收录布场规划及其辅助工具；*解谜*收录解码工具；*存档*收录历史资料。',
    '- **Ingress Decode Skill**、**Ingress AMA Archive** 与 **Mission Day China Archive**。加入 *解谜* 与 *存档*。',
    '- **Ingress Maxfield** 与 **Maxfield Link Overlay**。加入新分类 *多重*；Maxfield 从 *Intel* 移入。',
    '- **Ingress Swag Badges**。加入 *徽章与成就*。',
    '- **Ingress.Tools** —— 密文、钥匙与连线距离计算器及布场指南。加入 *资料与教程*。',
    '- **天津抵抗军与北京抵抗军** 加入地区社群地图，与广州、深圳并列。',
    '- **中英 README 新增贡献者版块**，致谢提交 PR 与联系投稿的朋友。',
    '',
    '### 变更',
    '',
    '- **地图现在支持滚轮缩放。** 此前在地图上滚动会带动整个页面上下移动。',
    '- **更正 IITC Next 的描述。** 它是 IITC 的第三方安卓应用，并非 IITC 的新一代版本。',
    '- **广州社群标志改为与实际图片一致的文件名**；天津改用社群自己的标志。',
    '- **清单现收录 45 个项目**，此前为 38 个。',
    '',
    '## [2026-12-10]',
    '',
    '### 新增',
    '',
    '- **项目日期自动更新。** 带 GitHub 仓库的条目现在每日刷新「最新提交」日期，清单保持时效。',
    '- **Ingress Guide**、**Ingress Game**、**Smurfling.Guide** —— 三个 Ingress 玩法指南。加入 *资料与教程*。',
    '- **Softspot Ingress** 与 **IITC Next**。加入 *Intel*。',
    '- **Ingress Skills Graph** —— 六边形技能图生成器。加入 *个人数据*。',
    '- **可分享的视图链接。** 地址栏会保留当前语言与视图，对方打开链接看到的是同一页面。',
    '- **站点图标。**',
    '',
    '### 变更',
    '',
    '- **清单现收录 38 个项目**，此前为 32 个。',
    '- **地区社群地图改由 `data/communities.json` 驱动**，新增社群无需再改代码。',
    '- **贡献者不再提交生成文件。** PR 只改 `data/` 与 `assets/`；README 与站点在合并后自动重建，每个 PR 都会自动校验。',
    '',
    '## [2026-12-09]',
    '',
    '### 新增',
    '',
    '- **四套视觉主题。** 可在阵营 **ENL**（绿）/ **RES**（蓝）与**暗色**/**明亮**模式间切换，选择会在本机记住。',
    '- **Ingress Anomaly Stats** —— Ingress 异常活动档案库，另有配套时间线页。加入 *活动：异常*。',
    '- **Ingress Index** —— 索引 Ingress 工具、机器人与社区资源的 Telegram 频道。加入 *资料与教程*。',
    '- **Ultimate Mission Maker** —— IITC 插件，用于设计任务拼图并导出到 Niantic MAT。加入 *拼图任务*。',
    '- 侧栏新增「欢迎提交项目」按钮，指向贡献指南。',
    '',
    '### 变更',
    '',
    '- **重组为 12 个分类**，活动（任务日、异常、碎片战、首周六）、图纹与个人数据划分更清晰。侧栏与中英 README 同步。',
    '- **清单现收录 32 个项目**，最初为 29 个。',
    '- **地区社群地图**放大，标记弹窗显示大尺寸社群标志。',
    '- 点击侧栏目录不再把中文界面切回英文。',
    '- 中文 README 目录链接现在可正确跳转。',
    '',
    '## [2026-12-04]',
    '',
    '### 新增',
    '',
    '- **首次公开发布**：Ingress 小玩意儿、工具与资源精选清单，含中英 README 与项目网站，支持搜索与标签筛选。'
  ].join('\n')
};

const T = {
  en: {
    nav: (site) => `[Website](${site}) | [English](README.md) | [中文](README_zh.md) | [Changelog](#changelog)`,
    generated: 'This file is generated from `data/projects.json` by `scripts/build.mjs`. Do not edit it directly. See [contributing.md](contributing.md) to add a project.',
    contents: 'Contents',
    changelog: 'Changelog',
    contributors: 'Contributors',
    contributorsIntro: 'Thanks to everyone who helped improve this list. PR authors are shown with their GitHub avatar; others contributed entries or assets by contacting the maintainer.',
    contributedByPr: 'Pull requests',
    contributedDirectly: 'Contributed by contact',
    project: 'project',
    projects: 'projects',
    maintained: 'maintained by',
    tags: 'Tags',
    links: 'Links',
    website: 'Website',
    added: 'added',
    updated: 'commit',
    license: 'License',
    licenseText: 'MIT — applies to this repository’s original content only. Logos, icons, screenshots and other third-party assets are not covered; see [LICENSE](LICENSE) and [ASSETS_NOTICE.md](ASSETS_NOTICE.md).',
    disclaimer: 'Fan-made and community-maintained. Not affiliated with Niantic, Inc. Ingress is a registered trademark of Niantic, Inc. Third-party logos remain the property of their owners; see ASSETS_NOTICE.md.',
  },
  zh: {
    nav: (site) => `[网站](${site}#lang=zh) | [English](README.md) | [中文](README_zh.md) | [更新日志](#更新日志)`,
    generated: '本文件由 `scripts/build.mjs` 从 `data/projects.json` 生成，请勿直接编辑。添加项目请参阅 [contributing.md](contributing.md)。',
    contents: '目录',
    changelog: '更新日志',
    contributors: '贡献者',
    contributorsIntro: '感谢所有帮助改进这份清单的人。提交 PR 的贡献者展示其 GitHub 头像；其他通过联系维护者贡献条目或图标的朋友也列在下方。',
    contributedByPr: '提交 PR',
    contributedDirectly: '联系投稿',
    project: '个项目',
    projects: '个项目',
    maintained: '维护者',
    tags: '标签',
    links: '链接',
    website: '网站',
    added: '收录于',
    updated: '最新提交',
    license: '许可',
    licenseText: 'MIT，仅适用于本仓库原创内容。图标、标志、截图等第三方资产不在授权范围内，详见 [LICENSE](LICENSE) 与 [ASSETS_NOTICE.md](ASSETS_NOTICE.md)。',
    disclaimer: '玩家通过 AI 维护（可能有错）。与 Niantic, Inc. 无官方关联。Ingress 是 Niantic, Inc. 的注册商标。第三方标志归各自所有者所有，见 ASSETS_NOTICE.md。',
  }
};

function renderEntryMarkdown(item, lang) {
  const t = T[lang];
  const lines = [];
  const badges = item.maintainedBy ? `(${t.maintained} [${item.maintainedBy}](https://github.com/${item.maintainedBy}))` : '';
  lines.push(`### [${item.name}](${safeUrl(item.url)})${badges ? ` *${badges}*` : ''}`);
  lines.push('');
  lines.push(itemDescription(item, lang));
  lines.push('');
  if (item.tags && item.tags.length) {
    lines.push(`**${t.tags}:** ${item.tags.map((tag) => `\`${tag}\``).join(' · ')}`);
    lines.push('');
  }
  const links = item.links && item.links.length
    ? item.links.map((link) => `[${linkLabel(link, lang)}](${safeUrl(link.url)})`).join(' · ')
    : `[${t.website}](${safeUrl(item.url)})`;
  lines.push(`**${t.links}:** ${links}`);
  lines.push('');
  if (item.updated) lines.push(`<sub>${t.updated} ${item.updated}</sub>`);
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
  lines.push(t.nav(safeUrl(data.meta.site)));
  lines.push('');
  lines.push(`> ${t.generated}`);
  lines.push('');
  lines.push(`## ${t.contents}`);
  lines.push('');
  for (const category of categories) {
    lines.push(`- [${catTitle(category, lang)}](#${mdAnchor(catTitle(category, lang))})`);
  }
  lines.push(`- [${t.contributors}](#${mdAnchor(t.contributors)})`);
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
  lines.push(`## ${t.contributors}`);
  lines.push('');
  lines.push(t.contributorsIntro);
  lines.push('');
  if (contributors.pullRequests?.length) {
    lines.push(`**${t.contributedByPr}**`);
    lines.push('');
    // GitHub contribution graph via contrib.rocks — avatar wall, no per-person description.
    lines.push('<a href="https://github.com/cantonres/awesome-ingress-gadget/graphs/contributors">');
    lines.push('<img src="https://contrib.rocks/image?repo=cantonres/awesome-ingress-gadget" />');
    lines.push('</a>');
    lines.push('');
  }
  if (contributors.submissions?.length) {
    lines.push(`**${t.contributedDirectly}**`);
    lines.push('');
    lines.push(contributors.submissions.map((c) => {
      if (c.login) return `- <img src="https://github.com/${c.login}.png?size=48" width="32" height="32" alt="@${c.login}"> [@${c.login}](https://github.com/${c.login})`;
      if (c.telegram) return `- [@${c.telegram}](https://t.me/${c.telegram}) (Telegram)`;
      return '';
    }).filter(Boolean).join('\n'));
    lines.push('');
  }
  lines.push(`## ${t.changelog}`);
  lines.push('');
  lines.push(CHANGELOG[lang]);
  lines.push('');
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

function imageSrc(image) {
  const raw = String(image ?? '').trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^assets\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(raw)) return raw;
  unsafeUrlCount++;
  console.warn(`  [warn] unsafe image path rejected: ${raw.slice(0, 80)}`);
  return '';
}

// Serialized into an inline <script>; escape "<" so data can never close the script element.
function communitiesForScript() {
  const entries = communities.map((community) => ({
    id: community.id,
    group: community.group || community.id,
    faction: community.faction || null,
    name: community.name,
    name_zh: community.name_zh,
    website: community.website ? safeUrl(community.website) : '',
    logo: imageSrc(community.logo),
    lat: community.position.lat,
    lng: community.position.lng
  }));
  return JSON.stringify(entries).replaceAll('<', '\\u003c');
}

function inferFaction(community) {
  if (community.faction === 'res' || community.faction === 'enl') return community.faction;
  const name = [community.name, community.id, community.name_zh].join(' ').toLowerCase();
  if (/enlightened|\benl\b|enlightenedcn/.test(name)) return 'enl';
  if (/resistance|resistencia|resistenza|résistance|反抗|抵抗|藍營|蓝营|\bres\b/.test(name)) return 'res';
  const desc = [community.description, community.description_zh].join(' ').toLowerCase();
  if (/enlightened|启蒙/.test(desc)) return 'enl';
  if (/resistance|抵抗/.test(desc)) return 'res';
  return 'none';
}

function emblemsForScript() {
  const entries = communities.map((community) => ({
    id: community.id,
    name: community.name,
    name_zh: community.name_zh,
    website: community.website ? safeUrl(community.website) : '',
    logo: imageSrc(community.logo),
    faction: inferFaction(community),
    group: community.group || '',
    region: community.region || '',
    region_zh: community.region_zh || '',
    country: (community.region || '').split(',').pop().trim(),
    description: community.description || '',
    description_zh: community.description_zh || ''
  }));
  return JSON.stringify(entries).replaceAll('<', '\\u003c');
}

function buildCardHtml(item) {
  const parts = [];
  const searchTerms = [item.name, item.description, item.description_zh, ...(item.tags || [])]
    .filter(Boolean).join(' ').toLowerCase();
  parts.push(`<article class="card" data-search="${escapeAttr(searchTerms)}">`);
  parts.push(`  <img class="card-img" src="${escapeAttr(imageSrc(item.image))}" alt="${escapeAttr(item.name)}" loading="lazy">`);
  parts.push('  <div class="card-body">');
  parts.push('    <div class="card-head">');
  parts.push(`      <h3><a href="${escapeAttr(safeUrl(item.url))}" target="_blank" rel="noopener">${escapeHtml(item.name)}</a></h3>`);
  if (item.maintainedBy) {
    parts.push(`      <span class="badge-own" ${biAttr('Maintained by ' + item.maintainedBy, '由 ' + item.maintainedBy + ' 维护')}>${escapeHtml('by ' + item.maintainedBy)}</span>`);
  }
  parts.push('    </div>');
  const links = item.links && item.links.length ? item.links : [{ label: 'Website', label_zh: '网站', url: item.url }];
  parts.push('    <div class="card-links">' + links.map((link) => {
    const label = linkLabel(link, 'en');
    const labelZh = linkLabel(link, 'zh');
    return `<a href="${escapeAttr(safeUrl(link.url))}" target="_blank" rel="noopener"><span ${biAttr(label, labelZh)}>${escapeHtml(label)}</span> ↗</a>`;
  }).join('') + '</div>');
  parts.push(`    <p class="card-desc" ${biAttr(item.description, item.description_zh)}>${escapeHtml(item.description)}</p>`);
  if (item.tags && item.tags.length) {
    parts.push('    <div class="card-tags">' + item.tags.map((tag) => `<button type="button" class="tag" data-tag="${escapeAttr(tag)}" title="Filter by ${escapeAttr(tag)}">${escapeHtml(tag)}</button>`).join('') + '</div>');
  }
  if (item.updated) {
    const commitText = `commit ${item.updated}`;
    const commitZh = `最新提交 ${item.updated}`;
    parts.push(`    <div class="card-meta"><span ${biAttr(commitText, commitZh)}>${escapeHtml(commitText)}</span></div>`);
  }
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

// First commit timestamp (Unix seconds, UTC) for each key, from the git history of a data file.
// Empty map when git history is unavailable (e.g. a shallow clone) — buildFeed falls back to `added`.
// Cached per file: buildFeed runs for both languages (and the tests call it several times).
const firstCommitCache = new Map();

function firstCommitTimes(file, keysOf) {
  if (firstCommitCache.has(file)) return firstCommitCache.get(file);
  const map = new Map();
  let log;
  try {
    log = execFileSync('git', ['log', '--reverse', '--format=%H|%ct', '--', file], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    })
      .trim()
      .split('\n')
      .filter(Boolean);
  } catch {
    console.warn(`  [warn] git history unavailable for ${file} — RSS pubDate falls back to added dates`);
    firstCommitCache.set(file, map);
    return map;
  }
  for (const line of log) {
    const [hash, ts] = line.split('|');
    let snapshot;
    try {
      snapshot = JSON.parse(
        execFileSync('git', ['show', `${hash}:${file}`], {
          cwd: root,
          encoding: 'utf8',
          maxBuffer: 64 * 1024 * 1024,
          stdio: ['ignore', 'pipe', 'ignore']
        })
      );
    } catch {
      continue;
    }
    for (const key of keysOf(snapshot)) {
      if (!map.has(key)) map.set(key, Number(ts));
    }
  }
  firstCommitCache.set(file, map);
  return map;
}

function projectFirstCommitTimes() {
  return firstCommitTimes('data/projects.json', (snapshot) =>
    snapshot.categories.flatMap((category) => category.items.map((item) => item.name))
  );
}

function communityFirstCommitTimes() {
  return firstCommitTimes('data/communities.json', (snapshot) =>
    (snapshot.communities || []).map((community) => community.id)
  );
}

// RSS keeps only the newest entries; the cut is rounded to whole UTC days so a busy day is never split.
export const FEED_ITEM_LIMIT = 50;

export function trimFeedEntries(entries, limit = FEED_ITEM_LIMIT) {
  if (entries.length <= limit) return entries;
  const cutoffDay = entries[limit - 1].date.toISOString().slice(0, 10);
  let end = limit;
  while (end < entries.length && entries[end].date.toISOString().slice(0, 10) === cutoffDay) end += 1;
  return entries.slice(0, end);
}

export function buildFeed(lang, limit = FEED_ITEM_LIMIT) {
  const isZh = lang === 'zh';
  const site = safeUrl(data.meta.site);
  // feed.xml is the Chinese edition; feed_en.xml is the English edition.
  const feedFile = isZh ? 'feed.xml' : 'feed_en.xml';
  const feedUrl = new URL(feedFile, site).href;
  const channelTitle = isZh ? `${data.meta.name}（中文）` : data.meta.name;
  const channelDescription = isZh ? data.meta.description_zh : data.meta.description;
  const projectTimes = projectFirstCommitTimes();
  const communityTimes = communityFirstCommitTimes();
  const communitiesTitle = isZh ? loaded.communities.meta.name_zh : loaded.communities.meta.name;
  const projectsSource = isZh ? '项目' : 'Projects';
  const entries = [
    ...categories.flatMap((category) =>
      category.items.map((item) => {
        const ts = projectTimes.get(item.name);
        // Use the project's first commit time (git stores it with a local offset; Unix seconds are UTC).
        // Fall back to the added date at UTC midnight when git history is unavailable.
        const date = ts ? new Date(ts * 1000) : new Date(`${item.added}T00:00:00Z`);
        const categoryTitle = isZh ? category.title_zh : category.title;
        return {
          name: item.name,
          date,
          title: `${item.name} — ${categoryTitle}`,
          link: safeUrl(item.url),
          guid: `${site}#${slugify(item.name)}`,
          description: isZh ? item.description_zh : item.description,
          // Scheme C: source tag plus the site category (communities only need the one label).
          categories: [projectsSource, categoryTitle]
        };
      })
    ),
    ...communities.map((community) => {
      const ts = communityTimes.get(community.id);
      const date = ts ? new Date(ts * 1000) : new Date(`${community.added}T00:00:00Z`);
      return {
        name: community.name,
        date,
        title: `${isZh ? community.name_zh : community.name} — ${communitiesTitle}`,
        link: community.website ? safeUrl(community.website) : `${site}#lang=${lang}&view=communities`,
        guid: `${site}#community-${community.id}`,
        description: isZh ? community.description_zh : community.description,
        categories: [communitiesTitle]
      };
    })
  ].sort((a, b) => b.date - a.date || a.name.localeCompare(b.name));
  const items = trimFeedEntries(entries, limit)
    .map((entry) => {
      const pubDate = entry.date.toUTCString();
      return [
        '    <item>',
        `      <title>${escapeXml(entry.title)}</title>`,
        `      <link>${escapeXml(entry.link)}</link>`,
        `      <guid isPermaLink="false">${escapeXml(entry.guid)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        ...entry.categories.map((label) => `      <category>${escapeXml(label)}</category>`),
        `      <description>${escapeXml(entry.description)}</description>`,
        '    </item>'
      ].join('\n');
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(channelTitle)}</title>
    <link>${escapeXml(site)}</link>
    <description>${escapeXml(channelDescription)}</description>
    <language>${isZh ? 'zh-CN' : 'en'}</language>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
}

function buildTagCloudHtml() {
  const counts = new Map();
  for (const category of categories) {
    for (const item of category.items) {
      for (const tag of item.tags) counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  const max = Math.max(...counts.values(), 1);
  const min = Math.min(...counts.values(), 1);
  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return entries
    .map(([tag, count]) => {
      // Five font-size steps from 11px to 17px, linearly scaled by frequency.
      const step = max === min ? 2 : Math.round((count - min) / (max - min) * 4);
      const size = 11 + step * 1.5;
      return `<button type="button" class="tag cloud-tag" data-tag="${escapeAttr(tag)}" title="Filter by ${escapeAttr(tag)}" style="font-size:${size}px">${escapeHtml(tag)}</button>`;
    })
    .join('\n        ');
}

function buildTocHtml() {
  return categories
    .map((category) => {
      const id = slugify(category.title);
      const emoji = CATEGORY_EMOJI[category.id] || '•';
      return `<a href="#${id}" data-section="${id}"><span class="toc-emoji" aria-hidden="true">${emoji}</span><span class="toc-label" ${biAttr(category.title, category.title_zh)}>${escapeHtml(category.title)}</span><span class="toc-count" aria-label="${category.items.length}">${category.items.length}</span></a>`;
    })
    .join('\n        ');
}

function buildHtml() {
  const toc = buildTocHtml();
  const tagCloud = buildTagCloudHtml();
  const content = buildContentHtml();
  const total = categories.reduce((sum, category) => sum + category.items.length, 0);
  const siteUrl = safeUrl(data.meta.site);
  const ogImage = new URL('assets/og-image.png', siteUrl).href;
  return `<!DOCTYPE html>
<html lang="en" data-faction="prime" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="origin-when-cross-origin">
<meta name="description" content="${escapeHtml(data.meta.description)}" data-en="${escapeAttr(data.meta.description)}" data-zh="${escapeAttr(data.meta.description_zh)}">
<link rel="canonical" href="${escapeAttr(safeUrl(data.meta.site))}">
<link rel="alternate" type="application/rss+xml" title="${escapeHtml(data.meta.name)}（中文） RSS Feed" href="feed.xml" hreflang="zh-CN">
<link rel="alternate" type="application/rss+xml" title="${escapeHtml(data.meta.name)} RSS Feed" href="feed_en.xml" hreflang="en">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${escapeHtml(data.meta.name)}">
<meta property="og:title" content="${escapeHtml(data.meta.name)}" data-en="${escapeAttr(data.meta.name)}" data-zh="Awesome Ingress Gadget（中文）">
<meta property="og:description" content="${escapeHtml(data.meta.description)}" data-en="${escapeAttr(data.meta.description)}" data-zh="${escapeAttr(data.meta.description_zh)}">
<meta property="og:url" content="${escapeAttr(safeUrl(data.meta.site))}">
<meta property="og:image" content="${escapeAttr(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(data.meta.name)}" data-en="${escapeAttr(data.meta.name)}" data-zh="Awesome Ingress Gadget（中文）">
<meta name="twitter:description" content="${escapeHtml(data.meta.description)}" data-en="${escapeAttr(data.meta.description)}" data-zh="${escapeAttr(data.meta.description_zh)}">
<meta name="twitter:image" content="${escapeAttr(ogImage)}">
<title>${escapeHtml(data.meta.name)}</title>
<link rel="icon" type="image/svg+xml" href="assets/favicon.svg">
<link rel="icon" type="image/x-icon" href="favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="assets/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=Figtree:wght@400;500;600&family=Martian+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="vendor/leaflet/leaflet.css">
<link rel="stylesheet" href="vendor/swiper/swiper-bundle.min.css">
<script src="vendor/leaflet/leaflet.js"></script>
<style>
:root{--font-display:"Sora",system-ui,sans-serif;--font-text:"Figtree",system-ui,sans-serif;--font-mono:"Martian Mono",ui-monospace,Menlo,monospace;--accent:#6b3a9e;--accent-rgb:107,58,158;--sub:#b388d9;--sub-rgb:179,136,217;--tag-bg:rgba(var(--accent-rgb),.12);--tag-fg:var(--accent);--own-bg:rgba(245,215,110,.14);--own-fg:#f5d76e;--shadow:0 1px 2px rgba(0,0,0,.22),0 12px 32px rgba(0,0,0,.22)}
/* Faction/theme accent: PRIME violet (from the Ingress Prime logo gradient), ENL green-led, RES blue-led */
html[data-faction="prime"]{--accent:#6b3a9e;--accent-rgb:107,58,158;--sub:#b388d9;--sub-rgb:179,136,217}
html[data-faction="enl"]{--accent:#3ad45a;--accent-rgb:58,212,90;--sub:#0991fd;--sub-rgb:9,145,253}
html[data-faction="res"]{--accent:#0991fd;--accent-rgb:9,145,253;--sub:#3ad45a;--sub-rgb:58,212,90}
/* Theme: dark / light */
html[data-theme="dark"]{--bg:#0f0f0f;--surface:#1b1b1b;--fg:#eef0e3;--muted:#9ba1a5;--border:#333734;--accent-ink:#0f0f0f;--header-bg:rgba(15,15,15,.92);--glow-a:.12}
html[data-theme="light"]{--bg:#ffffff;--surface:#f5f7fa;--fg:#1a1f26;--muted:#4a5561;--border:#d8dee6;--accent-ink:#ffffff;--header-bg:rgba(255,255,255,.92);--glow-a:.10;--shadow:0 1px 2px rgba(16,24,40,.05),0 12px 32px rgba(16,24,40,.08)}
*{box-sizing:border-box}
html{scrollbar-gutter:stable}
body{margin:0;font-family:var(--font-text);color:var(--fg);background:var(--bg);line-height:1.6;font-size:14px;-webkit-font-smoothing:antialiased;transition:background .25s ease,color .25s ease}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
/* Faction-tinted glow, visible on body AND carried by the sticky header */
body::before{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;background:radial-gradient(ellipse 70% 42% at 14% -8%,rgba(var(--accent-rgb),var(--glow-a)),transparent),radial-gradient(ellipse 60% 42% at 88% -4%,rgba(var(--sub-rgb),var(--glow-a)),transparent)}
.layout{position:relative;z-index:1}
.view-tabs{display:flex;gap:24px;margin-bottom:0}
.view-tabs a{position:relative;border:none;background:transparent;color:var(--muted);font-family:var(--font-display);font-size:24px;font-weight:600;letter-spacing:-.03em;padding:0 0 6px;cursor:pointer;line-height:1.3;transition:color .18s ease}
.view-tabs a::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;background:var(--accent);transform:scaleX(0);transform-origin:left;transition:transform .22s ease}
.view-tabs a:hover{color:var(--fg);text-decoration:none}
.view-tabs a.active{color:var(--fg)}
.view-tabs a.active::after{transform:scaleX(1)}
.map-view{display:none;position:relative}
.map-view.active{display:block}
#map{width:100%;height:calc(100vh - 210px);min-height:520px;border:1px solid var(--border);border-radius:8px;background:var(--surface)}
.leaflet-popup-content-wrapper{border-radius:8px;box-shadow:var(--shadow);background:var(--surface);color:var(--fg)}
.leaflet-popup-tip{background:var(--surface)}
.leaflet-popup-content{font-family:var(--font-text);font-size:13px;margin:14px 16px;text-align:center;min-width:180px}
.leaflet-popup-content .popup-logo{display:block;width:88px;height:88px;object-fit:contain;margin:0 auto 10px;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:6px}
.leaflet-popup-content a{color:var(--accent);display:inline-block;margin-top:4px}
.leaflet-popup-content strong{display:block;font-size:15px;margin-bottom:2px;font-family:var(--font-display)}
.community-marker{border-radius:8px;border:2px solid var(--bg);box-shadow:0 2px 6px rgba(0,0,0,.6)}
/* Grouped community marker: two faction logos side by side (RES left, ENL right) */
.group-marker{display:flex;align-items:center;justify-content:center;gap:2px;width:76px;height:44px;padding:3px;background:var(--surface);border:2px solid var(--bg);border-radius:8px;box-shadow:0 2px 6px rgba(0,0,0,.6)}
.group-marker img{width:34px;height:36px;object-fit:contain}
.popup-group{display:flex;gap:16px;justify-content:center;align-items:flex-start;min-width:260px}
.popup-member{flex:1 1 0;min-width:0;text-align:center}
.popup-member .popup-logo{width:76px;height:76px;margin-bottom:6px}
.layout{display:grid;grid-template-columns:260px minmax(0,1fr);max-width:1200px;margin:0 auto;gap:32px;padding:0 24px 32px;position:relative;z-index:1}
.layout>*{min-width:0}
.sidebar{position:sticky;top:0;align-self:start;padding:24px 0 0}
.brand{font-family:var(--font-display);font-size:24px;font-weight:600;letter-spacing:-.03em;margin:0;line-height:1.3;color:var(--fg)}
.tagline{font-family:var(--font-mono);font-size:12px;color:var(--muted);margin:6px 0 16px;line-height:1.3}
.search-label{display:block;font-family:var(--font-mono);font-size:11px;font-weight:500;text-transform:uppercase;letter-spacing:.06em;margin:0 0 6px;color:var(--muted)}
.lang-switch{display:inline-flex;border:1px solid var(--border);border-radius:6px;overflow:hidden;margin-bottom:16px}
.lang-switch button{border:none;background:var(--surface);color:var(--muted);font-family:var(--font-mono);font-size:11px;padding:4px 12px;cursor:pointer;transition:background .15s ease,color .15s ease}
.lang-switch button:hover{background:var(--border);color:var(--fg)}
.lang-switch button.active{background:var(--accent);color:var(--accent-ink);font-weight:500}
.pref-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:18px}
.pref-label{font-family:var(--font-mono);font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.pref-switch{display:inline-flex;border:1px solid var(--border);border-radius:6px;overflow:hidden}
.pref-switch button{border:none;background:var(--surface);color:var(--muted);font-family:var(--font-mono);font-size:11px;padding:4px 10px;cursor:pointer;transition:background .15s ease,color .15s ease}
.pref-switch button:hover{background:var(--border);color:var(--fg)}
.pref-switch button.active{background:var(--accent);color:var(--accent-ink);font-weight:500}
#faction-switch button[data-faction="prime"].active{background:#6b3a9e;color:#ffffff}
#faction-switch button[data-faction="enl"].active{background:#3ad45a;color:#0f0f0f}
#faction-switch button[data-faction="res"].active{background:#0991fd;color:#ffffff}
.search{width:100%;padding:9px 12px;border:1px solid var(--border);border-radius:6px;font-size:13px;background:var(--bg);color:var(--fg);margin-bottom:20px;font-family:inherit}
.search::placeholder{color:var(--muted)}
.search:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-color:var(--accent)}
.toc-title{font-family:var(--font-mono);font-size:11px;font-weight:500;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin:0 0 8px}
.toc{display:flex;flex-direction:column}
.toc[hidden]{display:none}
.toc a.on{background:var(--surface);color:var(--accent)}
.toc a{padding:6px 8px;border-radius:6px;color:var(--fg);font-size:13px;transition:background .15s ease,color .15s ease;display:flex;align-items:center;gap:8px}
.toc a:hover{background:var(--surface);color:var(--accent);text-decoration:none}
.toc-emoji{flex:0 0 auto;font-size:14px;line-height:1}
.toc-label{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
.toc-count{flex:0 0 auto;font-family:var(--font-mono);font-size:10px;line-height:1;color:var(--muted);background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:2px 6px;min-width:20px;text-align:center}
.contribute-cta{display:grid;grid-template-columns:28px minmax(0,1fr) 16px;align-items:center;gap:8px;margin-top:22px;padding:12px;border:1px solid var(--accent);border-radius:8px;background:radial-gradient(ellipse at 0% 0%,rgba(var(--accent-rgb),.16),transparent 70%),var(--surface);color:var(--fg);transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}
.contribute-cta:hover{transform:translateY(-2px);border-color:var(--sub);box-shadow:var(--shadow);text-decoration:none}
.contribute-icon{font-size:20px;color:var(--accent);text-align:center;line-height:1}
.contribute-text{display:flex;flex-direction:column;min-width:0}
.contribute-text strong{font-family:var(--font-display);font-size:13px;font-weight:600;color:var(--fg)}
.contribute-text small{font-size:11px;color:var(--muted);line-height:1.4;margin-top:2px;overflow-wrap:anywhere}
.contribute-arrow{font-size:14px;color:var(--accent)}
.disclaimer{margin-top:24px;padding-top:16px;border-top:1px solid var(--border);font-size:12px;color:var(--muted);line-height:1.7}
.disclaimer a{margin-right:14px;white-space:nowrap}
.content-header{position:sticky;top:0;z-index:10;padding:24px 0 14px;margin-bottom:24px;border-bottom:1px solid var(--border);background:radial-gradient(ellipse 60% 120% at 8% -30%,rgba(var(--accent-rgb),calc(var(--glow-a) * 1.6)),transparent),radial-gradient(ellipse 50% 120% at 92% -30%,rgba(var(--sub-rgb),calc(var(--glow-a) * 1.4)),transparent),var(--header-bg);backdrop-filter:blur(14px);animation:enter .5s ease both}
@keyframes enter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.content-header p{color:var(--muted);margin:0 0 0;font-family:var(--font-mono);font-size:12px;line-height:1.3}
.category{margin-bottom:0;padding-bottom:36px;scroll-margin-top:80px}
.category-head{display:flex;align-items:center;gap:10px;margin-bottom:14px}
.category-head h2{font-family:var(--font-display);font-size:18px;margin:0;font-weight:600;letter-spacing:-.02em}
.count{background:var(--surface);border:1px solid var(--border);border-radius:20px;padding:2px 8px;font-size:11px;color:var(--accent);font-family:var(--font-mono)}
.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.cards>.card:last-child:nth-child(odd){grid-column:1/-1}
.cards>.card:last-child:nth-child(odd) .card-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:20px;align-items:start}
.cards>.card:last-child:nth-child(odd) .card-head{grid-column:1/-1}
.cards>.card:last-child:nth-child(odd) .card-links{grid-column:2;grid-row:2}
.cards>.card:last-child:nth-child(odd) .card-desc{grid-column:1;grid-row:2}
.cards>.card:last-child:nth-child(odd) .card-tags{grid-column:1/-1}
.cards>.card:last-child:nth-child(odd) .card-meta{grid-column:1/-1}
.card{display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px;align-items:start;padding:16px;border:1px solid var(--border);border-radius:8px;background:var(--bg);transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}
.card:hover{transform:translateY(-2px);border-color:var(--accent);box-shadow:var(--shadow);text-decoration:none}
.card:focus-within{border-color:var(--accent);box-shadow:var(--shadow)}
.card-img{width:40px;height:40px;border-radius:6px;object-fit:cover;background:var(--bg);border:1px solid var(--border)}
.card-body{min-width:0}
.card-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:2px}
.card-head h3{font-family:var(--font-display);font-size:15px;margin:0;font-weight:600;letter-spacing:-.01em}
.card-head h3 a{color:var(--fg)}
.card-head h3 a:hover{color:var(--accent)}
.badge-own{background:var(--own-bg);color:var(--own-fg);border-radius:20px;padding:1px 8px;font-family:var(--font-mono);font-size:10px;font-weight:500}
.card-links{display:flex;gap:12px;flex-wrap:wrap;font-family:var(--font-mono);font-size:11px;margin-bottom:6px}
.card-links a{transition:color .15s ease;color:var(--blue)}
.card-desc{font-size:13px;color:var(--muted);margin:0 0 10px}
.card-tags{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.tag{background:var(--tag-bg);color:var(--tag-fg);border:1px solid transparent;border-radius:20px;padding:2px 8px;font-family:var(--font-mono);font-size:10px;cursor:pointer;line-height:1.4;transition:background .15s ease,color .15s ease,border-color .15s ease,transform .12s ease}
.tag:hover{border-color:var(--tag-fg)}
.tag:active{transform:scale(.96)}
.tag:focus-visible{outline:2px solid var(--tag-fg);outline-offset:2px}
.tag.active{background:var(--accent);color:var(--accent-ink)}
/* Tag cloud in the header, right-aligned: frequency-scaled buttons reusing .tag filtering */
.content-header-top{display:flex;align-items:flex-start;gap:24px}
.content-header-top .view-tabs{flex:0 0 auto}
.tag-cloud{display:flex;flex-wrap:wrap;gap:4px 5px;align-items:center;justify-content:flex-end;margin-left:auto;max-width:58%;max-height:56px;overflow-y:auto;scrollbar-width:none;-ms-overflow-style:none;padding-right:2px;-webkit-mask-image:linear-gradient(to bottom,#000 calc(100% - 10px),transparent);mask-image:linear-gradient(to bottom,#000 calc(100% - 10px),transparent)}
.tag-cloud::-webkit-scrollbar{display:none}
.cloud-tag{line-height:1.2;padding:2px 8px;font-weight:500}
.card-meta{font-family:var(--font-mono);font-size:11px;color:var(--muted)}
.empty{display:none;padding:40px;text-align:center;color:var(--muted)}
.card.hidden,.category.hidden{display:none}
@media(max-width:900px){.cards{grid-template-columns:minmax(0,1fr)}}
@media(max-width:760px){.layout{grid-template-columns:minmax(0,1fr);gap:20px;padding:20px 16px}.sidebar{position:static}.toc{flex-direction:row;flex-wrap:wrap;min-width:0}.toc a{padding:12px 0;overflow-wrap:anywhere;min-height:44px;display:flex;align-items:center}.content-header-top{flex-wrap:wrap;gap:6px}.tag-cloud{flex-basis:100%;max-width:100%;margin-left:0;justify-content:flex-start;max-height:44px}.content-header,.card-body{min-width:0}.card-desc,.content-header p{overflow-wrap:anywhere}.card{grid-template-columns:40px minmax(0,1fr);gap:10px}.card-img{width:40px;height:40px}.lang-switch button{min-height:44px;padding:0 14px}.pref-switch button{min-height:44px;padding:0 14px}.tag{min-height:44px;display:inline-flex;align-items:center;padding:0 12px}.cloud-tag{min-height:30px;padding:2px 8px}.card-links a{min-height:44px;display:inline-flex;align-items:center}.card-head h3 a{min-height:44px;display:inline-flex;align-items:center}.contribute-cta{min-height:44px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
/* ---------- Emblem Wall view ---------- */
.emblems-view{display:none}
.emblems-view.active{display:block}
.em-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 16px}
.em-seg{display:inline-flex;border:1px solid var(--border);border-radius:999px;padding:3px}
.em-view-btn{border:0;background:transparent;color:var(--muted);font-size:12.5px;padding:6px 14px;border-radius:999px;cursor:pointer;transition:color .18s ease,background .18s ease}
.em-view-btn:hover{color:var(--fg)}
.em-view-btn.on{background:var(--accent);color:var(--accent-ink)}
.em-chips{display:flex;gap:6px;flex-wrap:wrap}
.em-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--border);background:transparent;color:var(--muted);border-radius:999px;padding:6px 11px;font-size:12px;cursor:pointer;transition:color .18s ease,border-color .18s ease,background .18s ease}
.em-chip i{width:6px;height:6px;border-radius:50%;background:var(--muted);display:inline-block}
.em-chip[data-fac="res"] i{background:#0991fd}
.em-chip[data-fac="enl"] i{background:#3ad45a}
.em-chip b{font-weight:500;color:var(--muted);font-variant-numeric:tabular-nums}
.em-chip:hover{color:var(--fg);border-color:var(--fg)}
.em-chip.on{color:var(--fg);border-color:var(--accent);background:rgba(var(--accent-rgb),.12)}
.em-chip.on b{color:var(--fg)}
.em-country{appearance:none;background:transparent;color:var(--muted);border:1px solid var(--border);border-radius:999px;padding:7px 12px;font-size:12px;outline:none;max-width:180px}
.em-country option{background:var(--surface);color:var(--fg)}
.em-count{margin-left:auto;font-family:var(--font-mono);font-size:11px;color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums}
.em-pane{display:none}
.em-pane.active{display:block}
#em-wall{position:relative;min-height:160px}
:root{--em-frame-bg:linear-gradient(180deg,#171b24 0%,#0e1117 100%);--em-frame-ink:#eef0f4;--em-frame-muted:#9aa1b0;--em-cap-bg:linear-gradient(180deg,transparent,rgba(6,7,10,.92) 62%);--em-frame-shadow:0 24px 40px -30px rgba(0,0,0,.6);--em-hover-shadow:0 14px 26px -20px rgba(0,0,0,.6)}
html[data-theme="light"]{--em-frame-bg:linear-gradient(180deg,#ffffff 0%,#edf1f6 100%);--em-frame-ink:#1a1f26;--em-frame-muted:#4a5561;--em-cap-bg:linear-gradient(180deg,transparent,rgba(255,255,255,.96) 62%);--em-frame-shadow:0 24px 40px -30px rgba(16,24,40,.18);--em-hover-shadow:0 14px 26px -20px rgba(16,24,40,.28)}
.em-tile{width:112px;height:112px;margin:0;padding:0;border:0;background:transparent;cursor:pointer;display:block;position:relative;border-radius:14px;overflow:hidden;transition:transform .18s cubic-bezier(.2,.8,.2,1)}
.em-tile-in{position:absolute;inset:0;border-radius:14px;border:1px solid var(--border);background:var(--em-frame-bg);display:flex;align-items:center;justify-content:center;transition:border-color .18s ease,box-shadow .18s ease}
.em-tile img{width:64%;height:64%;object-fit:contain;transition:transform .24s ease}
.em-tile:hover{transform:translateY(-2px)}
.em-tile:hover .em-tile-in{border-color:var(--accent);box-shadow:var(--em-hover-shadow)}
.em-tile:hover img{transform:scale(1.03)}
.em-tile .em-dot{position:absolute;top:8px;right:8px;width:5px;height:5px;border-radius:50%;opacity:.85}
.em-tile[data-fac="res"] .em-dot{background:#0991fd}
.em-tile[data-fac="enl"] .em-dot{background:#3ad45a}
.em-tile .em-cap{position:absolute;left:0;right:0;bottom:0;padding:16px 6px 6px;text-align:center;font-size:10px;line-height:1.3;color:var(--em-frame-ink);opacity:0;transform:translateY(3px);background:var(--em-cap-bg);transition:opacity .18s ease,transform .18s ease;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.em-tile:hover .em-cap{opacity:.95;transform:none}
.em-empty{color:var(--muted);font-size:13px;padding:40px 0;text-align:center}
.em-swiper{width:100%;height:420px;overflow:hidden;cursor:grab}
.em-swiper:active{cursor:grabbing}
.em-slide{width:250px;height:300px;display:flex;align-items:center;justify-content:center}
.em-plate{position:relative;width:250px;height:250px;border-radius:18px;display:flex;align-items:center;justify-content:center;background:var(--em-frame-bg);border:1px solid var(--border);box-shadow:var(--em-frame-shadow);transition:border-color .18s ease}
.swiper-slide-active .em-plate{border-color:var(--accent)}
.em-plate img{width:62%;height:62%;object-fit:contain;pointer-events:none;transition:transform .24s ease}
.swiper-slide-active:hover .em-plate img{transform:scale(1.02)}
.em-name{position:absolute;left:16px;right:16px;bottom:14px;text-align:center;font-size:11px;color:var(--em-frame-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.swiper-slide-active .em-name{color:var(--em-frame-ink)}
.em-flow-bar{display:flex;align-items:center;justify-content:center;gap:14px;font-family:var(--font-mono);font-size:11px;color:var(--muted)}
.em-flow-btn{width:36px;height:36px;border-radius:50%;border:1px solid var(--border);background:transparent;color:var(--muted);cursor:pointer;font-size:14px;line-height:1}
.em-flow-btn:hover{color:var(--fg);border-color:var(--accent)}
.em-flow-pos{min-width:60px;text-align:center;font-variant-numeric:tabular-nums}
.em-idx-group{display:grid;grid-template-columns:40px 1fr;gap:6px;padding:14px 0;border-top:1px solid var(--border)}
.em-idx-letter{font-family:var(--font-display);font-size:20px;font-weight:600;color:var(--muted);line-height:1.2;padding-top:2px}
.em-idx-rows{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:0 18px}
.em-idx-row{display:flex;align-items:center;gap:10px;padding:6px 6px;margin:0 -6px;border-radius:6px;border:0;background:transparent;text-align:left;cursor:pointer;width:calc(100% + 12px);color:var(--fg)}
.em-idx-row:hover{background:var(--surface)}
.em-idx-row img{width:26px;height:26px;object-fit:contain;flex:0 0 auto;background:#141821;border-radius:6px;padding:3px}
.em-idx-name{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.em-idx-name small{color:var(--muted);margin-left:6px;font-size:10.5px}
.em-idx-region{margin-left:auto;font-family:var(--font-mono);font-size:10px;color:var(--muted);white-space:nowrap;padding-left:8px}
.em-lb[hidden]{display:none}
.em-lb{position:fixed;inset:0;z-index:100;display:flex;align-items:center;justify-content:center;padding:24px}
.em-lb-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.62);backdrop-filter:blur(6px)}
.em-lb-panel{position:relative;width:min(880px,100%);max-height:92vh;overflow:auto;background:var(--surface);border:1px solid var(--border);border-radius:18px;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);box-shadow:0 40px 90px -40px rgba(0,0,0,.8)}
.em-lb-close{position:absolute;top:12px;right:12px;width:36px;height:36px;border-radius:50%;border:1px solid var(--border);background:var(--surface);color:var(--muted);cursor:pointer;font-size:18px;line-height:1;z-index:2}
.em-lb-close:hover{color:var(--fg);border-color:var(--accent)}
.em-lb-left{padding:24px;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;border-right:1px solid var(--border)}
.em-lb-hero{width:100%;aspect-ratio:1/1;max-width:300px;border-radius:16px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#0e1117;border:1px solid var(--border);transition:background .2s ease,border-radius .2s ease}
.em-lb-hero img{width:70%;height:70%;object-fit:contain;transition:border-radius .2s ease}
.em-lb-hero.light{background:#f2f3f5}
.em-lb-hero.round{border-radius:50%}
.em-lb-hero.round img{border-radius:50%;width:76%;height:76%}
.em-lb-variants{display:flex;gap:10px;justify-content:center}
.em-lb-var{position:relative;width:82px;height:82px;border-radius:10px;padding:0;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;border:1px solid var(--border);background:#0e1117;transition:border-color .18s ease,transform .18s ease}
.em-lb-var:hover{transform:translateY(-2px);border-color:var(--accent)}
.em-lb-var img{width:62%;height:62%;object-fit:contain;pointer-events:none}
.em-lb-var.light{background:#f2f3f5}
.em-lb-var.round{border-radius:50%}
.em-lb-var.round img{border-radius:50%;width:78%;height:78%}
.em-lb-var.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}
.em-lb-var span{position:absolute;left:0;right:0;bottom:0;padding:2px 0 3px;font-size:9px;text-align:center;letter-spacing:.06em;color:var(--muted);background:rgba(0,0,0,.55)}
.em-lb-var.light span{background:rgba(255,255,255,.75);color:#555}
.em-lb-right{padding:32px 26px 22px;display:flex;flex-direction:column;gap:8px}
.em-lb-fac{display:inline-flex;align-items:center;gap:8px;font-family:var(--font-mono);font-size:11px;letter-spacing:.16em;color:var(--muted);text-transform:uppercase}
.em-lb-fac i{width:8px;height:8px;border-radius:50%;background:var(--muted);display:inline-block}
.em-lb-fac.res i{background:#0991fd}
.em-lb-fac.enl i{background:#3ad45a}
.em-lb-right h2{margin:4px 0 0;font-family:var(--font-display);font-size:22px;font-weight:600;letter-spacing:-.02em;line-height:1.25}
.em-lb-zh{color:var(--muted);font-size:13px}
.em-lb-desc{color:var(--fg);opacity:.85;font-size:13px;line-height:1.75;margin:8px 0 0}
.em-lb-region{margin-top:8px;font-family:var(--font-mono);font-size:11px;color:var(--muted)}
.em-lb-link{display:inline-flex;align-items:center;gap:6px;margin-top:12px;width:fit-content;padding:9px 16px;border-radius:8px;border:1px solid var(--border);text-decoration:none;font-size:12.5px;color:var(--fg)}
.em-lb-link:hover{background:var(--accent);color:var(--accent-ink);border-color:var(--accent);text-decoration:none}
.em-lb-nav{margin-top:auto;padding-top:18px;display:flex;align-items:center;gap:12px;font-family:var(--font-mono);font-size:11px;color:var(--muted)}
.em-lb-nav button{width:34px;height:34px;border-radius:50%;border:1px solid var(--border);background:transparent;color:var(--muted);cursor:pointer}
.em-lb-nav button:hover{color:var(--fg);border-color:var(--accent)}
@media(max-width:760px){.em-lb-panel{grid-template-columns:1fr}.em-lb-left{border-right:0;border-bottom:1px solid var(--border)}.em-idx-group{grid-template-columns:28px 1fr}.em-idx-region{display:none}.em-swiper{height:380px}.em-slide{width:220px;height:270px}.em-plate{width:220px;height:220px}}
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
      <div class="pref-row">
      <div class="pref-switch" id="faction-switch" role="group" aria-label="Accent colour">
        <button type="button" data-faction="prime" class="active" title="Ingress Prime">PRIME</button>
        <button type="button" data-faction="enl" title="Enlightened">ENL</button>
        <button type="button" data-faction="res" title="Resistance">RES</button>
      </div>
      <span class="pref-label" ${biAttr('Theme colour', '主题色')}>Theme colour</span>
      <div class="pref-switch" id="theme-switch" role="group" aria-label="Color theme">
        <button type="button" data-theme="dark" class="active" title="Dark">Dark</button>
        <button type="button" data-theme="light" title="Light">Light</button>
      </div>
    </div>
    <label class="search-label" for="search" ${biAttr('Search projects', '搜索项目')}>Search projects</label>
    <input id="search" class="search" type="search" data-ph-en="Search ${total} projects…" data-ph-zh="搜索 ${total} 个项目…" placeholder="Search ${total} projects…" aria-label="Search">
    <p class="toc-title" ${biAttr('Contents', '目录')}>Contents</p>
    <nav class="toc" id="cat-toc">
        ${toc}
    </nav>
    <nav class="toc" id="em-toc" hidden aria-label="Emblem views">
      <a href="#em-wall" data-em-view="wall" class="on"><span class="toc-emoji" aria-hidden="true">🧩</span><span class="toc-label" ${biAttr('Wall', '墙')}>Wall</span><span class="toc-count">${communities.length}</span></a>
      <a href="#em-flow" data-em-view="flow"><span class="toc-emoji" aria-hidden="true">🎞️</span><span class="toc-label" ${biAttr('Cover Flow', 'Cover Flow')}>Cover Flow</span><span class="toc-count">${communities.length}</span></a>
      <a href="#em-index" data-em-view="index"><span class="toc-emoji" aria-hidden="true">🔤</span><span class="toc-label" ${biAttr('Index', '索引')}>Index</span><span class="toc-count">${communities.length}</span></a>
    </nav>
    <a class="contribute-cta" id="contribute-cta" href="https://github.com/cantonres/awesome-ingress-gadget/blob/main/contributing.md" target="_blank" rel="noopener">
      <span class="contribute-icon" aria-hidden="true">✦</span>
      <span class="contribute-text">
        <strong id="contribute-title" ${biAttr('Contribute a project', '欢迎提交项目')}>Contribute a project</strong>
        <small id="contribute-sub" ${biAttr('Found a gadget we are missing? Add it to the list.', '发现遗漏的小玩意儿？把它加入清单。')}>Found a gadget we are missing? Add it to the list.</small>
      </span>
      <span class="contribute-arrow" aria-hidden="true">↗</span>
    </a>
    <div class="disclaimer">
      <span ${biAttr('Maintained by players with AI (errors possible). Not affiliated with Niantic, Inc. Ingress is a registered trademark of Niantic, Inc.', '玩家通过 AI 维护（可能有错）。与 Niantic, Inc. 无官方关联。Ingress 是 Niantic, Inc. 的注册商标。')}>Maintained by players with AI (errors possible). Not affiliated with Niantic, Inc. Ingress is a registered trademark of Niantic, Inc.</span>
      <br><br>
      <a id="changelog-link" href="https://github.com/cantonres/awesome-ingress-gadget/blob/main/README.md#changelog" data-en-href="https://github.com/cantonres/awesome-ingress-gadget/blob/main/README.md#changelog" data-zh-href="https://github.com/cantonres/awesome-ingress-gadget/blob/main/README_zh.md#%E6%9B%B4%E6%96%B0%E6%97%A5%E5%BF%97" target="_blank" rel="noopener"><span ${biAttr('What’s new', '更新日志')}>What’s new</span> ↗</a>
      <a id="feed-link" href="feed_en.xml" data-en-href="feed_en.xml" data-zh-href="feed.xml" type="application/rss+xml"><span ${biAttr('RSS feed', 'RSS 订阅')}>RSS feed</span> ↗</a>
      <a href="https://github.com/cantonres/awesome-ingress-gadget/blob/main/ASSETS_NOTICE.md" target="_blank" rel="noopener"><span ${biAttr('Assets & credits', '资产与版权')}>Assets & credits</span> ↗</a>
      <a href="https://github.com/cantonres/awesome-ingress-gadget" target="_blank" rel="noopener"><span ${biAttr('Source on GitHub', 'GitHub 仓库')}>Source on GitHub</span> ↗</a>
    </div>
  </aside>
  <main>
    <div class="content-header">
      <div class="content-header-top">
        <div class="view-tabs" role="tablist">
          <a class="active" href="#lang=en&view=projects" data-view-href="projects" data-view="projects" role="tab" aria-selected="true"><span ${biAttr('Projects', '项目')}>Projects</span></a>
          <a href="#lang=en&view=communities" data-view-href="communities" data-view="communities" role="tab" aria-selected="false"><span ${biAttr('Regional Communities', '地区社群')}>Regional Communities</span></a>
          <a href="#lang=en&view=emblems" data-view-href="emblems" data-view="emblems" role="tab" aria-selected="false"><span ${biAttr('Emblem Wall', '徽标墙')}>Emblem Wall</span></a>
        </div>
        <div class="tag-cloud" id="tag-cloud">
          ${tagCloud}
        </div>
      </div>
      <p id="view-sub" ${biAttr(total + ' curated projects across ' + categories.length + ' categories.', '共 ' + total + ' 个项目，' + categories.length + ' 个分类。')}>${total} curated projects across ${categories.length} categories.</p>
    </div>
    <div id="projects-view" class="projects-view">
    ${content}
    <div class="empty" id="empty" ${biAttr('No projects match your search.', '没有匹配的项目。')}>No projects match your search.</div>
    </div>
    <div id="communities-view" class="map-view">
      <div id="map"></div>
    </div>
    <div id="emblems-view" class="emblems-view">
      <div class="em-toolbar">
        <div class="em-seg" role="tablist" aria-label="Emblem views">
          <button type="button" class="em-view-btn on" data-em-view="wall" role="tab" aria-selected="true"><span ${biAttr('Wall', '墙')}>Wall</span></button>
          <button type="button" class="em-view-btn" data-em-view="flow" role="tab" aria-selected="false"><span ${biAttr('Cover Flow', 'Cover Flow')}>Cover Flow</span></button>
          <button type="button" class="em-view-btn" data-em-view="index" role="tab" aria-selected="false"><span ${biAttr('Index', '索引')}>Index</span></button>
        </div>
        <div class="em-chips" id="em-chips" role="group" aria-label="Faction">
          <button type="button" class="em-chip on" data-fac="all"><span ${biAttr('All', '全部')}>All</span> <b data-n="all"></b></button>
          <button type="button" class="em-chip" data-fac="res"><i></i>RES <b data-n="res"></b></button>
          <button type="button" class="em-chip" data-fac="enl"><i></i>ENL <b data-n="enl"></b></button>
          <button type="button" class="em-chip" data-fac="none"><i></i><span ${biAttr('Community', '社区')}>Community</span> <b data-n="none"></b></button>
        </div>
        <select class="em-country" id="em-country" aria-label="Country"><option value="all" ${biAttr('All countries', '全部国家')}>All countries</option></select>
        <span class="em-count" id="em-count"></span>
      </div>
      <div class="em-pane active" id="em-wall-view"><div id="em-wall"></div></div>
      <div class="em-pane" id="em-flow-view">
        <div class="swiper em-swiper" id="em-swiper"><div class="swiper-wrapper" id="em-flow-wrapper"></div></div>
        <div class="em-flow-bar">
          <button type="button" class="em-flow-btn" id="em-flow-prev" aria-label="Previous">←</button>
          <span class="em-flow-pos" id="em-flow-pos">— / —</span>
          <button type="button" class="em-flow-btn" id="em-flow-next" aria-label="Next">→</button>
          <span ${biAttr('Drag · wheel · ← → · Enter', '拖动 · 滚轮 · ← → · Enter')}>Drag · wheel · ← → · Enter</span>
        </div>
      </div>
      <div class="em-pane" id="em-index-view"><div id="em-index"></div></div>
    </div>
  </main>
</div>

<div class="em-lb" id="em-lb" hidden role="dialog" aria-modal="true" aria-label="Emblem details">
  <div class="em-lb-backdrop" id="em-lb-backdrop"></div>
  <div class="em-lb-panel">
    <button type="button" class="em-lb-close" id="em-lb-close" aria-label="Close">×</button>
    <div class="em-lb-left">
      <div class="em-lb-hero" id="em-lb-hero"><img id="em-lb-hero-img" alt=""/></div>
      <div class="em-lb-variants" role="group" aria-label="Background">
        <button type="button" class="em-lb-var on" data-v="dark" aria-pressed="true"><img alt=""/><span ${biAttr('Dark', '深底')}>Dark</span></button>
        <button type="button" class="em-lb-var light" data-v="light" aria-pressed="false"><img alt=""/><span ${biAttr('Light', '白底')}>Light</span></button>
        <button type="button" class="em-lb-var round" data-v="round" aria-pressed="false"><img alt=""/><span ${biAttr('Circle', '圆形')}>Circle</span></button>
      </div>
    </div>
    <div class="em-lb-right">
      <div class="em-lb-fac" id="em-lb-fac"><i></i><span></span></div>
      <h2 id="em-lb-name"></h2>
      <div class="em-lb-zh" id="em-lb-zh"></div>
      <p class="em-lb-desc" id="em-lb-desc"></p>
      <div class="em-lb-region" id="em-lb-region"></div>
      <a class="em-lb-link" id="em-lb-link" target="_blank" rel="noopener">↗</a>
      <div class="em-lb-nav">
        <button type="button" id="em-lb-prev" aria-label="Previous">←</button>
        <span id="em-lb-pos"></span>
        <button type="button" id="em-lb-next" aria-label="Next">→</button>
      </div>
    </div>
  </div>
</div>

<script src="vendor/swiper/swiper-bundle.min.js"></script>
<script src="vendor/isotope/isotope.pkgd.min.js"></script>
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

  function writeHash(lang, section, view){
    var parts = ['lang=' + lang];
    if(section) parts.push('section=' + section);
    if(view && view !== 'projects') parts.push('view=' + view);
    var next = '#' + parts.join('&');
    if(location.hash !== next){
      history.replaceState(null, '', next);
    }
    // Keep shareable hrefs on the view tabs in sync with the current language.
    document.querySelectorAll('.view-tabs a[data-view-href]').forEach(function(a){
      var v = a.getAttribute('data-view-href');
      a.href = '#lang=' + lang + (v === 'projects' ? '' : '&view=' + v);
    });
  }

  function setLang(lang, updateHash){
    if(lang !== 'zh' && lang !== 'en') lang = 'en';
    document.documentElement.lang = (lang === 'zh' ? 'zh-CN' : 'en');
    nodes.forEach(function(node){
      var value = node.getAttribute('data-' + lang);
      if(node.tagName === 'META') node.setAttribute('content', value);
      else node.textContent = value;
    });
    buttons.forEach(function(button){
      button.classList.toggle('active', button.getAttribute('data-lang') === lang);
    });
    input.placeholder = input.getAttribute('data-ph-' + lang);
    var changelogLink = document.getElementById('changelog-link');
    if(changelogLink) changelogLink.href = changelogLink.getAttribute('data-' + lang + '-href');
    var feedLink = document.getElementById('feed-link');
    if(feedLink) feedLink.href = feedLink.getAttribute('data-' + lang + '-href');
    filter();
    var section = parseHash().section;
    var currentView = document.getElementById('communities-view') && document.getElementById('communities-view').classList.contains('active') ? 'communities'
      : (document.getElementById('emblems-view') && document.getElementById('emblems-view').classList.contains('active') ? 'emblems' : 'projects');
    if(updateHash) writeHash(lang, section, parseHash().view || currentView);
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

  document.querySelectorAll('.toc a[data-section]').forEach(function(link){
    link.addEventListener('click', function(e){
      e.preventDefault();
      var section = link.getAttribute('data-section');
      var currentLang = document.documentElement.lang === 'zh-CN' ? 'zh' : 'en';
      // The table of contents stays visible on the map view: clicking a category there switches
      // back to the projects list first, then scrolls to the (otherwise hidden) section.
      var cv = document.getElementById('communities-view');
      var ev = document.getElementById('emblems-view');
      if(((cv && cv.classList.contains('active')) || (ev && ev.classList.contains('active'))) && typeof setView === 'function') setView('projects', false);
      writeHash(currentLang, section);
      var target = document.getElementById(section);
      if(target) target.scrollIntoView({behavior:'smooth', block:'start'});
    });
  });

  input.addEventListener('input', function(){
    syncTags();
    filter();
    emFilter();
  });

  function syncTags(){
    var terms = input.value.trim().toLowerCase().split(/\\s+/).filter(Boolean);
    document.querySelectorAll('.tag').forEach(function(tag){
      tag.classList.toggle('active', terms.indexOf(tag.getAttribute('data-tag').toLowerCase()) !== -1);
    });
  }

  document.querySelectorAll('.tag').forEach(function(tag){
    tag.addEventListener('click', function(){
      var value = tag.getAttribute('data-tag');
      var terms = input.value.trim().toLowerCase().split(/\\s+/).filter(Boolean);
      var idx = terms.indexOf(value.toLowerCase());
      if(idx !== -1) terms.splice(idx, 1);
      else terms.push(value.toLowerCase());
      input.value = terms.join(' ');
      syncTags();
      filter();
      // A header cloud tag should reveal the filtered projects, not the map view.
      if(tag.classList.contains('cloud-tag') && typeof setView === 'function') setView('projects', true);
    });
  });

  // Shuffle the header tag cloud on every page load so long-tail tags can surface.
  // Font size (set at build time from frequency) is unaffected by the shuffle.
  (function(){
    var cloud = document.getElementById('tag-cloud');
    if(!cloud || cloud.children.length < 2) return;
    var items = Array.prototype.slice.call(cloud.children);
    for(var i = items.length - 1; i > 0; i--){
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = items[i]; items[i] = items[j]; items[j] = tmp;
    }
    var frag = document.createDocumentFragment();
    items.forEach(function(el){ frag.appendChild(el); });
    cloud.appendChild(frag);
  })();

  window.addEventListener('hashchange', function(){
    var params = parseHash();
    setLang(params.lang || 'en', false);
    setView(params.view || 'projects', false);
    if(params.section){
      var target = document.getElementById(params.section);
      if(target) target.scrollIntoView({behavior:'smooth', block:'start'});
    }
  });

  setLang(parseHash().lang || 'en', true);

  // ---- View switching: projects <-> regional communities map ----
  var viewTabs = Array.prototype.slice.call(document.querySelectorAll('.view-tabs a'));
  var projectsView = document.getElementById('projects-view');
  var communitiesView = document.getElementById('communities-view');
  var viewSub = document.getElementById('view-sub');
  var mapReady = false;
  var map = null;
  var communities = ${communitiesForScript()};

  var emblems = ${emblemsForScript()};
  var emblemsView = document.getElementById('emblems-view');
  var emCounts = { all: emblems.length, res: 0, enl: 0, none: 0 };
  emblems.forEach(function(c){ emCounts[c.faction] = (emCounts[c.faction] || 0) + 1; });
  var emCountryMap = {};
  emblems.forEach(function(c){ if(c.country) emCountryMap[c.country] = 1; });
  var emCountryList = Object.keys(emCountryMap).sort();
  var emPairMap = {};
  emblems.forEach(function(c){ if(c.group) emPairMap[c.group] = (emPairMap[c.group] || 0) + 1; });
  var emState = { view: 'wall', fac: 'all', country: 'all', q: '', flowIdx: 4, inited: false, lbList: [], lbIdx: -1 };
  var emIso = null, emSwiper = null;
  var emLb = document.getElementById('em-lb');
  var emHero = document.getElementById('em-lb-hero');
  var emHeroImg = document.getElementById('em-lb-hero-img');
  var emVariantBtns = Array.prototype.slice.call(document.querySelectorAll('.em-lb-var'));

  function emIsZh(){ return document.documentElement.lang === 'zh-CN'; }
  function emFactionLabel(f){
    if(f === 'res') return emIsZh() ? '抵抗军' : 'Resistance';
    if(f === 'enl') return emIsZh() ? '启蒙军' : 'Enlightened';
    return emIsZh() ? '社区' : 'Community';
  }
  function emblemSubText(){
    return emIsZh()
      ? emblems.length + ' 枚徽标，来自 ' + emCountryList.length + ' 个国家：' + emCounts.res + ' 抵抗军、' + emCounts.enl + ' 启蒙军、' + emCounts.none + ' 社区。'
      : emblems.length + ' emblems from ' + emCountryList.length + ' countries — ' + emCounts.res + ' Resistance, ' + emCounts.enl + ' Enlightened, ' + emCounts.none + ' Community.';
  }
  function updateSearchPlaceholder(){
    var view = document.getElementById('emblems-view');
    var active = view && view.classList.contains('active');
    var zh = emIsZh();
    if(active){
      input.placeholder = zh ? ('搜索 ' + emblems.length + ' 个徽标…') : ('Search ' + emblems.length + ' emblems…');
    } else {
      input.placeholder = input.getAttribute('data-ph-' + (zh ? 'zh' : 'en'));
    }
    var label = document.querySelector('.search-label');
    if(label){
      label.setAttribute('data-en', active ? 'Search emblems' : 'Search projects');
      label.setAttribute('data-zh', active ? '搜索徽标' : '搜索项目');
      label.textContent = zh ? (active ? '搜索徽标' : '搜索项目') : (active ? 'Search emblems' : 'Search projects');
    }
  }
  function setContribute(isEmblems){
    var title = document.getElementById('contribute-title');
    var sub = document.getElementById('contribute-sub');
    if(!title || !sub) return;
    var zh = emIsZh();
    var en1 = isEmblems ? 'Contribute a community' : 'Contribute a project';
    var zh1 = isEmblems ? '欢迎提交社群' : '欢迎提交项目';
    var en2 = isEmblems ? 'Know a local Ingress community we are missing? Add it to the map.' : 'Found a gadget we are missing? Add it to the list.';
    var zh2 = isEmblems ? '知道遗漏的本地社群？把它加到地图上。' : '发现遗漏的小玩意儿？把它加入清单。';
    title.setAttribute('data-en', en1); title.setAttribute('data-zh', zh1); title.textContent = zh ? zh1 : en1;
    sub.setAttribute('data-en', en2); sub.setAttribute('data-zh', zh2); sub.textContent = zh ? zh2 : en2;
  }
  function emMatches(c){
    if(emState.fac !== 'all' && c.faction !== emState.fac) return false;
    if(emState.country !== 'all' && c.country !== emState.country) return false;
    if(emState.q){
      var q = emState.q.toLowerCase();
      var hay = (c.name + ' ' + c.name_zh + ' ' + c.region + ' ' + c.region_zh + ' ' + c.id).toLowerCase();
      if(hay.indexOf(q) === -1) return false;
    }
    return true;
  }
  function emFiltered(){ return emblems.filter(emMatches); }
  function emEsc(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  function emSetCount(list){
    var el = document.getElementById('em-count');
    if(el) el.textContent = list.length + ' / ' + emblems.length + ' EMBLEMS';
  }
  function emBuildFlow(list){
    if(emSwiper){ try { emSwiper.destroy(true, true); } catch(_){} emSwiper = null; }
    var wrap = document.getElementById('em-flow-wrapper');
    if(!list.length){ wrap.innerHTML = ''; document.getElementById('em-flow-pos').textContent = '0 / 0'; return; }
    wrap.innerHTML = list.map(function(c){
      return '<div class="swiper-slide em-slide" data-id="' + emEsc(c.id) + '">' +
        '<div class="em-plate"><img src="' + emEsc(c.logo) + '" alt="' + emEsc(c.name) + '" draggable="false"/><span class="em-name">' + emEsc(c.name) + '</span></div>' +
      '</div>';
    }).join('');
    var start = Math.min(emState.flowIdx || 4, list.length - 1);
    emSwiper = new Swiper('#em-swiper', {
      effect: 'coverflow', grabCursor: true, centeredSlides: true, slidesPerView: 'auto',
      spaceBetween: 18, speed: 520, initialSlide: start,
      coverflowEffect: { rotate: 32, stretch: 0, depth: 170, modifier: 1, slideShadows: false },
      mousewheel: { thresholdDelta: 18, sensitivity: 1 },
      slideToClickedSlide: true,
      on: { slideChange: function(){ emUpdateFlowPos(list); } }
    });
    emState.flowIdx = emSwiper.activeIndex;
    emUpdateFlowPos(list);
    wrap.onclick = function(e){
      var slide = e.target.closest('.em-slide'); if(!slide || !emSwiper) return;
      var i = Array.prototype.indexOf.call(wrap.children, slide);
      if(i === emSwiper.activeIndex) emOpenLightbox(list, i);
    };
  }
  function emUpdateFlowPos(list){
    var el = document.getElementById('em-flow-pos');
    if(!emSwiper || !list.length){ el.textContent = '0 / 0'; return; }
    el.textContent = (emSwiper.activeIndex + 1) + ' / ' + list.length;
  }
  function emIndexKey(name){
    var s = String(name || '');
    var re = /^[#\\s\\-\\u2013\\u2014]*(?:ingress|enlightened|resistance|r\\u00e9sistance|resistencia|resistenza|enl|the)\\b[\\s\\-\\u2013\\u2014]*/i;
    var re2 = /^[#\\s\\-\\u2013\\u2014]*(?:ingress|enlightened|resistance|r\\u00e9sistance|resistencia|resistenza|enl|the)(?=[A-Z0-9])/i;
    for(var i = 0; i < 6; i++){ var m0 = s.match(re) || s.match(re2); if(!m0) break; s = s.slice(m0[0].length); }
    s = s.replace(/\\b(ingress|enlightened|resistance|r\\u00e9sistance|resistencia|resistenza)\\b/gi, ' ').replace(/\\s+/g, ' ').trim();
    s = s.replace(/^[\\s\\-\\u2013\\u2014:\\u00b7|]+|[\\s\\-\\u2013\\u2014:\\u00b7|]+$/g, '').trim();
    if(!s) s = String(name || '');
    var m = s.match(/[A-Za-z]/);
    return { clean: s, letter: m ? m[0].toUpperCase() : '#' };
  }
  function emRenderIndex(list){
    var wrap = document.getElementById('em-index');
    if(!list.length){ wrap.innerHTML = '<div class="em-empty">' + (emIsZh() ? '没有匹配的徽标' : 'No emblems match.') + '</div>'; return; }
    var groups = {};
    list.forEach(function(c){ var k = emIndexKey(c.name); (groups[k.letter] = groups[k.letter] || []).push({ c: c, clean: k.clean }); });
    wrap.innerHTML = Object.keys(groups).sort().map(function(ch){
      var rows = groups[ch].sort(function(a, b){ return a.clean.localeCompare(b.clean); }).map(function(it){
        var c = it.c;
        return '<button type="button" class="em-idx-row" data-id="' + emEsc(c.id) + '">' +
          '<img src="' + emEsc(c.logo) + '" alt="' + emEsc(c.name) + '"/>' +
          '<span class="em-idx-name">' + emEsc(it.clean) + (c.name_zh ? '<small>' + emEsc(c.name_zh) + '</small>' : '') + '</span>' +
          '<span class="em-idx-region">' + emEsc(c.region) + '</span>' +
        '</button>';
      }).join('');
      return '<div class="em-idx-group"><div class="em-idx-letter">' + emEsc(ch) + '</div><div class="em-idx-rows">' + rows + '</div></div>';
    }).join('');
    wrap.querySelectorAll('.em-idx-row').forEach(function(el){
      el.addEventListener('click', function(){
        var idx = list.findIndex(function(c){ return c.id === el.getAttribute('data-id'); });
        if(idx > -1) emOpenLightbox(list, idx);
      });
    });
  }
  function emFilter(){
    if(!emState.inited) return;
    emState.q = input.value;
    var list = emFiltered();
    var ids = {}; list.forEach(function(c){ ids[c.id] = 1; });
    if(emIso) emIso.arrange({ filter: function(el){ return !!ids[el.getAttribute('data-id')]; } });
    if(emState.view === 'flow') emBuildFlow(list);
    if(emState.view === 'index') emRenderIndex(list);
    emSetCount(list);
  }
  function emSetView(v){
    emState.view = v;
    document.querySelectorAll('.em-view-btn, #em-toc a').forEach(function(b){
      var on = b.getAttribute('data-em-view') === v;
      b.classList.toggle('on', on);
      if(b.classList.contains('em-view-btn')) b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['wall', 'flow', 'index'].forEach(function(k){ document.getElementById('em-' + k + '-view').classList.toggle('active', k === v); });
    var list = emFiltered();
    if(v === 'wall'){ if(emIso) emIso.layout(); }
    else if(v === 'flow'){ emBuildFlow(list); }
    else if(v === 'index'){ emRenderIndex(list); }
  }
  function emSetVariant(v){
    emHero.className = 'em-lb-hero' + (v === 'dark' ? '' : ' ' + v);
    emVariantBtns.forEach(function(b){
      var on = b.getAttribute('data-v') === v;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function emOpenLightbox(list, idx){
    if(idx < 0) return;
    emState.lbList = list; emState.lbIdx = idx;
    emSetVariant('dark');
    emFillLightbox();
    emLb.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function emCloseLightbox(){ emLb.hidden = true; document.body.style.overflow = ''; emState.lbIdx = -1; }
  function emFillLightbox(){
    var list = emState.lbList, i = emState.lbIdx; if(i < 0 || i >= list.length) return;
    var c = list[i], zh = emIsZh();
    emHeroImg.src = c.logo; emHeroImg.alt = c.name;
    emVariantBtns.forEach(function(b){ b.querySelector('img').src = c.logo; b.querySelector('img').alt = c.name; });
    document.getElementById('em-lb-name').textContent = c.name;
    document.getElementById('em-lb-zh').textContent = c.name_zh || '';
    document.getElementById('em-lb-desc').textContent = zh ? (c.description_zh || c.description || '') : (c.description || c.description_zh || '');
    document.getElementById('em-lb-region').textContent = zh ? ((c.region_zh || c.region || '') + (c.region ? ' · ' + c.region : '')) : ((c.region || c.region_zh || '') + (c.region_zh ? ' · ' + c.region_zh : ''));
    var fac = document.getElementById('em-lb-fac'); fac.className = 'em-lb-fac ' + (c.faction === 'none' ? '' : c.faction);
    fac.querySelector('span').textContent = emFactionLabel(c.faction);
    var link = document.getElementById('em-lb-link');
    if(c.website){ link.style.display = 'inline-flex'; link.href = c.website; link.textContent = (zh ? '访问网站' : 'Visit website') + ' ↗'; }
    else link.style.display = 'none';
    document.getElementById('em-lb-pos').textContent = (i + 1) + ' / ' + list.length;
  }
  function initEmblems(){
    if(emState.inited) return;
    emState.inited = true;
    Array.prototype.forEach.call(document.querySelectorAll('#em-chips b'), function(b){ b.textContent = emCounts[b.getAttribute('data-n')]; });
    var sel = document.getElementById('em-country');
    emCountryList.forEach(function(k){ var o = document.createElement('option'); o.value = k; o.textContent = k; sel.appendChild(o); });
    var wall = document.getElementById('em-wall');
    wall.innerHTML = emblems.map(function(c){
      return '<button type="button" class="em-tile" data-id="' + emEsc(c.id) + '" data-fac="' + emEsc(c.faction) + '" title="' + emEsc(c.name) + '" aria-label="' + emEsc(c.name) + '">' +
        '<span class="em-tile-in"><img loading="lazy" src="' + emEsc(c.logo) + '" alt="' + emEsc(c.name) + '"/><span class="em-dot"></span></span>' +
        '<span class="em-cap">' + emEsc(c.name) + '</span>' +
      '</button>';
    }).join('');
    emIso = new Isotope(wall, {
      itemSelector: '.em-tile', layoutMode: 'masonry',
      masonry: { columnWidth: 112, gutter: 12 },
      transitionDuration: '0.35s',
      hiddenStyle: { opacity: 0, transform: 'scale(.92)' },
      visibleStyle: { opacity: 1, transform: 'none' }
    });
    wall.addEventListener('click', function(e){
      var tile = e.target.closest('.em-tile'); if(!tile) return;
      var list = emFiltered();
      var idx = list.findIndex(function(c){ return c.id === tile.getAttribute('data-id'); });
      if(idx > -1) emOpenLightbox(list, idx);
    });
    document.querySelectorAll('.em-view-btn, #em-toc a').forEach(function(b){ b.addEventListener('click', function(e){ if(b.tagName === 'A') e.preventDefault(); emSetView(b.getAttribute('data-em-view')); }); });
    document.getElementById('em-flow-prev').addEventListener('click', function(){ if(emSwiper) emSwiper.slidePrev(); });
    document.getElementById('em-flow-next').addEventListener('click', function(){ if(emSwiper) emSwiper.slideNext(); });
    document.querySelectorAll('#em-chips .em-chip').forEach(function(btn){
      btn.addEventListener('click', function(){
        emState.fac = btn.getAttribute('data-fac');
        document.querySelectorAll('#em-chips .em-chip').forEach(function(b){ b.classList.toggle('on', b === btn); });
        emFilter();
      });
    });
    sel.addEventListener('change', function(){ emState.country = sel.value; emFilter(); });
    emVariantBtns.forEach(function(b){ b.addEventListener('click', function(){ emSetVariant(b.getAttribute('data-v')); }); });
    document.getElementById('em-lb-close').addEventListener('click', emCloseLightbox);
    document.getElementById('em-lb-backdrop').addEventListener('click', emCloseLightbox);
    document.getElementById('em-lb-prev').addEventListener('click', function(){ var n = emState.lbList.length; emState.lbIdx = (emState.lbIdx - 1 + n) % n; emFillLightbox(); });
    document.getElementById('em-lb-next').addEventListener('click', function(){ var n = emState.lbList.length; emState.lbIdx = (emState.lbIdx + 1) % n; emFillLightbox(); });
    document.addEventListener('keydown', function(e){
      if(emLb.hidden){
        if(!emblemsView || !emblemsView.classList.contains('active')) return;
        if(emState.view !== 'flow' || !emSwiper) return;
        var t = e.target;
        if(t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
        if(e.key === 'ArrowLeft'){ e.preventDefault(); emSwiper.slidePrev(); }
        if(e.key === 'ArrowRight'){ e.preventDefault(); emSwiper.slideNext(); }
        if(e.key === 'Enter'){
          var tag = t && t.tagName;
          if(tag === 'BUTTON' || tag === 'A') return;
          var list = emFiltered();
          if(emSwiper && list.length){ e.preventDefault(); emOpenLightbox(list, emSwiper.activeIndex); }
        }
        return;
      }
      if(e.key === 'Escape') emCloseLightbox();
      if(e.key === 'ArrowLeft'){ var n = emState.lbList.length; emState.lbIdx = (emState.lbIdx - 1 + n) % n; emFillLightbox(); }
      if(e.key === 'ArrowRight'){ var n2 = emState.lbList.length; emState.lbIdx = (emState.lbIdx + 1) % n2; emFillLightbox(); }
    });
    emSetCount(emFiltered());
  }
  var communityMarkers = [];
  var hoverCloseTimer = null;
  var hoverCapable = !window.matchMedia || window.matchMedia('(hover: hover)').matches;
  function cancelHoverClose(){ if(hoverCloseTimer){ clearTimeout(hoverCloseTimer); hoverCloseTimer = null; } }
  function scheduleHoverClose(close){ cancelHoverClose(); hoverCloseTimer = setTimeout(close, 220); }

  function factionOrder(a, b){
    var rank = { res: 0, enl: 1 };
    return (rank[a.faction] == null ? 2 : rank[a.faction]) - (rank[b.faction] == null ? 2 : rank[b.faction]);
  }

  function memberNode(community){
    var zh = document.documentElement.lang === 'zh-CN';
    var name = zh ? community.name_zh : community.name;
    var wrap = document.createElement('div');
    wrap.className = 'popup-member';
    var logo = document.createElement('img');
    logo.className = 'popup-logo';
    logo.src = community.logo;
    logo.alt = name + ' logo';
    var title = document.createElement('strong');
    title.textContent = name;
    wrap.appendChild(logo);
    wrap.appendChild(title);
    if (community.website) {
      var link = document.createElement('a');
      link.href = community.website;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = (zh ? '访问网站' : 'Visit website') + ' ↗';
      wrap.appendChild(link);
    }
    return wrap;
  }

  function popupNode(members){
    var wrap = document.createElement('div');
    if(members.length === 1){
      return memberNode(members[0]);
    }
    wrap.className = 'popup-group';
    members.slice().sort(factionOrder).forEach(function(c){ wrap.appendChild(memberNode(c)); });
    return wrap;
  }

  function initMap(){
    if(mapReady) return;
    mapReady = true;
    map = L.map('map', {
      center: [25, 10],
      zoom: 2,
      minZoom: 2,
      worldCopyJump: true,
      scrollWheelZoom: true
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      referrerPolicy: 'origin-when-cross-origin',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
    }).addTo(map);
    // Keep the popup open while the pointer is over the popup itself (after opening it by hover).
    map.on('popupopen', function(e){
      // Leaflet's Popup has no getElement(); its DOM node is _container (DivOverlay._initLayout).
      var el = e.popup ? (e.popup.getElement ? e.popup.getElement() : e.popup._container) : null;
      if(!el) return;
      L.DomEvent.on(el, 'mouseenter', cancelHoverClose);
      L.DomEvent.on(el, 'mouseleave', function(){
        scheduleHoverClose(function(){ map.closePopup(e.popup); });
      });
    });
    // Group communities by shared location; one marker per group, RES left / ENL right.
    var groups = {};
    communities.forEach(function(community){
      var key = community.group;
      if(!groups[key]) groups[key] = [];
      groups[key].push(community);
    });
    communityMarkers = Object.keys(groups).map(function(key){
      var members = groups[key].slice().sort(factionOrder);
      var first = members[0];
      var icon;
      if(members.length === 1){
        icon = L.icon({
          iconUrl: first.logo,
          iconSize: [44, 44],
          iconAnchor: [22, 22],
          popupAnchor: [0, -24],
          className: 'community-marker'
        });
      } else {
        var html = members.map(function(c){
          return '<img src="' + c.logo + '" alt="' + c.name + '">';
        }).join('');
        icon = L.divIcon({
          html: '<div class="group-marker">' + html + '</div>',
          iconSize: [80, 48],
          iconAnchor: [40, 24],
          popupAnchor: [0, -24],
          className: ''
        });
      }
      var label = members.map(function(c){ return c.name; }).join(' / ');
      var marker = L.marker([first.lat, first.lng], { icon: icon, title: label }).addTo(map);
      // A function is re-evaluated on every open and update, so the popup follows the current language.
      marker.bindPopup(function(){ return popupNode(members); });
      // Pointer devices: hovering a marker opens its popup (no click needed); leaving closes it.
      // Touch devices keep Leaflet's default tap-to-open behaviour.
      if(hoverCapable){
        marker.on('mouseover', function(){ cancelHoverClose(); marker.openPopup(); });
        marker.on('mouseout', function(){
          scheduleHoverClose(function(){ marker.closePopup(); });
        });
      }
      return marker;
    });
    map.invalidateSize();
  }

  function setView(view, updateHash){
    var isCommunities = view === 'communities';
    var isEmblems = view === 'emblems';
    viewTabs.forEach(function(b){
      var on = b.getAttribute('data-view') === view;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    projectsView.style.display = (isCommunities || isEmblems) ? 'none' : '';
    communitiesView.classList.toggle('active', isCommunities);
    emblemsView.classList.toggle('active', isEmblems);
    var catToc = document.getElementById('cat-toc');
    var emToc = document.getElementById('em-toc');
    if(catToc) catToc.hidden = isEmblems;
    if(emToc) emToc.hidden = !isEmblems;
    setContribute(isEmblems);
    if(isCommunities){
      viewSub.textContent = document.documentElement.lang === 'zh-CN' ? '地图上的 Ingress 玩家社群。' : 'Ingress player communities on the map.';
      initMap();
      map.invalidateSize();
    } else if(isEmblems){
      viewSub.textContent = emblemSubText();
      initEmblems();
    } else {
      viewSub.textContent = document.documentElement.lang === 'zh-CN'
        ? '共 ' + ${total} + ' 个项目，' + ${categories.length} + ' 个分类。'
        : ${total} + ' curated projects across ' + ${categories.length} + ' categories.';
    }
    updateSearchPlaceholder();
    if(updateHash){
      writeHash(document.documentElement.lang === 'zh-CN' ? 'zh' : 'en', parseHash().section, view);
    }
  }

  viewTabs.forEach(function(b){
    b.addEventListener('click', function(e){
      e.preventDefault();
      setView(b.getAttribute('data-view'), true);
    });
  });

  // Open the view encoded in the URL on load (e.g. #lang=en&view=communities).
  var initialView = parseHash().view;
  if(initialView === 'projects' || initialView === 'communities' || initialView === 'emblems') setView(initialView, false);

  // Keep view labels in sync when language changes
  var originalSetLang = setLang;
  setLang = function(lang, updateHash){
    originalSetLang(lang, updateHash);
    var isCommunities = communitiesView.classList.contains('active');
    var isEmblems = emblemsView && emblemsView.classList.contains('active');
    viewSub.textContent = isCommunities
      ? (lang === 'zh' ? '地图上的 Ingress 玩家社群。' : 'Ingress player communities on the map.')
      : isEmblems
        ? emblemSubText()
        : (lang === 'zh' ? '共 ' + ${total} + ' 个项目，' + ${categories.length} + ' 个分类。' : ${total} + ' curated projects across ' + ${categories.length} + ' categories.');
    communityMarkers.forEach(function(marker){
      if(marker.isPopupOpen()) marker.getPopup().update();
    });
    updateSearchPlaceholder();
    setContribute(!!isEmblems);
  };

  // Faction (ENL/RES) and theme (dark/light) switching, persisted
  var factionBtns = Array.prototype.slice.call(document.querySelectorAll('#faction-switch button'));
  var themeBtns = Array.prototype.slice.call(document.querySelectorAll('#theme-switch button'));
  function applyPrefs(faction, theme){
    document.documentElement.setAttribute('data-faction', faction);
    document.documentElement.setAttribute('data-theme', theme);
    factionBtns.forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-faction') === faction); });
    themeBtns.forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-theme') === theme); });
    try { localStorage.setItem('iag-prefs', JSON.stringify({ faction: faction, theme: theme })); } catch(e) {}
  }
  factionBtns.forEach(function(b){ b.addEventListener('click', function(){ applyPrefs(b.getAttribute('data-faction'), document.documentElement.getAttribute('data-theme') || 'dark'); }); });
  themeBtns.forEach(function(b){ b.addEventListener('click', function(){ applyPrefs(document.documentElement.getAttribute('data-faction') || 'prime', b.getAttribute('data-theme')); }); });
  try {
    var saved = JSON.parse(localStorage.getItem('iag-prefs') || '{}');
    applyPrefs(saved.faction || 'prime', saved.theme || 'dark');
  } catch(e) {}
})();
</script>
</body>
</html>
`;
}

function main() {
  console.log('Building from data/projects.json…');
  const { copied, removed } = stageAssets();
  fs.writeFileSync(path.join(root, 'README.md'), buildReadme('en'), 'utf8');
  fs.writeFileSync(path.join(root, 'README_zh.md'), buildReadme('zh'), 'utf8');
  fs.writeFileSync(path.join(root, 'docs', 'index.html'), buildHtml(), 'utf8');
  fs.writeFileSync(path.join(root, 'docs', 'feed.xml'), buildFeed('zh'), 'utf8');
  fs.writeFileSync(path.join(root, 'docs', 'feed_en.xml'), buildFeed('en'), 'utf8');
  // Allow all crawlers; this is a public single-page resource list.
  fs.writeFileSync(path.join(root, 'docs', 'robots.txt'), 'User-agent: *\nAllow: /\n', 'utf8');
  console.log('  wrote README.md');
  console.log('  wrote README_zh.md');
  console.log('  wrote docs/index.html');
  console.log('  wrote docs/feed.xml');
  console.log('  wrote docs/feed_en.xml');
  console.log('  wrote docs/robots.txt');
  console.log(`  staged ${copied} image(s) into docs/assets/, removed ${removed} stale`);
  if (unsafeUrlCount > 0) {
    console.error(`  ${unsafeUrlCount} unsafe URL(s) rejected (see warnings above) — fix the data files.`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
