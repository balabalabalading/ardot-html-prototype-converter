#!/usr/bin/env node
/** Build compact source/Ardot visual review sheets without weakening original evidence. */
const fs = require('fs');
const path = require('path');

const IMAGE_MIME_TYPES = new Map([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
]);

function usage() {
  return [
    '用法: node scripts/build_visual_review_sheet.js [选项]',
    '  --project-root <path>          项目根目录，默认当前目录',
    '  --manifest <path>              Mobile/PC manifest，与 --pairs-file 二选一',
    '  --pairs-file <path>            通用 evidence-pair JSON，与 --manifest 二选一',
    '  --output-root <path>           输出目录，默认 out/visual-review',
    '  --page-id <id[,id...]>         只处理指定页面或 item，可重复',
    '  --max-items-per-sheet <n>      每张对照图项目数，默认 4',
    '  --thumbnail-width <px>         缩略图宽度，默认 240',
    '  --thumbnail-height <px>        缩略图高度，默认 360',
    '  --html-only                    只生成 HTML，不加载 Playwright',
  ].join('\n');
}

function positiveInteger(value, label) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error(`${label} 必须是正整数`);
  return parsed;
}

function parseArgs(argv) {
  const options = {
    projectRoot: process.cwd(),
    outputRoot: 'out/visual-review',
    pageIds: [],
    maxItemsPerSheet: 4,
    thumbnailWidth: 240,
    thumbnailHeight: 360,
    htmlOnly: false,
  };
  const valueFlags = new Set([
    '--project-root', '--manifest', '--pairs-file', '--output-root', '--page-id',
    '--max-items-per-sheet', '--thumbnail-width', '--thumbnail-height',
  ]);
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--help' || argument === '-h') return {...options, help: true};
    if (argument === '--html-only') {
      options.htmlOnly = true;
      continue;
    }
    if (!valueFlags.has(argument)) throw new Error(`未知参数: ${argument}`);
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`${argument} 缺少值`);
    index += 1;
    if (argument === '--page-id') options.pageIds.push(...value.split(',').filter(Boolean));
    else if (argument === '--max-items-per-sheet') options.maxItemsPerSheet = positiveInteger(value, argument);
    else if (argument === '--thumbnail-width') options.thumbnailWidth = positiveInteger(value, argument);
    else if (argument === '--thumbnail-height') options.thumbnailHeight = positiveInteger(value, argument);
    else options[argument.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
  }
  return options;
}

function validateOptions(options) {
  if (Boolean(options.manifest) === Boolean(options.pairsFile)) {
    throw new Error('--manifest 与 --pairs-file 必须且只能提供一个');
  }
  if (options.maxItemsPerSheet > 20) throw new Error('--max-items-per-sheet 不能超过 20');
  if (options.thumbnailWidth > 1200 || options.thumbnailHeight > 1600) {
    throw new Error('缩略图尺寸过大');
  }
}

function posixRelative(root, target) {
  return path.relative(root, target).split(path.sep).join('/');
}

function assertInside(root, target, label) {
  const relative = path.relative(root, target);
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error(`${label} 必须位于 --project-root 内`);
  }
}

function resolveExistingFile(projectRoot, value, label, checkImage = false) {
  if (!value || typeof value !== 'string') throw new Error(`${label} 缺少路径`);
  const candidate = path.isAbsolute(value) ? path.resolve(value) : path.resolve(projectRoot, value);
  assertInside(projectRoot, candidate, label);
  if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile() || fs.statSync(candidate).size === 0) {
    throw new Error(`${label} 不存在、不是文件或为空: ${value}`);
  }
  const real = fs.realpathSync(candidate);
  assertInside(projectRoot, real, label);
  if (checkImage && !IMAGE_MIME_TYPES.has(path.extname(real).toLowerCase())) {
    throw new Error(`${label} 仅支持 PNG、JPEG 或 WebP: ${value}`);
  }
  return real;
}

