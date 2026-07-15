#!/usr/bin/env node
/** Audit files intended for publication without printing matched sensitive values. */
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const LOCAL_PROJECT_DIRS = new Set([
  '.local', 'out', 'prototype', 'screenshots', 'elements', 'annotations',
]);
const ROOT_AXURE_DIRS = new Set(['data', 'files', 'images', 'resources']);
const BLOCKED_BASENAMES = new Set(['.DS_Store']);
const BLOCKED_EXTENSIONS = new Set([
  '.html', '.htm', '.rp', '.rplib', '.axure',
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tif', '.tiff',
]);

function usage() {
  return [
    '用法: node scripts/audit_public_repo.js [选项]',
    '  --repo-root <path>  Git 仓库路径，默认当前目录',
    '  --config <path>     本地审计策略，默认读取 .local/audit-policy.json（存在时）',
    '  --tracked-only      只检查 Git 已跟踪文件，供 CI 使用',
  ].join('\n');
}

function parseArgs(argv) {
  const options = {repoRoot: process.cwd(), config: null, trackedOnly: false};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--help' || argument === '-h') {
      console.log(usage());
      process.exit(0);
    }
    if (argument === '--tracked-only') {
      options.trackedOnly = true;
      continue;
    }
    if (!['--repo-root', '--config'].includes(argument)) throw new Error(`未知参数: ${argument}`);
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`${argument} 缺少值`);
    index += 1;
    options[argument === '--repo-root' ? 'repoRoot' : 'config'] = value;
  }
  options.repoRoot = path.resolve(options.repoRoot);
  return options;
}

function normalizePath(value) {
  return value.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
}

function listCandidates(repoRoot, trackedOnly) {
  const args = trackedOnly
    ? ['ls-files', '-z']
    : ['ls-files', '-z', '--cached', '--others', '--exclude-standard'];
  const output = execFileSync('git', args, {cwd: repoRoot, encoding: 'utf8'});
  return [...new Set(output.split('\0').filter(Boolean).map(normalizePath))].sort();
}

function validateStringArray(value, key) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || !item.trim())) {
    throw new Error(`${key} 必须是非空字符串数组`);
  }
  return value.map((item) => item.trim());
}

function loadPolicy(repoRoot, requestedPath) {
  const defaultPath = path.join(repoRoot, '.local', 'audit-policy.json');
  const configPath = requestedPath
    ? (path.isAbsolute(requestedPath) ? requestedPath : path.join(repoRoot, requestedPath))
    : defaultPath;
  if (!fs.existsSync(configPath)) {
    if (requestedPath) throw new Error(`审计策略不存在: ${requestedPath}`);
    return {blockedTerms: [], blockedRegexes: [], blockedPaths: []};
  }
  const data = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('审计策略必须是 JSON 对象');
  const blockedTerms = validateStringArray(data.blockedTerms, 'blockedTerms');
  const blockedPaths = validateStringArray(data.blockedPaths, 'blockedPaths').map(normalizePath);
  const blockedRegexes = validateStringArray(data.blockedRegexes, 'blockedRegexes').map((pattern, index) => {
    try {
      return {id: `local-regex-${index + 1}`, regex: new RegExp(pattern, 'iu')};
    } catch (error) {
      throw new Error(`blockedRegexes[${index}] 无效: ${error.message}`);
    }
  });
  return {blockedTerms, blockedRegexes, blockedPaths};
}

function pathFindings(relativePath, policy) {
  const normalized = normalizePath(relativePath);
  const parts = normalized.split('/');
  const findings = [];
  if (BLOCKED_BASENAMES.has(parts[parts.length - 1])) findings.push('path:system-metadata');
  if (parts.some((part) => LOCAL_PROJECT_DIRS.has(part))) findings.push('path:local-project-artifact');
  if (ROOT_AXURE_DIRS.has(parts[0])) findings.push('path:axure-export-directory');
  if (BLOCKED_EXTENSIONS.has(path.extname(normalized).toLowerCase())) findings.push('path:prototype-or-screenshot-file');
  policy.blockedPaths.forEach((blocked, index) => {
    if (normalized === blocked || normalized.startsWith(`${blocked}/`)) findings.push(`path:local-policy-${index + 1}`);
  });
  return findings;
}

