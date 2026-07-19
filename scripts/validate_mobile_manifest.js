#!/usr/bin/env node
/** Validate the mobile Manifest v2 contract and state-level evidence. */
const fs = require('fs');
const path = require('path');

const STATUS_ENUMS = new Set([
  'not_started', 'rendered', 'sample_ready', 'completed', 'needs_rebuild', 'blocked',
]);
const RECIPE_TYPES = new Set(['initial-load', 'source-region', 'interaction']);

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (!['--project-root', '--manifest', '--state-config'].includes(argument)) {
      throw new Error(`未知参数: ${argument}`);
    }
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`${argument} 缺少值`);
    index += 1;
    options[argument.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
  }
  return options;
}

function resolveFrom(root, value) {
  return path.isAbsolute(value) ? value : path.join(root, value);
}

function readJson(file, label) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${label} 无法读取: ${file}\n${error.message}`);
  }
}

function nonEmptyFile(root, relativePath, label) {
  if (!relativePath || typeof relativePath !== 'string') throw new Error(`${label} 缺少路径`);
  const file = resolveFrom(root, relativePath);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile() || fs.statSync(file).size === 0) {
    throw new Error(`${label} 不存在或为空: ${relativePath}`);
  }
  return file;
}

function uint24LE(buffer, offset) {
  return buffer[offset] | (buffer[offset + 1] << 8) | (buffer[offset + 2] << 16);
}

function imageDimensions(file) {
  const buffer = fs.readFileSync(file);
  if (buffer.length >= 24 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return {format: 'png', width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20)};
  }
  if (buffer.length >= 30 && buffer.toString('ascii', 0, 4) === 'RIFF'
    && buffer.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buffer.toString('ascii', 12, 16);
    if (chunk === 'VP8X') {
      return {format: 'webp', width: uint24LE(buffer, 24) + 1, height: uint24LE(buffer, 27) + 1};
    }
    if (chunk === 'VP8L' && buffer[20] === 0x2f) {
      const width = 1 + (buffer[21] | ((buffer[22] & 0x3f) << 8));
      const height = 1 + ((buffer[22] >> 6) | (buffer[23] << 2) | ((buffer[24] & 0x0f) << 10));
      return {format: 'webp', width, height};
    }
    if (chunk === 'VP8 ' && buffer.length >= 30) {
      return {
        format: 'webp',
        width: buffer.readUInt16LE(26) & 0x3fff,
        height: buffer.readUInt16LE(28) & 0x3fff,
      };
    }
  }
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = buffer[offset + 1];
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        return {format: 'jpeg', height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7)};
      }
      if (marker === 0xd8 || marker === 0xd9) {
        offset += 2;
        continue;
      }
      const length = buffer.readUInt16BE(offset + 2);
      if (length < 2) break;
      offset += length + 2;
    }
  }
  throw new Error(`不支持或无法解析图片尺寸: ${file}`);
}

function verifyImageEvidence(root, relativePath, label, minimumWidth) {
  const file = nonEmptyFile(root, relativePath, label);
  const dimensions = imageDimensions(file);
  if (!Number.isFinite(dimensions.width) || !Number.isFinite(dimensions.height)
    || dimensions.width < minimumWidth || dimensions.height < 100) {
    throw new Error(`${label} 尺寸异常: ${dimensions.width}x${dimensions.height}，至少应为 ${minimumWidth}x100`);
  }
  return file;
}

function stateMap(config) {
  if (!config) return null;
  const pages = config.pages || config;
  const result = new Map();
  for (const [pageId, entry] of Object.entries(pages)) {
    if (pageId === 'defaults' || pageId === 'schemaVersion') continue;
    const states = Array.isArray(entry) ? entry : entry.states;
    if (!Array.isArray(states)) throw new Error(`状态配置 ${pageId} 必须是数组或包含 states[]`);
    result.set(pageId, states);
  }
  return result;
}

function verifyRecipe(recipe, label) {
  if (!recipe || !RECIPE_TYPES.has(recipe.type)) {
    throw new Error(`${label} interactionRecipe.type 必须是 initial-load、source-region 或 interaction`);
  }
  if (!Array.isArray(recipe.actions)) throw new Error(`${label} interactionRecipe.actions 必须是数组`);
  if (recipe.type === 'interaction' && recipe.actions.length === 0) {
    throw new Error(`${label} interaction 状态必须包含 actions`);
  }
  if (recipe.type !== 'interaction' && recipe.actions.length > 0) {
    throw new Error(`${label} 只有 interaction 状态允许 actions`);
  }
  recipe.actions.forEach((action, index) => {
    const actionLabel = `${label} action#${index + 1}`;
    if (action.type === 'wait') {
      if (!Number.isFinite(action.ms) || action.ms < 0) throw new Error(`${actionLabel} wait.ms 无效`);
      return;
    }
    if (action.type !== 'click') throw new Error(`${actionLabel} 不支持动作: ${action.type}`);
    if (Boolean(action.widgetId) === Boolean(action.text)) {
      throw new Error(`${actionLabel} click 必须且只能提供 widgetId 或唯一 text`);
    }
    if (Object.prototype.hasOwnProperty.call(action, 'exact') && typeof action.exact !== 'boolean') {
      throw new Error(`${actionLabel} click.exact 必须是布尔值`);
    }
    if (Object.prototype.hasOwnProperty.call(action, 'force') && typeof action.force !== 'boolean') {
      throw new Error(`${actionLabel} click.force 必须是布尔值`);
    }
    if (Object.prototype.hasOwnProperty.call(action, 'waitAfterMs')
      && (!Number.isFinite(action.waitAfterMs) || action.waitAfterMs < 0)) {
      throw new Error(`${actionLabel} click.waitAfterMs 必须是非负数`);
    }
  });
}

