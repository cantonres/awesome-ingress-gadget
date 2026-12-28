// Validates data/projects.json and data/communities.json.
// Used by build.mjs (which refuses to build invalid data) and by the PR check workflow.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ASSET_PATH = /^assets\/[A-Za-z0-9][A-Za-z0-9._-]*$/;
// GitHub logins: alphanumerics and single hyphens, no leading/trailing hyphen, max 39 chars.
const GITHUB_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isHttpUrl(value) {
  if (typeof value !== 'string' || value.length === 0 || /\s/.test(value)) return false;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function checkAsset(value, where, field, fileExists, errors) {
  if (typeof value !== 'string' || !ASSET_PATH.test(value)) {
    errors.push(`${where}: "${field}" must be a path like assets/my-tool.png`);
  } else if (!fileExists(value)) {
    errors.push(`${where}: ${field} file not found: ${value}`);
  }
}

function validateItem(item, where, fileExists, errors) {
  for (const field of ['name', 'description', 'description_zh']) {
    if (!isText(item[field])) errors.push(`${where}: "${field}" is required`);
  }
  if (!isHttpUrl(item.url)) {
    errors.push(`${where}: "url" must be an http(s) URL`);
  }
  if (!Array.isArray(item.tags) || item.tags.length === 0) {
    errors.push(`${where}: "tags" must be a non-empty array`);
  } else {
    for (const tag of item.tags) {
      if (typeof tag !== 'string' || !SLUG.test(tag)) {
        errors.push(`${where}: tag ${JSON.stringify(tag)} must be lowercase words joined by hyphens`);
      }
    }
  }
  checkAsset(item.image, where, 'image', fileExists, errors);
  if (!isIsoDate(item.added)) errors.push(`${where}: "added" must be a YYYY-MM-DD date`);
  if (item.updated != null && !isIsoDate(item.updated)) {
    errors.push(`${where}: "updated" must be null or a YYYY-MM-DD date`);
  }
  if (item.maintainedBy != null && (typeof item.maintainedBy !== 'string' || !GITHUB_LOGIN.test(item.maintainedBy))) {
    errors.push(`${where}: "maintainedBy" must be null or a GitHub login`);
  }
  if (item.links != null) {
    if (!Array.isArray(item.links)) {
      errors.push(`${where}: "links" must be an array`);
    } else {
      item.links.forEach((link, index) => {
        if (!isText(link?.label)) errors.push(`${where}: links[${index}] needs a "label"`);
        if (!isHttpUrl(link?.url)) {
          errors.push(`${where}: links[${index}] "url" must be an http(s) URL`);
        }
      });
    }
  }
}

export function validateProjects(data, fileExists) {
  const errors = [];
  for (const field of ['name', 'description', 'description_zh']) {
    if (!isText(data?.meta?.[field])) errors.push(`meta: "${field}" is required`);
  }
  if (!isHttpUrl(data?.meta?.site)) {
    errors.push('meta: "site" must be an http(s) URL');
  }
  if (!Array.isArray(data?.categories) || data.categories.length === 0) {
    errors.push('"categories" must be a non-empty array');
    return errors;
  }
  const categoryIds = new Set();
  for (const category of data.categories) {
    const catWhere = `category ${JSON.stringify(category?.id ?? category?.title ?? '?')}`;
    if (category === null || typeof category !== 'object') {
      errors.push(`${catWhere}: category must be an object`);
      continue;
    }
    if (typeof category.id !== 'string' || !SLUG.test(category.id)) {
      errors.push(`${catWhere}: "id" must be lowercase words joined by hyphens`);
    } else if (categoryIds.has(category.id)) {
      errors.push(`${catWhere}: duplicate category id`);
    } else {
      categoryIds.add(category.id);
    }
    for (const field of ['title', 'title_zh']) {
      if (!isText(category[field])) errors.push(`${catWhere}: "${field}" is required`);
    }
    if (!Array.isArray(category.items)) {
      errors.push(`${catWhere}: "items" must be an array`);
      continue;
    }
    // Cross-listing across categories is allowed; repeating an entry inside one category is not.
    const names = new Set();
    const urls = new Set();
    for (const item of category.items) {
      const where = `${catWhere} > ${JSON.stringify(item?.name ?? '?')}`;
      if (item === null || typeof item !== 'object') {
        errors.push(`${where}: entry must be an object`);
        continue;
      }
      validateItem(item, where, fileExists, errors);
      if (isText(item.name)) {
        if (names.has(item.name)) errors.push(`${where}: duplicate name in this category`);
        names.add(item.name);
      }
      if (isHttpUrl(item.url)) {
        if (urls.has(item.url)) errors.push(`${where}: duplicate url in this category`);
        urls.add(item.url);
      }
    }
  }
  return errors;
}

export function validateCommunities(data, fileExists) {
  const errors = [];
  if (!Array.isArray(data?.communities)) {
    errors.push('"communities" must be an array');
    return errors;
  }
  const ids = new Set();
  for (const community of data.communities) {
    const where = `community ${JSON.stringify(community?.id ?? community?.name ?? '?')}`;
    if (community === null || typeof community !== 'object') {
      errors.push(`${where}: entry must be an object`);
      continue;
    }
    if (typeof community.id !== 'string' || !SLUG.test(community.id)) {
      errors.push(`${where}: "id" must be lowercase words joined by hyphens`);
    } else if (ids.has(community.id)) {
      errors.push(`${where}: duplicate community id`);
    } else {
      ids.add(community.id);
    }
    for (const field of ['name', 'name_zh']) {
      if (!isText(community[field])) errors.push(`${where}: "${field}" is required`);
    }
    if (community.website !== undefined && community.website !== '' && !isHttpUrl(community.website)) {
      errors.push(`${where}: "website" must be an http(s) URL`);
    }
    checkAsset(community.logo, where, 'logo', fileExists, errors);
    if (community.added !== undefined && !isIsoDate(community.added)) {
      errors.push(`${where}: "added" must be a YYYY-MM-DD date`);
    }
    const lat = community.position?.lat;
    const lng = community.position?.lng;
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      errors.push(`${where}: "position.lat" must be a number between -90 and 90`);
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      errors.push(`${where}: "position.lng" must be a number between -180 and 180`);
    }
  }
  return errors;
}

function readJson(filePath, errors) {
  try {
    return { ok: true, value: JSON.parse(fs.readFileSync(filePath, 'utf8')) };
  } catch (err) {
    errors.push(`${path.basename(filePath)}: cannot be read as JSON (${err.message})`);
    return { ok: false, value: null };
  }
}

// Reads both data files under `root` and returns them with every problem found.
export function loadAndValidate(root) {
  const errors = [];
  const fileExists = (relativePath) => fs.statSync(path.join(root, relativePath), { throwIfNoEntry: false })?.isFile() === true;
  const projects = readJson(path.join(root, 'data', 'projects.json'), errors);
  const communities = readJson(path.join(root, 'data', 'communities.json'), errors);
  if (projects.ok) errors.push(...validateProjects(projects.value, fileExists).map((e) => `projects.json: ${e}`));
  if (communities.ok) errors.push(...validateCommunities(communities.value, fileExists).map((e) => `communities.json: ${e}`));
  return { projects: projects.value, communities: communities.value, errors };
}

const scriptPath = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  const root = path.resolve(path.dirname(scriptPath), '..');
  const { errors } = loadAndValidate(root);
  if (errors.length) {
    console.error(`Data validation failed with ${errors.length} problem(s):`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exit(1);
  }
  console.log('Data is valid.');
}