function resolveOutputRoot(projectRoot, value) {
  const candidate = path.isAbsolute(value) ? path.resolve(value) : path.resolve(projectRoot, value);
  assertInside(projectRoot, candidate, '--output-root');
  let existing = candidate;
  const suffix = [];
  while (!fs.existsSync(existing)) {
    suffix.unshift(path.basename(existing));
    const parent = path.dirname(existing);
    if (parent === existing) throw new Error('--output-root 无法解析');
    existing = parent;
  }
  const existingReal = fs.realpathSync(existing);
  assertInside(projectRoot, existingReal, '--output-root');
  const resolved = path.resolve(existingReal, ...suffix);
  assertInside(projectRoot, resolved, '--output-root');
  fs.mkdirSync(resolved, {recursive: true});
  const real = fs.realpathSync(resolved);
  assertInside(projectRoot, real, '--output-root');
  return real;
}

function readJson(file, label) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${label} 无法读取: ${error.message}`);
  }
}

function stringArray(value, label) {
  const values = Array.isArray(value) ? value : (value ? [value] : []);
  if (!values.length || values.some((item) => typeof item !== 'string' || !item.trim())) {
    throw new Error(`${label} 必须包含至少一个图片路径`);
  }
  return values;
}

function pageKeys(page) {
  return [page.sourcePageId, page.pageId, page.id, page.ardotPageId, page.pageName]
    .filter((value) => value !== undefined && value !== null)
    .map(String);
}

function selected(keys, filters) {
  if (!filters.size) return true;
  return keys.some((key) => filters.has(key));
}

function normalizeManifest(manifest, pageIds = []) {
  if (!manifest || !Array.isArray(manifest.pages)) throw new Error('无法识别 manifest：缺少 pages[]');
  const filters = new Set(pageIds.map(String));
  const items = [];
  let matchedPages = 0;
  for (const [pageIndex, page] of manifest.pages.entries()) {
    const keys = pageKeys(page);
    if (!selected(keys, filters)) continue;
    matchedPages += 1;
    const pageKey = keys[0] || `page-${pageIndex + 1}`;
    const pageLabel = String(page.pageName || page.label || pageKey);
    if (Array.isArray(page.states) && page.states.length) {
      for (const [stateIndex, state] of page.states.entries()) {
        const stateKey = String(state.key || `state-${stateIndex + 1}`);
        const id = `${pageKey}/${stateKey}`;
        const label = `${pageLabel} / ${state.label || stateKey}`;
        if (state.source || state.ardot) {
          const targets = [state.ardot && state.ardot.screenshot]
            .filter(Boolean)
            .concat((state.ardot && state.ardot.sectionScreenshots) || []);
          items.push({
            id,
            label,
            sourceImages: stringArray(state.source && state.source.screenshot, `${id} source.screenshot`),
            targetImages: stringArray(targets, `${id} ardot screenshot`),
          });
          continue;
        }
        if (state.sourceScreenshot || state.ardotScreenshot) {
          items.push({
            id,
            label,
            sourceImages: stringArray(state.sourceScreenshot, `${id} sourceScreenshot`),
            targetImages: stringArray(state.ardotScreenshot, `${id} ardotScreenshot`),
          });
          continue;
        }
        throw new Error(`无法识别 manifest 状态: ${id}`);
      }
      continue;
    }
    const source = page.sourceScreenshot || (page.source && page.source.screenshot);
    const targets = [page.ardotScreenshot || (page.ardot && page.ardot.screenshot)]
      .filter(Boolean)
      .concat((page.ardot && page.ardot.sectionScreenshots) || []);
    if (!source && !targets.length) throw new Error(`无法识别 manifest 页面证据: ${pageKey}`);
    items.push({
      id: pageKey,
      label: pageLabel,
      sourceImages: stringArray(source, `${pageKey} source screenshot`),
      targetImages: stringArray(targets, `${pageKey} Ardot screenshot`),
    });
  }
  if (filters.size && matchedPages === 0) throw new Error(`未找到 --page-id: ${[...filters].join(',')}`);
  if (!items.length) throw new Error('manifest 中没有可生成对照图的证据');
  return validateItemIds(items);
}

function normalizePairs(data, pageIds = []) {
  if (!data || data.schemaVersion !== 1 || !Array.isArray(data.items)) {
    throw new Error('pairs-file 必须包含 schemaVersion=1 和 items[]');
  }
  const filters = new Set(pageIds.map(String));
  const items = data.items.filter((item) => {
    if (!filters.size) return true;
    const id = String(item && item.id);
    return [...filters].some((filter) => id === filter || id.startsWith(`${filter}/`));
  }).map((item, index) => {
    if (!item || typeof item.id !== 'string' || !item.id.trim()) throw new Error(`items[${index}] 缺少 id`);
    if (typeof item.label !== 'string' || !item.label.trim()) throw new Error(`${item.id} 缺少 label`);
    return {
      id: item.id,
      label: item.label,
      sourceImages: stringArray(item.sourceImages, `${item.id} sourceImages`),
      targetImages: stringArray(item.targetImages, `${item.id} targetImages`),
    };
  });
  if (!items.length) throw new Error(filters.size ? 'pairs-file 中没有匹配的 item' : 'pairs-file.items 不能为空');
  return validateItemIds(items);
}

function validateItemIds(items) {
  const ids = new Set();
  for (const item of items) {
    if (ids.has(item.id)) throw new Error(`review item id 重复: ${item.id}`);
    ids.add(item.id);
  }
  return items;
}

function resolveItems(projectRoot, items) {
  return items.map((item) => ({
    ...item,
    sourceImages: item.sourceImages.map((file, index) => resolveImage(
      projectRoot, file, `${item.id} sourceImages[${index}]`,
    )),
    targetImages: item.targetImages.map((file, index) => resolveImage(
      projectRoot, file, `${item.id} targetImages[${index}]`,
    )),
  }));
}

function resolveImage(projectRoot, value, label) {
  const absolute = resolveExistingFile(projectRoot, value, label, true);
  const extension = path.extname(absolute).toLowerCase();
  return {
    relative: posixRelative(projectRoot, absolute),
    dataUri: `data:${IMAGE_MIME_TYPES.get(extension)};base64,${fs.readFileSync(absolute).toString('base64')}`,
  };
}

function chunk(items, size) {
  const result = [];
  for (let index = 0; index < items.length; index += size) result.push(items.slice(index, index + size));
  return result;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function imageGroup(title, images, options) {
  const figures = images.map((image, index) => `
    <figure>
      <img src="${image.dataUri}" alt="${escapeHtml(title)} ${index + 1}">
      ${images.length > 1 ? `<figcaption>${index + 1}/${images.length}</figcaption>` : ''}
    </figure>`).join('');
  return `<section class="image-group">
    <h3>${escapeHtml(title)}</h3>
    <div class="images">${figures}</div>
  </section>`;
}

function renderSheetHtml(items, sheetIndex, sheetCount, options) {
  const cards = items.map((item) => `<article class="review-item">
    <header><strong>${escapeHtml(item.label)}</strong><code>${escapeHtml(item.id)}</code></header>
    <div class="comparison">
      ${imageGroup('Source', item.sourceImages, options)}
      ${imageGroup('Ardot', item.targetImages, options)}
    </div>
  </article>`).join('\n');
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visual review ${sheetIndex + 1}/${sheetCount}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; color: #1f2328; background: #eef1f5; font: 14px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
  h1 { margin: 0 0 16px; font-size: 20px; }
  .review-item { margin: 0 0 18px; padding: 16px; border: 1px solid #d0d7de; border-radius: 10px; background: #fff; break-inside: avoid; }
  .review-item header { display: flex; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
  code { color: #57606a; font-size: 12px; }
  .comparison { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
  .image-group { min-width: 0; }
  .image-group h3 { margin: 0 0 8px; color: #57606a; font-size: 13px; }
  .images { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-start; }
  figure { margin: 0; padding: 8px; border: 1px solid #d8dee4; border-radius: 6px; background: #f6f8fa; }
  img { display: block; width: ${options.thumbnailWidth}px; height: ${options.thumbnailHeight}px; object-fit: contain; background: #fff; }
  figcaption { margin-top: 4px; color: #6e7781; text-align: center; font-size: 11px; }
</style>
</head>
<body>
<h1>Visual review ${sheetIndex + 1}/${sheetCount}</h1>
${cards}
</body>
</html>`;
}