function configuredRecipe(state) {
  if (state.recipe) return {...state.recipe, actions: state.recipe.actions || []};
  if (Array.isArray(state.actions)) {
    return {type: state.actions.length ? 'interaction' : 'source-region', actions: state.actions};
  }
  return null;
}

function canonicalJson(value) {
  if (Array.isArray(value)) return value.map(canonicalJson);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalJson(value[key])]));
  }
  return value;
}

function sameRecipe(left, right) {
  return JSON.stringify(canonicalJson(left)) === JSON.stringify(canonicalJson(right));
}

function verifyViewport(manifest) {
  const viewport = manifest.viewport || {};
  if (!Number.isFinite(viewport.width) || viewport.width <= 0) throw new Error('viewport.width 必须是正数');
  if (viewport.heightMode !== 'content-driven') throw new Error('viewport.heightMode 必须是 content-driven');
  if (viewport.scrollContainers !== false) throw new Error('viewport.scrollContainers 必须为 false');
  if (viewport.clipsContent !== false) throw new Error('viewport.clipsContent 必须为 false');
  const safeArea = manifest.safeArea || {};
  const navigation = safeArea.navigation ?? safeArea.miniProgramNav;
  for (const [key, value] of Object.entries({top: safeArea.top, navigation, bottom: safeArea.bottom})) {
    if (!Number.isFinite(value) || value < 0) throw new Error(`safeArea.${key} 必须是非负数`);
  }
  const sectionHeight = manifest.evidencePolicy && manifest.evidencePolicy.sectionScreenshotHeight;
  if (sectionHeight !== undefined && (!Number.isFinite(sectionHeight) || sectionHeight <= 0)) {
    throw new Error('evidencePolicy.sectionScreenshotHeight 必须是正数');
  }
}

function hasVisualNode(nodes) {
  return nodes.some((node) => node.img || node.image || node.type === 'image');
}

