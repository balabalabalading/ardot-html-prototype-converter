#!/usr/bin/env node
/**
 * Render Axure/HTML mobile prototype states into state-level evidence.
 *
 * Requires Playwright in the executing workspace/runtime.
 */
const { chromium } = require('playwright');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');

function parseArgs(argv) {
  const options = { pageIds: [] };
  const valueFlags = new Set([
    '--project-root', '--base-url', '--page-manifest', '--state-config',
    '--output-root', '--page-id', '--device-scale-factor',
  ]);
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (!valueFlags.has(argument)) throw new Error(`未知参数: ${argument}`);
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`${argument} 缺少值`);
    index += 1;
    if (argument === '--page-id') options.pageIds.push(...value.split(',').filter(Boolean));
    else options[argument.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
  }
  return options;
}

function resolveFrom(root, value) {
  return path.isAbsolute(value) ? value : path.join(root, value);
}

function safeKey(value) {
  return String(value || 'default').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'default';
}

function loadPages(manifest) {
  const pages = Array.isArray(manifest) ? manifest : manifest.pages;
  if (!Array.isArray(pages)) throw new Error('page manifest 必须是数组或包含 pages[]');
  return pages.map((page) => ({
    ...page,
    id: page.id || page.pageId || page.sourcePageId,
    pageName: page.pageName || page.name || (page.path && page.path.split('/').pop().trim()),
    url: page.url || page.href || page.html,
  }));
}

function stateDefaults(config) {
  return {
    viewportWidth: 375,
    viewportHeight: 812,
    sliceHeight: 700,
    ...(config.defaults || {}),
  };
}

function statesFor(config, pageId) {
  if (config.pages) {
    const page = config.pages[pageId];
    return page && (Array.isArray(page) ? page : page.states);
  }
  return config[pageId];
}

function normalizedRecipe(state) {
  if (state.recipe) return {...state.recipe, actions: state.recipe.actions || []};
  const actions = state.actions || [];
  return {
    type: actions.length ? 'interaction' : 'source-region',
    actions,
  };
}

function validateState(pageId, state) {
  if (!state.key || !state.label) throw new Error(`${pageId} 存在无 key/label 状态`);
  if (!state.region || !Number.isFinite(state.region.width) || state.region.width <= 0
    || !Number.isFinite(state.region.height) || state.region.height <= 0) {
    throw new Error(`${pageId}/${state.key} region.width/height 必须是正数`);
  }
  if (state.sourceType && !['structured', 'composite-image'].includes(state.sourceType)) {
    throw new Error(`${pageId}/${state.key} sourceType 无效: ${state.sourceType}`);
  }
  if (Object.prototype.hasOwnProperty.call(state, 'beforeCaptureWaitMs')
    && (!Number.isFinite(state.beforeCaptureWaitMs) || state.beforeCaptureWaitMs < 0)) {
    throw new Error(`${pageId}/${state.key} beforeCaptureWaitMs 必须是非负数`);
  }
  const recipe = normalizedRecipe(state);
  const allowed = new Set(['initial-load', 'source-region', 'interaction']);
  if (!allowed.has(recipe.type)) throw new Error(`${pageId}/${state.key} recipe.type 无效: ${recipe.type}`);
  if (!Array.isArray(recipe.actions)) throw new Error(`${pageId}/${state.key} recipe.actions 必须是数组`);
  if (recipe.type !== 'interaction' && recipe.actions.length) {
    throw new Error(`${pageId}/${state.key} 只有 interaction 允许 actions`);
  }
  if (recipe.type === 'interaction' && !recipe.actions.length) {
    throw new Error(`${pageId}/${state.key} interaction 必须包含 actions`);
  }
  recipe.actions.forEach((action, index) => {
    const label = `${pageId}/${state.key} action#${index + 1}`;
    if (action.type === 'wait') {
      if (!Number.isFinite(action.ms) || action.ms < 0) throw new Error(`${label} wait.ms 必须是非负数`);
      return;
    }
    if (action.type !== 'click') throw new Error(`${label} 不支持动作: ${action.type}`);
    if (Boolean(action.widgetId) === Boolean(action.text)) {
      throw new Error(`${label} click 必须且只能提供 widgetId 或唯一 text`);
    }
    if (Object.prototype.hasOwnProperty.call(action, 'exact') && typeof action.exact !== 'boolean') {
      throw new Error(`${label} click.exact 必须是布尔值`);
    }
    if (Object.prototype.hasOwnProperty.call(action, 'force') && typeof action.force !== 'boolean') {
      throw new Error(`${label} click.force 必须是布尔值`);
    }
    if (Object.prototype.hasOwnProperty.call(action, 'waitAfterMs')
      && (!Number.isFinite(action.waitAfterMs) || action.waitAfterMs < 0)) {
      throw new Error(`${label} click.waitAfterMs 必须是非负数`);
    }
  });
  return recipe;
}

