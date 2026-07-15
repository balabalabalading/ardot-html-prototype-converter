#!/usr/bin/env node
/** Summarize state-level mobile element JSON without loading full DOM into context. */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const options = {selectors: [], band: 80};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (!argument.startsWith('--')) {
      options.selectors.push(argument);
      continue;
    }
    if (!['--project-root', '--elements-root', '--band'].includes(argument)) throw new Error(`未知参数: ${argument}`);
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`${argument} 缺少值`);
    index += 1;
    const key = argument.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    options[key] = argument === '--band' ? Number(value) : value;
  }
  return options;
}

function signature(data) {
  if (data.signature) return data.signature;
  const normalized = (data.nodes || []).map((node) => [node.text || '', node.x, node.y, node.w, node.h, node.role || '']);
  return crypto.createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

function stateFiles(elementsRoot, selector) {
  const [pageId, requestedState] = selector.split('/');
  const directory = path.join(elementsRoot, pageId);
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .filter((name) => !requestedState || name === `${requestedState}.json`)
    .sort()
    .map((name) => path.join(directory, name));
}

function summarize(file, bandSize) {
  const data = JSON.parse(fs.readFileSync(file));
  const textNodes = (data.nodes || []).filter((node) => node.text)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const state = data.state || {};
  const region = data.sourceRegion || {};
  const lines = [
    `\n===== ${data.pageName || ''} | ${data.pageId}/${state.key || path.basename(file, '.json')} ${state.label || ''} =====`,
    `类型 ${state.sourceType || 'structured'} | 区域 ${region.x || 0},${region.y || 0} ${region.width || '?'}×${region.height || '?'}`,
    `节点 ${data.nodeCount ?? (data.nodes || []).length} | 业务文本 ${data.businessTextCount ?? textNodes.length} | 签名 ${signature(data)}`,
  ];
  let lastBand = null;
  for (const node of textNodes) {
    const band = Math.floor(node.y / bandSize) * bandSize;
    if (band !== lastBand) {
      lines.push(`\n[y ${band}–${band + bandSize - 1}]`);
      lastBand = band;
    }
    lines.push(`  y${node.y} x${node.x} ${JSON.stringify(String(node.text).slice(0, 120))}`);
  }
  return lines.join('\n');
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.selectors.length) throw new Error('请提供 pageId 或 pageId/state');
  const projectRoot = path.resolve(args.projectRoot || process.cwd());
  const elementsRoot = path.resolve(projectRoot, args.elementsRoot || 'out/elements');
  let found = 0;
  for (const selector of args.selectors) {
    for (const file of stateFiles(elementsRoot, selector)) {
      console.log(summarize(file, args.band));
      found += 1;
    }
  }
  if (!found) throw new Error('未找到状态化 element JSON，请先运行 render_mobile_states.js');
}

try {
  main();
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