function verifySourceEvidence(root, state, label, viewportWidth) {
  const source = state.source || {};
  const jsonFile = nonEmptyFile(root, source.elementJson, `${label} source.elementJson`);
  verifyImageEvidence(root, source.screenshot, `${label} source.screenshot`, viewportWidth);
  const evidence = readJson(jsonFile, `${label} element JSON`);
  const nodes = Array.isArray(evidence.nodes) ? evidence.nodes : [];
  const businessTextCount = Number.isFinite(evidence.businessTextCount)
    ? evidence.businessTextCount
    : nodes.filter((node) => node.text).length;
  const sourceType = source.type || evidence.sourceType || (evidence.state && evidence.state.sourceType) || 'structured';
  if (businessTextCount === 0) {
    if (sourceType !== 'composite-image') {
      throw new Error(`${label} businessTextCount=0；仅显式 composite-image 状态允许通过`);
    }
    if (!hasVisualNode(nodes)) throw new Error(`${label} composite-image 缺少图片或可视节点证据`);
  }
  return {businessTextCount, sourceType};
}

function verifyArdotEvidence(root, manifest, state, label, viewportWidth) {
  const ardot = state.ardot || {};
  const sections = Array.isArray(ardot.sectionScreenshots) ? ardot.sectionScreenshots : [];
  const sectionFrameIds = ardot.sectionFrameIds;
  if (sectionFrameIds !== undefined) {
    if (!Array.isArray(sectionFrameIds)) throw new Error(`${label} ardot.sectionFrameIds 必须是数组`);
    if (sectionFrameIds.length !== sections.length) {
      throw new Error(`${label} sectionFrameIds 与 sectionScreenshots 数量必须一致`);
    }
  }
  if (ardot.screenshot) verifyImageEvidence(root, ardot.screenshot, `${label} ardot.screenshot`, viewportWidth);
  const sectionMinimumWidth = Math.max(100, Math.floor(viewportWidth / 2));
  sections.forEach((file, index) => verifyImageEvidence(
    root, file, `${label} ardot.sectionScreenshots[${index}]`, sectionMinimumWidth,
  ));
  if (!ardot.screenshot && sections.length === 0) throw new Error(`${label} 缺少 Ardot 截图证据`);
  const sectionHeight = (manifest.evidencePolicy && manifest.evidencePolicy.sectionScreenshotHeight) || 2000;
  if (Number.isFinite(ardot.height) && ardot.height > sectionHeight && sections.length === 0) {
    throw new Error(`${label} 高度 ${ardot.height}px，超过阈值 ${sectionHeight}px，必须提供 sectionScreenshots`);
  }
}

