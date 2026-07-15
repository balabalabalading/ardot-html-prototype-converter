#!/usr/bin/env node
/** Inspect mobile Axure pages before writing state regions. */
const fs = require('fs');
const path = require('path');
const {chromium} = require('playwright');

const VALUE_ARGS = new Set([
  '--project-root', '--base-url', '--page-manifest', '--output-root',
  '--viewport-width', '--viewport-height', '--max-width', '--max-height',
]);

function parseArgs(argv) {
  const options = {pageIds: []};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--page-id') {
      const value = argv[index + 1];
      if (!value || value.startsWith('--')) throw new Error('--page-id 缺少值');
      options.pageIds.push(value);
      index += 1;
      continue;
    }
    if (!VALUE_ARGS.has(argument)) throw new Error(`未知参数: ${argument}`);
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`${argument} 缺少值`);
    const key = argument.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    options[key] = value;
    index += 1;
  }
  return options;
}

function resolveFrom(root, value) {
  return path.isAbsolute(value) ? value : path.join(root, value);
}

function loadPages(manifest) {
  if (Array.isArray(manifest)) return manifest;
  if (Array.isArray(manifest.pages)) return manifest.pages;
  throw new Error('page manifest 必须是数组或包含 pages[]');
}

function asPositiveNumber(value, fallback, label) {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new Error(`${label} 必须是正数`);
  return number;
}

function pageUrl(baseUrl, relativeUrl) {
  return new URL(relativeUrl, baseUrl).toString();
}

function safeName(value) {
  return String(value).replace(/[^a-zA-Z0-9._-]+/g, '_');
}

function isAnnotationCandidate(widget) {
  const color = widget.color || '';
  const text = widget.text || '';
  return /rgb\(255,\s*51,\s*153\)|#ff3399/i.test(color)
    || (/[A-Z]{2}\d{3}/.test(text) && /改动|新增|调整|规则|逻辑|说明/.test(text));
}

function maximum(items, selector, fallback) {
  return Math.ceil(Math.max(fallback, ...items.map(selector)));
}