function builtInContentRules() {
  return [
    {id: 'absolute-posix-user-path', regex: /\/(?:Users|home)\/[^/\s"'<>]+(?:\/[^\s"'<>]+)+/u},
    {id: 'absolute-windows-user-path', regex: /[A-Za-z]:\\Users\\[^\\\s"'<>]+(?:\\[^\s"'<>]+)+/u},
    {id: 'local-file-uri', regex: /file:\/\/[^\s"'<>]+/iu},
    {id: 'private-key', regex: new RegExp(['BEGIN', 'PRIVATE KEY'].join('[ -]+'), 'iu')},
    {id: 'aws-access-key', regex: /AKIA[0-9A-Z]{16}/u},
    {id: 'github-token', regex: /gh[pousr]_[A-Za-z0-9]{20,}/u},
    {id: 'api-secret-token', regex: /sk-[A-Za-z0-9_-]{20,}/u},
    {
      id: 'credential-assignment',
      regex: /(?:api[_-]?key|client[_-]?secret|access[_-]?token|password)\s*[:=]\s*["'][^"'<>\r\n]{8,}["']/iu,
    },
  ];
}

function contentFindings(buffer, policy) {
  if (buffer.includes(0)) return [];
  const text = buffer.toString('utf8');
  const rules = builtInContentRules();
  const terms = policy.blockedTerms.map((term, index) => ({
    id: `local-term-${index + 1}`,
    value: term.toLocaleLowerCase(),
  }));
  const findings = [];
  text.split(/\r?\n/).forEach((line, index) => {
    rules.forEach((rule) => {
      if (rule.regex.test(line)) findings.push({rule: `content:${rule.id}`, line: index + 1});
    });
    const folded = line.toLocaleLowerCase();
    terms.forEach((term) => {
      if (folded.includes(term.value)) findings.push({rule: `content:${term.id}`, line: index + 1});
    });
    policy.blockedRegexes.forEach((rule) => {
      if (rule.regex.test(line)) findings.push({rule: `content:${rule.id}`, line: index + 1});
    });
  });
  return findings;
}

function audit(options) {
  const policy = loadPolicy(options.repoRoot, options.config);
  const files = listCandidates(options.repoRoot, options.trackedOnly);
  const findings = [];
  for (const relativePath of files) {
    const absolutePath = path.join(options.repoRoot, relativePath);
    if (!fs.existsSync(absolutePath) || !fs.statSync(absolutePath).isFile()) continue;
    pathFindings(relativePath, policy).forEach((rule) => findings.push({rule, file: relativePath}));
    const buffer = fs.readFileSync(absolutePath);
    contentFindings(buffer, policy).forEach((finding) => findings.push({...finding, file: relativePath}));
  }
  const unique = [...new Map(findings.map((finding) => [
    `${finding.rule}|${finding.file}|${finding.line || ''}`,
    finding,
  ])).values()].sort((a, b) => a.file.localeCompare(b.file) || (a.line || 0) - (b.line || 0));
  return {files, findings: unique};
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const result = audit(options);
  if (result.findings.length) {
    console.error(`公开仓库审计失败: ${result.findings.length} 项`);
    result.findings.forEach((finding) => {
      const location = finding.line ? `${finding.file}:${finding.line}` : finding.file;
      console.error(`[${finding.rule}] ${location}`);
    });
    process.exit(1);
  }
  console.log(`公开仓库审计通过: 已检查 ${result.files.length} 个文件`);
}

try {
  main();
} catch (error) {
  console.error(`公开仓库审计无法执行: ${error.message}`);
  process.exit(2);
}