function downloadAsset(baseUrl, outputRoot, relativeUrl, pageId) {
  if (!relativeUrl || relativeUrl === 'none' || relativeUrl.startsWith('data:')) return Promise.resolve(null);
  let url;
  try { url = new URL(relativeUrl, baseUrl); } catch (_) { return Promise.resolve(null); }
  const target = path.join(outputRoot, 'images', pageId, path.basename(url.pathname));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const client = url.protocol === 'https:' ? https : http;
  return new Promise((resolve) => {
    const file = fs.createWriteStream(target);
    client.get(url, (response) => {
      if (response.statusCode !== 200) {
        file.close();
        try { fs.unlinkSync(target); } catch (_) {}
        resolve(null);
        return;
      }
      response.pipe(file);
      file.on('finish', () => { file.close(); resolve(target); });
    }).on('error', () => {
      try { fs.unlinkSync(target); } catch (_) {}
      resolve(null);
    });
  });
}

async function executeRecipe(page, sourcePage, state, recipe) {
  for (const [index, action] of recipe.actions.entries()) {
    const label = `${sourcePage.id}/${state.key} action#${index + 1}`;
    if (action.type === 'wait') {
      await page.waitForTimeout(action.ms ?? 250);
      continue;
    }
    if (action.type !== 'click') throw new Error(`${label} 不支持动作: ${action.type}`);

    let locator;
    if (action.widgetId) {
      const id = String(action.widgetId).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      locator = page.locator(`[id="${id}"]`);
      const count = await locator.count();
      if (count !== 1) throw new Error(`${label} widgetId=${action.widgetId} 匹配 ${count} 个节点`);
    } else if (action.text) {
      locator = page.getByText(action.text, { exact: action.exact !== false });
      const count = await locator.count();
      if (count !== 1) throw new Error(`${label} 文字“${action.text}”匹配 ${count} 个节点`);
    } else {
      throw new Error(`${label} click 必须提供 widgetId；仅在文字唯一时才允许 text`);
    }
    await locator.click({ force: action.force !== false });
    await page.waitForTimeout(action.waitAfterMs ?? 250);
  }
  if (state.beforeCaptureWaitMs !== undefined) await page.waitForTimeout(state.beforeCaptureWaitMs);
}