function verifyCompletedState(root, manifest, state, label, screenIds) {
  if (!state.screenFrameId) throw new Error(`${label} 缺少 screenFrameId`);
  if (screenIds.has(state.screenFrameId)) throw new Error(`${label} screenFrameId 重复: ${state.screenFrameId}`);
  screenIds.add(state.screenFrameId);
  const verification = state.verification || {};
  for (const key of ['structure', 'semantic', 'visual', 'contentNonEmpty']) {
    if (verification[key] !== true) throw new Error(`${label} verification.${key} 必须为 true`);
  }
  const widthMatches = verification.screenWidth === manifest.viewport.width
    || (manifest.viewport.width === 375 && verification.width375 === true);
  if (!widthMatches) throw new Error(`${label} Screen 宽度必须等于 viewport.width=${manifest.viewport.width}`);
  if (Object.prototype.hasOwnProperty.call(verification, 'clipsContent')
    && verification.clipsContent !== false) {
    throw new Error(`${label} verification.clipsContent 必须为 false`);
  }
  if (Object.prototype.hasOwnProperty.call(verification, 'scrollContainer')
    && verification.scrollContainer !== false) {
    throw new Error(`${label} verification.scrollContainer 必须为 false`);
  }
  const sourceEvidence = verifySourceEvidence(root, state, label, manifest.viewport.width);
  if (sourceEvidence.businessTextCount > 0 && verification.semantic !== true) {
    throw new Error(`${label} 有业务文本但未通过语义验证`);
  }
  verifyArdotEvidence(root, manifest, state, label, manifest.viewport.width);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.manifest) throw new Error('必须提供 --manifest');
  const projectRoot = path.resolve(args.projectRoot || process.cwd());
  const manifestFile = resolveFrom(projectRoot, args.manifest);
  const manifest = readJson(manifestFile, 'Manifest');
  if (manifest.schemaVersion !== 2) throw new Error('schemaVersion 必须为 2');
  if (!Array.isArray(manifest.pages)) throw new Error('Manifest 必须包含 pages[]');
  verifyViewport(manifest);

  const configuredStates = args.stateConfig
    ? stateMap(readJson(resolveFrom(projectRoot, args.stateConfig), '状态配置'))
    : null;
  const screenIds = new Set();
  let completedPages = 0;
  let totalStates = 0;

  for (const page of manifest.pages) {
    const pageLabel = `页面 ${page.sourcePageId || page.pageName || '?'}`;
    if (!page.sourcePageId || !page.pageName || !page.path || !page.pageType
      || !Object.prototype.hasOwnProperty.call(page, 'ardotPageId')) {
      throw new Error(`${pageLabel} 缺少 sourcePageId/pageName/path/pageType/ardotPageId 字段`);
    }
    if (!page.path.endsWith(page.pageName)) throw new Error(`${pageLabel} path 必须以完整 pageName 结尾`);
    if (Object.prototype.hasOwnProperty.call(page, 'ardotPageName')
      && (typeof page.ardotPageName !== 'string' || !page.ardotPageName.trim())) {
      throw new Error(`${pageLabel} ardotPageName 必须是非空字符串`);
    }
    if (!STATUS_ENUMS.has(page.status)) throw new Error(`${pageLabel} status 无效: ${page.status}`);
    if (page.status === 'completed' && !page.ardotPageId) throw new Error(`${pageLabel} completed 时必须有 ardotPageId`);
    if (!Array.isArray(page.states) || page.states.length === 0) throw new Error(`${pageLabel} 必须包含 states[]`);
    const stateKeys = page.states.map((state) => state.key);
    if (new Set(stateKeys).size !== stateKeys.length) throw new Error(`${pageLabel} state.key 重复`);
    if (configuredStates) {
      const configured = configuredStates.get(page.sourcePageId);
      if (!configured) throw new Error(`${pageLabel} 未出现在状态配置中`);
      const expectedKeys = configured.map((state) => state.key);
      if (JSON.stringify(expectedKeys) !== JSON.stringify(stateKeys)) {
        throw new Error(`${pageLabel} 状态与配置不一致: expected=${expectedKeys.join(',')} actual=${stateKeys.join(',')}`);
      }
    }
    for (const state of page.states) {
      totalStates += 1;
      const label = `${pageLabel}/${state.key || '?'}`;
      if (!state.key || !state.label) throw new Error(`${label} 缺少 key/label`);
      verifyRecipe(state.interactionRecipe, label);
      if (configuredStates) {
        const configured = configuredStates.get(page.sourcePageId)
          .find((candidate) => candidate.key === state.key);
        const expectedRecipe = configuredRecipe(configured);
        if (expectedRecipe) {
          verifyRecipe(expectedRecipe, `${label} 状态配置`);
          if (!sameRecipe(expectedRecipe, state.interactionRecipe)) {
            throw new Error(`${label} interactionRecipe 与状态配置 recipe 不一致`);
          }
        }
      }
      if (page.status === 'completed') verifyCompletedState(projectRoot, manifest, state, label, screenIds);
    }
    if (page.status === 'completed') {
      completedPages += 1;
      if (page.states.some((state) => !state.verification || state.verification.structure !== true
        || state.verification.semantic !== true || state.verification.visual !== true
        || state.verification.contentNonEmpty !== true)) {
        throw new Error(`${pageLabel} 仍有状态未完成三层验证，不能标记 completed`);
      }
    }
  }

  if (configuredStates) {
    const manifestIds = new Set(manifest.pages.map((page) => page.sourcePageId));
    for (const pageId of configuredStates.keys()) {
      if (!manifestIds.has(pageId)) throw new Error(`状态配置页面 ${pageId} 未写入 Manifest`);
    }
  }
  if (Number.isFinite(manifest.completedPages) && manifest.completedPages !== completedPages) {
    throw new Error(`completedPages=${manifest.completedPages}，实际为 ${completedPages}`);
  }
  console.log(`Manifest v2 验证通过: ${manifest.pages.length} 页 / ${totalStates} 状态 / ${completedPages} 页 completed`);
}

try {
  main();
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