function loadPlaywright(loader = require) {
  try {
    return loader('playwright');
  } catch (error) {
    throw new Error('未找到 Playwright；请安装 Playwright，或显式使用 --html-only 只生成 HTML');
  }
}

async function renderPngSheets(htmlFiles, outputRoot, options, playwright = loadPlaywright()) {
  let browser;
  try {
    browser = await playwright.chromium.launch({headless: true});
    const page = await browser.newPage({
      viewport: {width: Math.max(960, options.thumbnailWidth * 2 + 200), height: 720},
      deviceScaleFactor: 1,
    });
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (url === 'about:blank' || url.startsWith('data:')) await route.continue();
      else await route.abort();
    });
    for (const entry of htmlFiles) {
      await page.setContent(fs.readFileSync(entry.html, 'utf8'), {waitUntil: 'load'});
      await page.screenshot({path: entry.png, fullPage: true});
    }
  } catch (error) {
    throw new Error(`Playwright 生成对照图失败: ${error.message}`);
  } finally {
    if (browser) await browser.close();
  }
}

async function buildReview(options) {
  validateOptions(options);
  const projectCandidate = path.resolve(options.projectRoot || process.cwd());
  if (!fs.existsSync(projectCandidate) || !fs.statSync(projectCandidate).isDirectory()) {
    throw new Error('--project-root 不存在或不是目录');
  }
  const projectRoot = fs.realpathSync(projectCandidate);
  const inputValue = options.manifest || options.pairsFile;
  const inputFile = resolveExistingFile(
    projectRoot, inputValue, options.manifest ? '--manifest' : '--pairs-file',
  );
  const data = readJson(inputFile, options.manifest ? 'manifest' : 'pairs-file');
  const normalized = options.manifest
    ? normalizeManifest(data, options.pageIds)
    : normalizePairs(data, options.pageIds);
  const items = resolveItems(projectRoot, normalized);
  const groups = chunk(items, options.maxItemsPerSheet);
  const outputRoot = resolveOutputRoot(projectRoot, options.outputRoot);
  const playwright = options.htmlOnly ? null : loadPlaywright();
  const sheetFiles = [];
  const index = {schemaVersion: 1, sheets: []};
  for (const [sheetIndex, group] of groups.entries()) {
    const key = `review-${String(sheetIndex + 1).padStart(3, '0')}`;
    const html = path.join(outputRoot, `${key}.html`);
    const png = path.join(outputRoot, `${key}.png`);
    fs.writeFileSync(html, renderSheetHtml(group, sheetIndex, groups.length, options));
    sheetFiles.push({html, png});
    index.sheets.push({
      key,
      html: posixRelative(projectRoot, html),
      png: options.htmlOnly ? null : posixRelative(projectRoot, png),
      items: group.map((item) => ({
        id: item.id,
        label: item.label,
        sourceImages: item.sourceImages.map((image) => image.relative),
        targetImages: item.targetImages.map((image) => image.relative),
      })),
    });
  }
  if (!options.htmlOnly) await renderPngSheets(sheetFiles, outputRoot, options, playwright);
  const indexFile = path.join(outputRoot, 'index.json');
  fs.writeFileSync(indexFile, `${JSON.stringify(index, null, 2)}\n`);
  return {projectRoot, outputRoot, indexFile, index};
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(usage());
    return;
  }
  const result = await buildReview(options);
  console.log(`视觉对照图生成完成: ${result.index.sheets.length} 张 / ${result.index.sheets.reduce((sum, sheet) => sum + sheet.items.length, 0)} 项`);
  console.log(`索引: ${posixRelative(result.projectRoot, result.indexFile)}`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error.message);
    process.exit(1);
  });
}

module.exports = {
  buildReview,
  chunk,
  escapeHtml,
  loadPlaywright,
  normalizeManifest,
  normalizePairs,
  parseArgs,
  renderSheetHtml,
  validateOptions,
};
