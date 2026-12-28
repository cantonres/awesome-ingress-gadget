import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateProjects, validateCommunities, loadAndValidate } from './validate.mjs';

const allFilesExist = () => true;

function validItem(overrides = {}) {
  return {
    name: 'My Tool',
    url: 'https://example.com/',
    description: 'A tool.',
    description_zh: '一个工具。',
    tags: ['tool', 'intel-map'],
    image: 'assets/my-tool.png',
    added: '2026-12-01',
    updated: null,
    maintainedBy: null,
    links: [{ label: 'Website', label_zh: '网站', url: 'https://example.com/' }],
    ...overrides
  };
}

function validMeta(overrides = {}) {
  return {
    name: 'List',
    description: 'A curated list.',
    description_zh: '精选清单。',
    site: 'https://example.com/',
    ...overrides
  };
}

function projectsWith(...items) {
  return {
    meta: validMeta(),
    categories: [{ id: 'intel', title: 'Intel', title_zh: 'Intel', items }]
  };
}

function validCommunity(overrides = {}) {
  return {
    id: 'canton-resistance',
    name: 'Canton Resistance',
    name_zh: '泛广州抵抗军',
    website: 'https://example.com/',
    logo: 'assets/logo.png',
    position: { lat: 23.1, lng: 113.3 },
    ...overrides
  };
}

function expectError(errors, pattern) {
  assert.ok(errors.some((e) => pattern.test(e)), `expected an error matching ${pattern}, got: ${JSON.stringify(errors)}`);
}

test('a complete entry passes', () => {
  assert.deepEqual(validateProjects(projectsWith(validItem()), allFilesExist), []);
});

test('optional fields may be omitted', () => {
  const item = validItem();
  delete item.updated;
  delete item.maintainedBy;
  delete item.links;
  assert.deepEqual(validateProjects(projectsWith(item), allFilesExist), []);
});

test('missing required text is reported', () => {
  expectError(validateProjects(projectsWith(validItem({ description_zh: '  ' })), allFilesExist), /"description_zh" is required/);
});

test('non-http and malformed URLs are rejected', () => {
  expectError(validateProjects(projectsWith(validItem({ url: 'javascript:alert(1)' })), allFilesExist), /"url" must be an http/);
  expectError(validateProjects(projectsWith(validItem({ url: 'https://' })), allFilesExist), /"url" must be an http/);
  expectError(
    validateProjects(projectsWith(validItem({ links: [{ label: 'X', url: 'ftp://example.com' }] })), allFilesExist),
    /links\[0\] "url"/
  );
});

test('tags must be lowercase slugs', () => {
  expectError(validateProjects(projectsWith(validItem({ tags: ['Intel Map'] })), allFilesExist), /tag "Intel Map"/);
  expectError(validateProjects(projectsWith(validItem({ tags: [] })), allFilesExist), /"tags" must be a non-empty array/);
});

test('image must be a local asset that exists', () => {
  expectError(validateProjects(projectsWith(validItem({ image: '../secret.png' })), allFilesExist), /"image" must be a path/);
  expectError(validateProjects(projectsWith(validItem({ image: 'assets/.' })), allFilesExist), /"image" must be a path/);
  expectError(validateProjects(projectsWith(validItem({ image: 'assets/..' })), allFilesExist), /"image" must be a path/);
  expectError(validateProjects(projectsWith(validItem()), () => false), /image file not found: assets\/my-tool\.png/);
});

test('dates must be real ISO dates', () => {
  expectError(validateProjects(projectsWith(validItem({ added: '2026-02-30' })), allFilesExist), /"added"/);
  expectError(validateProjects(projectsWith(validItem({ updated: 'yesterday' })), allFilesExist), /"updated"/);
});

test('maintainedBy must look like a GitHub login', () => {
  expectError(validateProjects(projectsWith(validItem({ maintainedBy: 'not a login)' })), allFilesExist), /"maintainedBy"/);
  assert.deepEqual(validateProjects(projectsWith(validItem({ maintainedBy: 'canton-res' })), allFilesExist), []);
});

