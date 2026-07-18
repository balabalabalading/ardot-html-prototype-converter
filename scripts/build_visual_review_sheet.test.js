const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  buildReview,
  chunk,
  escapeHtml,
  loadPlaywright,
  normalizeManifest,
  normalizePairs,
  parseArgs,
  renderSheetHtml,
  validateOptions,
} = require('./build_visual_review_sheet');

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=',
  'base64',
);

function temporaryProject(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ardot-visual-review-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  return root;
}

function writeJson(root, name, value) {
  const file = path.join(root, name);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
  return file;
}

function writePng(root, name) {
  const file = path.join(root, name);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, PNG);
  return file;
}

function options(root, extra = {}) {
  return {
    projectRoot: root,
    outputRoot: 'out/review',
    pageIds: [],
    maxItemsPerSheet: 4,
    thumbnailWidth: 240,
    thumbnailHeight: 360,
    htmlOnly: true,
    ...extra,
  };
}

test('parseArgs parses filters and dimensions', () => {
  const parsed = parseArgs([
    '--project-root', '/tmp/project', '--manifest', 'manifest.json', '--page-id', 'a,b',
    '--page-id', 'c', '--max-items-per-sheet', '3', '--thumbnail-width', '200',
    '--thumbnail-height', '300', '--html-only',
  ]);
  assert.deepEqual(parsed.pageIds, ['a', 'b', 'c']);
  assert.equal(parsed.maxItemsPerSheet, 3);
  assert.equal(parsed.thumbnailWidth, 200);
  assert.equal(parsed.thumbnailHeight, 300);
  assert.equal(parsed.htmlOnly, true);
});

test('validateOptions requires exactly one input', () => {
  assert.throws(() => validateOptions(options('/tmp')), /必须且只能提供一个/);
  assert.throws(() => validateOptions(options('/tmp', {manifest: 'a', pairsFile: 'b'})), /必须且只能提供一个/);
});

test('normalizes mobile, PC state and PC page evidence', () => {
  const items = normalizeManifest({pages: [
    {
      sourcePageId: 'mobile', pageName: 'Mobile', states: [{
        key: 'default', label: 'Default',
        source: {screenshot: 'source.png'},
        ardot: {screenshot: 'target.png', sectionScreenshots: ['section.png']},
      }],
    },
    {
      pageId: 'pc-dialog', pageName: 'Dialog', states: [{
        key: 'open', label: 'Open', sourceScreenshot: 'dialog-source.png', ardotScreenshot: 'dialog-target.png',
      }],
    },
    {
      id: 'pc-page', pageName: 'Page', sourceScreenshot: 'page-source.png', ardotScreenshot: 'page-target.png',
    },
  ]});
  assert.deepEqual(items.map((item) => item.id), ['mobile/default', 'pc-dialog/open', 'pc-page']);
  assert.deepEqual(items[0].targetImages, ['target.png', 'section.png']);
});

test('normalizes and filters generic pairs without reordering input', () => {
  const items = normalizePairs({schemaVersion: 1, items: [
    {id: 'b/one', label: 'B', sourceImages: ['b.png'], targetImages: ['b2.png']},
    {id: 'a/one', label: 'A', sourceImages: ['a.png'], targetImages: ['a2.png']},
  ]}, ['a']);
  assert.deepEqual(items.map((item) => item.id), ['a/one']);
});

test('rejects unknown manifest shapes instead of guessing fields', () => {
  assert.throws(() => normalizeManifest({pages: [{id: 'unknown'}]}), /无法识别 manifest 页面证据/);
  assert.throws(() => normalizeManifest({entries: []}), /缺少 pages/);
});

test('chunks review items deterministically', () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 4), [[1, 2, 3, 4], [5]]);
});

test('escapes labels and ids in generated HTML', () => {
  const escaped = escapeHtml('<tag attr="x">&\'');
  assert.equal(escaped, '&lt;tag attr=&quot;x&quot;&gt;&amp;&#39;');
  const html = renderSheetHtml([{
    id: '<id>', label: 'A&B',
    sourceImages: [{dataUri: 'data:image/png;base64,AA=='}],
    targetImages: [{dataUri: 'data:image/png;base64,AA=='}],
  }], 0, 1, {thumbnailWidth: 100, thumbnailHeight: 100});
  assert.match(html, /A&amp;B/);
  assert.doesNotMatch(html, /<id>/);
});