async function extractSlice(page, region, sliceTop, sliceHeight) {
  await page.evaluate(({ x, y }) => window.scrollTo(x, y), {
    x: region.x,
    y: region.y + sliceTop,
  });
  await page.waitForTimeout(80);

  return page.evaluate(({ region, sliceTop, sliceHeight }) => {
    const widgetId = /^u\d+(?:_seg\d+)?$/;
    const widgets = [...document.querySelectorAll('#base [id]')]
      .filter((element) => widgetId.test(element.id));

    function ancestorsVisible(element) {
      let current = element;
      while (current && current !== document.documentElement) {
        const style = getComputedStyle(current);
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
        if (current.hidden || current.getAttribute('aria-hidden') === 'true') return false;
        if (current.id === 'base') break;
        current = current.parentElement;
      }
      return true;
    }

    function styleOf(element, names) {
      const style = getComputedStyle(element);
      return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
    }

    function visibleAtStack(element, rect, textElement) {
      const viewportX = rect.left + Math.min(Math.max(rect.width / 2, 2), Math.max(rect.width - 2, 2));
      const viewportY = rect.top + Math.min(Math.max(rect.height / 2, 2), Math.max(rect.height - 2, 2));
      if (viewportX < 0 || viewportX >= innerWidth || viewportY < 0 || viewportY >= innerHeight) return true;
      const top = document.elementFromPoint(viewportX, viewportY);
      if (!top) return true;
      return element.contains(top) || Boolean(textElement && textElement.contains(top));
    }

    const minY = region.y + sliceTop;
    const maxY = minY + sliceHeight;
    const result = [];

    widgets.forEach((element, domIndex) => {
      if (!ancestorsVisible(element)) return;
      const rect = element.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const absolute = {x: rect.left + scrollX, y: rect.top + scrollY, w: rect.width, h: rect.height};
      const centerX = absolute.x + absolute.w / 2;
      const centerY = absolute.y + absolute.h / 2;
      if (centerX < region.x || centerX >= region.x + region.width || centerY < minY || centerY >= maxY) return;

      const children = [...element.children];
      const divElement = children.find((child) => child.id && child.id.endsWith('_div')) || null;
      const textElement = children.find((child) => child.id && child.id.endsWith('_text')) || null;
      const imageElement = element.querySelector('img, [id$="_div"] img');
      const inputElement = element.matches('input,textarea,select') ? element : element.querySelector('input,textarea,select');
      const className = (element.className && element.className.baseVal !== undefined
        ? element.className.baseVal : element.className || '').trim();
      const isLeaf = divElement || textElement || imageElement || inputElement
        || /img|image|iconfont|box_|shape|radio_button|checkbox|text_field|link_button|heading|paragraph/.test(className);
      if (!isLeaf || !visibleAtStack(element, rect, textElement)) return;

      let text = null;
      let textStyle = {};
      if (textElement) {
        text = (textElement.textContent || '').replace(/\u200b/g, '').trim() || null;
        textStyle = styleOf(textElement, [
          'font-size', 'font-family', 'font-weight', 'color', 'text-align',
          'line-height', 'letter-spacing', 'text-decoration',
        ]);
      } else if (inputElement) {
        text = inputElement.value || inputElement.getAttribute('placeholder') || null;
        textStyle = styleOf(inputElement, ['font-size', 'font-family', 'font-weight', 'color', 'text-align', 'line-height']);
      }

      const boxStyle = divElement ? styleOf(divElement, [
        'background-color', 'border-top-width', 'border-top-color', 'border-radius',
        'box-shadow', 'opacity', 'position', 'z-index',
      ]) : styleOf(element, ['background-color', 'opacity', 'position', 'z-index']);
      const hasVisualBox = boxStyle['background-color']
        && !['transparent', 'rgba(0, 0, 0, 0)'].includes(boxStyle['background-color']);
      if (!text && !imageElement && !hasVisualBox) return;

      result.push({
        id: element.id,
        domIndex,
        cls: className,
        tag: element.tagName,
        x: Math.round((absolute.x - region.x) * 10) / 10,
        y: Math.round((absolute.y - region.y) * 10) / 10,
        w: Math.round(absolute.w * 10) / 10,
        h: Math.round(absolute.h * 10) / 10,
        text,
        role: inputElement ? inputElement.tagName.toLowerCase() : null,
        style: {
          ...textStyle,
          fill: boxStyle['background-color'] || null,
          stroke: boxStyle['border-top-color'] || null,
          strokeWidth: Number.parseFloat(boxStyle['border-top-width']) || 0,
          cornerRadius: boxStyle['border-radius'] || null,
          shadow: boxStyle['box-shadow'] || null,
          opacity: Number.parseFloat(boxStyle.opacity) || 1,
          position: boxStyle.position || null,
          zIndex: boxStyle['z-index'] || null,
        },
        img: imageElement ? (imageElement.getAttribute('src') || imageElement.src) : null,
      });
    });
    return result;
  }, { region, sliceTop, sliceHeight });
}

function isAnnotation(node) {
  const color = (node.style && node.style.color) || '';
  return /rgb\(255,\s*51,\s*153\)|#ff3399/i.test(color)
    || (node.text && /[A-Z]{2}\d{3}/.test(node.text) && /改动|新增|调整|规则|逻辑/.test(node.text));
}

function dedupe(nodes) {
  const map = new Map();
  for (const node of nodes) {
    const key = [node.text || '', node.x, node.y, node.w, node.h, node.img || '', node.role || ''].join('|');
    const previous = map.get(key);
    if (!previous || node.domIndex > previous.domIndex) map.set(key, node);
  }
  return [...map.values()].sort((a, b) => a.y - b.y || a.x - b.x || a.domIndex - b.domIndex);
}