test('duplicates inside one category are reported, cross-listing is allowed', () => {
  const errors = validateProjects(projectsWith(validItem(), validItem()), allFilesExist);
  expectError(errors, /duplicate name/);
  expectError(errors, /duplicate url/);

  const crossListed = {
    meta: validMeta(),
    categories: [
      { id: 'intel', title: 'Intel', title_zh: 'Intel', items: [validItem()] },
      { id: 'glyphs', title: 'Glyphs', title_zh: '图纹', items: [validItem()] }
    ]
  };
  assert.deepEqual(validateProjects(crossListed, allFilesExist), []);
});

test('missing names or urls do not trigger spurious duplicate errors', () => {
  const broken = validItem({ name: '', url: '' });
  const errors = validateProjects(projectsWith(broken, { ...broken }), allFilesExist);
  assert.ok(!errors.some((e) => /duplicate/.test(e)), `unexpected duplicate error in: ${JSON.stringify(errors)}`);
});

test('category problems are reported', () => {
  const data = {
    meta: validMeta(),
    categories: [
      null,
      { id: 'intel', title: 'Intel', title_zh: 'Intel', items: [] },
      { id: 'intel', title: 'Again', items: [] }
    ]
  };
  const errors = validateProjects(data, allFilesExist);
  expectError(errors, /category must be an object/);
  expectError(errors, /duplicate category id/);
  expectError(errors, /"title_zh" is required/);
  expectError(validateProjects({ meta: validMeta(), categories: [] }, allFilesExist), /non-empty array/);
});

test('required meta fields are enforced', () => {
  const data = projectsWith(validItem());
  delete data.meta.site;
  delete data.meta.description;
  delete data.meta.description_zh;
  const errors = validateProjects(data, allFilesExist);
  expectError(errors, /"site" must be an http/);
  expectError(errors, /meta: "description" is required/);
  expectError(errors, /meta: "description_zh" is required/);
});

test('a complete community passes', () => {
  assert.deepEqual(validateCommunities({ communities: [validCommunity()] }, allFilesExist), []);
});

test('community problems are reported', () => {
  expectError(validateCommunities({ communities: [validCommunity({ position: { lat: 123, lng: 0 } })] }, allFilesExist), /position\.lat/);
  expectError(validateCommunities({ communities: [validCommunity({ position: { lat: 0 } })] }, allFilesExist), /position\.lng/);
  expectError(validateCommunities({ communities: [validCommunity({ website: 'cantonres.com' })] }, allFilesExist), /"website"/);
  assert.deepEqual(validateCommunities({ communities: [validCommunity({ website: undefined })] }, allFilesExist), []);
  expectError(validateCommunities({ communities: [validCommunity()] }, () => false), /logo file not found/);
  expectError(validateCommunities({ communities: [validCommunity(), validCommunity()] }, allFilesExist), /duplicate community id/);
  expectError(validateCommunities({}, allFilesExist), /"communities" must be an array/);
});

test('loadAndValidate rejects falsy top-level JSON and directories as assets', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aig-validate-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'data'));
    fs.mkdirSync(path.join(tmpRoot, 'assets', 'subdir'), { recursive: true });
    fs.writeFileSync(path.join(tmpRoot, 'data', 'projects.json'), 'null', 'utf8');
    fs.writeFileSync(
      path.join(tmpRoot, 'data', 'communities.json'),
      JSON.stringify({ communities: [validCommunity({ logo: 'assets/subdir' })] }),
      'utf8'
    );
    const { errors } = loadAndValidate(tmpRoot);
    expectError(errors, /projects\.json:.*"categories"/);
    expectError(errors, /communities\.json:.*logo file not found: assets\/subdir/);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('the repository data is valid', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  assert.deepEqual(loadAndValidate(root).errors, []);
});