async function inspectPage(page) {
  return page.evaluate(() => {
    const widgetPattern = /^u\d+(?:_seg\d+)?$/;
    const widgets = [...document.querySelectorAll('#base [id]')]
      .filter((element) => widgetPattern.test(element.id))
      .filter((element) => {
        let current = element;
        while (current && current !== document.documentElement) {
          const style = getComputedStyle(current);
          if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
          if (current.hidden || current.getAttribute('aria-hidden') === 'true') return false;
          if (current.id === 'base') break;
          current = current.parentElement;
        }
        return true;
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          id: element.id,
          x: Math.round((rect.left + scrollX) * 10) / 10,
          y: Math.round((rect.top + scrollY) * 10) / 10,
          w: Math.round(rect.width * 10) / 10,
          h: Math.round(rect.height * 10) / 10,
          text: (element.innerText || '').replace(/\u200b/g, '').trim().slice(0, 240) || null,
          color: style.color || null,
        };
      })
      .filter((widget) => widget.w >= 1 && widget.h >= 1);
    return {
      title: document.title,
      documentWidth: document.documentElement.scrollWidth,
      documentHeight: document.documentElement.scrollHeight,
      widgets,
    };
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const projectRoot = path.resolve(args.projectRoot || process.cwd());
  const baseUrl = args.baseUrl || process.env.MOBILE_PROTOTYPE_BASE_URL || 'http://127.0.0.1:8765/';
  const viewportWidth = asPositiveNumber(args.viewportWidth, 375, '--viewport-width');
  const viewportHeight = asPositiveNumber(args.viewportHeight, 812, '--viewport-height');
  const maxWidth = asPositiveNumber(args.maxWidth, 4000, '--max-width');
  const maxHeight = asPositiveNumber(args.maxHeight, 10000, '--max-height');
  const manifestPath = resolveFrom(projectRoot, args.pageManifest || 'out/pages_manifest.json');
  const outputRoot = resolveFrom(projectRoot, args.outputRoot || 'out/probes/mobile-regions');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const requested = new Set(args.pageIds);
  const pages = loadPages(manifest).filter((item) => !requested.size || requested.has(item.id));
  if (!pages.length) throw new Error('未匹配到页面；使用 --page-id 传入 manifest 中的页面 ID');
  fs.mkdirSync(outputRoot, {recursive: true});

  let browser;
  try {
    browser = await chromium.launch();
  } catch (error) {
    throw new Error(`Playwright/Chromium 启动失败；受限环境请先处理浏览器权限。\n${error.message}`);
  }

  const page = await browser.newPage({viewport: {width: viewportWidth, height: viewportHeight}});
  const cdp = await page.context().newCDPSession(page);
  const results = [];
  try {
    for (const sourcePage of pages) {
      if (!sourcePage.id || !sourcePage.url) throw new Error(`页面缺少 id/url: ${JSON.stringify(sourcePage)}`);
      await page.goto(pageUrl(baseUrl, sourcePage.url), {waitUntil: 'load', timeout: 30000});
      await page.waitForTimeout(1200);
      const metrics = await inspectPage(page);
      const annotations = metrics.widgets.filter(isAnnotationCandidate);
      const businessWidgets = metrics.widgets.filter((widget) => !isAnnotationCandidate(widget));
      const maxWidgetX = maximum(metrics.widgets, (widget) => widget.x + widget.w, viewportWidth);
      const maxWidgetY = maximum(metrics.widgets, (widget) => widget.y + widget.h, viewportHeight);
      const businessMaxX = maximum(businessWidgets, (widget) => widget.x + widget.w, viewportWidth);
      const businessMaxY = maximum(businessWidgets, (widget) => widget.y + widget.h, viewportHeight);
      const warnings = [];
      if (metrics.documentWidth > viewportWidth && businessMaxX <= viewportWidth + 4) {
        warnings.push('页面超宽主要来自批注候选；不要仅凭 documentWidth 新增状态');
      } else if (businessMaxX > viewportWidth + 4) {
        warnings.push('业务节点超出视口；人工确认它是并排状态、说明稿还是异常布局');
      }

      const screenshotPath = path.join(outputRoot, `${safeName(sourcePage.id)}.png`);
      const captured = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
        fromSurface: true,
        clip: {
          x: 0,
          y: 0,
          width: Math.min(maxWidgetX, maxWidth),
          height: Math.min(maxWidgetY, maxHeight),
          scale: 1,
        },
      });
      fs.writeFileSync(screenshotPath, Buffer.from(captured.data, 'base64'));
      results.push({
        pageId: sourcePage.id,
        pageName: sourcePage.pageName,
        path: sourcePage.path,
        url: sourcePage.url,
        title: metrics.title,
        documentWidth: metrics.documentWidth,
        documentHeight: metrics.documentHeight,
        maxWidgetX,
        maxWidgetY,
        businessMaxX,
        businessMaxY,
        widgetCount: metrics.widgets.length,
        annotationCandidateCount: annotations.length,
        suggestedDefaultRegion: {x: 0, y: 0, width: viewportWidth, height: businessMaxY},
        warnings,
        screenshot: path.relative(projectRoot, screenshotPath),
        annotationCandidates: annotations,
        widgets: metrics.widgets,
      });
      console.log(`[${sourcePage.id}] ${metrics.title} widgets=${metrics.widgets.length} businessMaxX=${businessMaxX}`);
    }
  } finally {
    await browser.close();
  }

  const metricsPath = path.join(outputRoot, 'metrics.json');
  fs.writeFileSync(metricsPath, JSON.stringify(results, null, 2));
  console.log(`探测结果: ${path.relative(projectRoot, metricsPath)}`);
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exit(1);
});