test('buildReview creates HTML sheets and a relative-path index', async (t) => {
  const root = temporaryProject(t);
  for (const name of ['source.png', 'target.png', 'source-2.png', 'target-2.png']) writePng(root, name);
  writeJson(root, 'pairs.json', {schemaVersion: 1, items: [
    {id: 'one', label: 'One', sourceImages: ['source.png'], targetImages: ['target.png']},
    {id: 'two', label: 'Two', sourceImages: ['source-2.png'], targetImages: ['target-2.png']},
  ]});
  const result = await buildReview(options(root, {pairsFile: 'pairs.json', maxItemsPerSheet: 1}));
  assert.equal(result.index.sheets.length, 2);
  assert.equal(result.index.sheets[0].png, null);
  assert.equal(result.index.sheets[0].html, 'out/review/review-001.html');
  assert.equal(result.index.sheets[0].items[0].sourceImages[0], 'source.png');
  assert.equal(fs.existsSync(path.join(root, 'out/review/index.json')), true);
  assert.equal(fs.readFileSync(path.join(root, 'out/review/review-001.html'), 'utf8').includes(root), false);
});

test('rejects missing files and unsupported image formats', async (t) => {
  const root = temporaryProject(t);
  writePng(root, 'target.png');
  writeJson(root, 'missing.json', {schemaVersion: 1, items: [
    {id: 'one', label: 'One', sourceImages: ['missing.png'], targetImages: ['target.png']},
  ]});
  await assert.rejects(buildReview(options(root, {pairsFile: 'missing.json'})), /不存在/);
  fs.writeFileSync(path.join(root, 'source.gif'), 'not-an-image');
  writeJson(root, 'unsupported.json', {schemaVersion: 1, items: [
    {id: 'one', label: 'One', sourceImages: ['source.gif'], targetImages: ['target.png']},
  ]});
  await assert.rejects(buildReview(options(root, {pairsFile: 'unsupported.json'})), /仅支持 PNG、JPEG 或 WebP/);
});

test('rejects parent traversal and symlink escape', async (t) => {
  const container = temporaryProject(t);
  const root = path.join(container, 'project');
  fs.mkdirSync(root);
  writePng(container, 'outside.png');
  writePng(root, 'target.png');
  writeJson(root, 'traversal.json', {schemaVersion: 1, items: [
    {id: 'one', label: 'One', sourceImages: ['../outside.png'], targetImages: ['target.png']},
  ]});
  await assert.rejects(buildReview(options(root, {pairsFile: 'traversal.json'})), /必须位于 --project-root 内/);
  fs.symlinkSync(path.join(container, 'outside.png'), path.join(root, 'linked.png'));
  writeJson(root, 'symlink.json', {schemaVersion: 1, items: [
    {id: 'one', label: 'One', sourceImages: ['linked.png'], targetImages: ['target.png']},
  ]});
  await assert.rejects(buildReview(options(root, {pairsFile: 'symlink.json'})), /必须位于 --project-root 内/);
});

test('rejects output roots that escape through traversal or symlinks', async (t) => {
  const container = temporaryProject(t);
  const root = path.join(container, 'project');
  const outside = path.join(container, 'outside');
  fs.mkdirSync(root);
  fs.mkdirSync(outside);
  writePng(root, 'source.png');
  writePng(root, 'target.png');
  writeJson(root, 'pairs.json', {schemaVersion: 1, items: [
    {id: 'one', label: 'One', sourceImages: ['source.png'], targetImages: ['target.png']},
  ]});
  await assert.rejects(buildReview(options(root, {
    pairsFile: 'pairs.json', outputRoot: '../outside',
  })), /必须位于 --project-root 内/);
  fs.symlinkSync(outside, path.join(root, 'linked-output'));
  await assert.rejects(buildReview(options(root, {
    pairsFile: 'pairs.json', outputRoot: 'linked-output',
  })), /必须位于 --project-root 内/);
});

test('reports missing Playwright without silently degrading', () => {
  assert.throws(() => loadPlaywright(() => {
    throw new Error('missing');
  }), /--html-only/);
});

test('Playwright integration generates PNG when explicitly enabled', {
  skip: process.env.ARDOT_VISUAL_REVIEW_INTEGRATION !== '1',
}, async (t) => {
  const root = temporaryProject(t);
  writePng(root, 'source.png');
  writePng(root, 'target.png');
  writeJson(root, 'pairs.json', {schemaVersion: 1, items: [
    {id: 'one', label: 'One', sourceImages: ['source.png'], targetImages: ['target.png']},
  ]});
  const result = await buildReview(options(root, {pairsFile: 'pairs.json', htmlOnly: false}));
  const png = path.join(root, result.index.sheets[0].png);
  assert.equal(fs.existsSync(png), true);
  assert.ok(fs.statSync(png).size > 0);
});