function stateSignature(nodes) {
  const normalized = nodes.map((node) => [node.text || '', node.x, node.y, node.w, node.h, node.role || '']);
  return crypto.createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

async function renderState({page, cdp, sourcePage, state, recipe, defaults, baseUrl, outputRoot, projectRoot}) {
  const key = safeKey(state.key);
  const region = {
    x: state.region.x || 0,
    y: state.region.y || 0,
    width: state.region.width || defaults.viewportWidth,
    height: state.region.height,
  };
  const slices = [];
  for (let top = 0; top < region.height; top += defaults.sliceHeight) {
    slices.push(await extractSlice(page, region, top, Math.min(defaults.sliceHeight, region.height - top)));
  }
  const allNodes = dedupe(slices.flat());
  const annotations = allNodes.filter(isAnnotation);
  const businessNodes = allNodes.filter((node) => !isAnnotation(node));

  for (const node of businessNodes) {
    if (!node.img) continue;
    const local = await downloadAsset(baseUrl, outputRoot, node.img, sourcePage.id);
    node.imgLocal = local ? path.relative(outputRoot, local) : null;
  }

  const elementDir = path.join(outputRoot, 'elements', sourcePage.id);
  const screenshotDir = path.join(outputRoot, 'screenshots', sourcePage.id);
  fs.mkdirSync(elementDir, { recursive: true });
  fs.mkdirSync(screenshotDir, { recursive: true });
  const elementPath = path.join(elementDir, `${key}.json`);
  const screenshotPath = path.join(screenshotDir, `${key}.png`);
  const businessTextCount = businessNodes.filter((node) => node.text).length;
  const output = {
    schemaVersion: 2,
    pageId: sourcePage.id,
    pageName: sourcePage.pageName,
    url: sourcePage.url,
    path: sourcePage.path,
    state: {
      key,
      label: state.label,
      kind: state.kind || 'screen',
      sourceType: state.sourceType || 'structured',
      interactionRecipe: recipe,
    },
    sourceRegion: region,
    viewportWidth: defaults.viewportWidth,
    contentHeight: region.height,
    nodeCount: businessNodes.length,
    businessTextCount,
    signature: stateSignature(businessNodes),
    nodes: businessNodes,
  };
  fs.writeFileSync(elementPath, JSON.stringify(output, null, 2));

  const captured = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    fromSurface: true,
    clip: {x: region.x, y: region.y, width: region.width, height: region.height, scale: 1},
  });
  fs.writeFileSync(screenshotPath, Buffer.from(captured.data, 'base64'));
  return {
    key,
    label: state.label,
    nodeCount: businessNodes.length,
    businessTextCount,
    signature: output.signature,
    annotations,
    elementJson: path.relative(projectRoot, elementPath),
    screenshot: path.relative(projectRoot, screenshotPath),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const projectRoot = path.resolve(args.projectRoot || process.cwd());
  const baseUrl = args.baseUrl || process.env.MOBILE_PROTOTYPE_BASE_URL || 'http://127.0.0.1:8765/';
  const pageManifestPath = resolveFrom(projectRoot, args.pageManifest || 'out/pages_manifest.json');
  const stateConfigPath = resolveFrom(projectRoot, args.stateConfig || 'scripts/mobile_states.json');
  const outputRoot = resolveFrom(projectRoot, args.outputRoot || 'out');
  const pageManifest = JSON.parse(fs.readFileSync(pageManifestPath));
  const stateConfig = JSON.parse(fs.readFileSync(stateConfigPath));
  const defaults = stateDefaults(stateConfig);
  const requested = new Set(args.pageIds);
  const pages = loadPages(pageManifest).filter((page) => !requested.size || requested.has(page.id));
  if (!pages.length) throw new Error('未匹配到页面');
  for (const page of pages) {
    if (!page.id || !page.url) throw new Error(`页面缺少 id/url: ${JSON.stringify(page)}`);
    const states = statesFor(stateConfig, page.id);
    if (!Array.isArray(states) || !states.length) throw new Error(`${page.id} 未定义 states`);
    states.forEach((state) => validateState(page.id, state));
  }

  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: {width: defaults.viewportWidth, height: defaults.viewportHeight},
    deviceScaleFactor: Number(args.deviceScaleFactor || 1),
  });
  const cdp = await page.context().newCDPSession(page);
  try {
    console.log(`待抓取页面数: ${pages.length}`);
    for (const sourcePage of pages) {
      console.log(`\n[${sourcePage.id}] ${sourcePage.pageName}`);
      const annotations = [];
      for (const state of statesFor(stateConfig, sourcePage.id)) {
        const recipe = validateState(sourcePage.id, state);
        const url = new URL(encodeURI(sourcePage.url), baseUrl).toString();
        await page.goto(url, {waitUntil: 'load', timeout: 30000});
        await page.waitForTimeout(state.initialWaitMs || 1200);
        await executeRecipe(page, sourcePage, state, recipe);
        const record = await renderState({
          page, cdp, sourcePage, state, recipe, defaults, baseUrl, outputRoot, projectRoot,
        });
        annotations.push(...record.annotations.map((node) => ({state: record.key, ...node})));
        console.log(`  ${record.key}: 节点 ${record.nodeCount}, 文本 ${record.businessTextCount}, 签名 ${record.signature.slice(0, 12)}`);
      }
      const annotationDir = path.join(outputRoot, 'annotations');
      fs.mkdirSync(annotationDir, {recursive: true});
      fs.writeFileSync(path.join(annotationDir, `${sourcePage.id}.json`), JSON.stringify({
        pageId: sourcePage.id,
        pageName: sourcePage.pageName,
        annotations: dedupe(annotations),
      }, null, 2));
    }
  } finally {
    await browser.close();
  }
  console.log('\n状态化抓取完成。');
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exit(1);
});
