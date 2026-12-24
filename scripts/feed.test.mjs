import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FEED_ITEM_LIMIT, trimFeedEntries, buildFeed } from './build.mjs';

const entry = (name, iso) => ({ name, date: new Date(iso) });

const projects = JSON.parse(fs.readFileSync(new URL('../data/projects.json', import.meta.url), 'utf8'));
const communities = JSON.parse(fs.readFileSync(new URL('../data/communities.json', import.meta.url), 'utf8'));
const totalEntries =
  projects.categories.reduce((count, category) => count + category.items.length, 0) + communities.communities.length;

test('trimFeedEntries returns the list unchanged when it fits the limit', () => {
  const entries = [entry('a', '2026-12-10T00:00:00Z'), entry('b', '2026-12-09T00:00:00Z')];
  assert.deepEqual(trimFeedEntries(entries, FEED_ITEM_LIMIT), entries);
});

test('trimFeedEntries keeps the whole cutoff UTC day', () => {
  const entries = [
    ...Array.from({ length: 3 }, (_, i) => entry(`new-${i}`, '2026-12-11T12:00:00Z')),
    ...Array.from({ length: 5 }, (_, i) => entry(`day-${i}`, '2026-12-10T00:00:00Z')),
    ...Array.from({ length: 4 }, (_, i) => entry(`old-${i}`, '2026-12-09T23:59:59Z'))
  ];
  // The limit (5) lands inside the 12-10 day, so all five 12-10 entries are kept.
  assert.deepEqual(
    trimFeedEntries(entries, 5).map((e) => e.name),
    ['new-0', 'new-1', 'new-2', 'day-0', 'day-1', 'day-2', 'day-3', 'day-4']
  );
  // The limit (8) already ends at the day boundary, so nothing extra is kept.
  assert.equal(trimFeedEntries(entries, 8).length, 8);
});

test('buildFeed includes projects and communities with <category> tags', () => {
  for (const lang of ['zh', 'en']) {
    const items = buildFeed(lang).match(/<item>[\s\S]*?<\/item>/g) || [];
    assert.ok(items.length <= totalEntries);
    if (totalEntries > FEED_ITEM_LIMIT) assert.ok(items.length >= FEED_ITEM_LIMIT);
    for (const item of items) assert.match(item, /<category>[^<]+<\/category>/);
  }
  // The newest-50 window can legitimately be filled by one kind of entry (e.g. a busy day of new
  // communities), so the coverage of both kinds is asserted against the untrimmed feed.
  const zh = buildFeed('zh', Infinity);
  const en = buildFeed('en', Infinity);
  assert.match(zh, /<category>项目<\/category>/);
  assert.match(zh, /<category>地区社群<\/category>/);
  assert.match(en, /<category>Projects<\/category>/);
  assert.match(en, /<category>Regional Communities<\/category>/);
  assert.match(zh, /<guid isPermaLink="false">[^<]*#community-shenzhen-enlightened<\/guid>/);
});
