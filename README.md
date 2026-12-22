# Ardot HTML Prototype Converter

中文 | [English](#english)

将 Axure 或 HTML 原型转换为可编辑的 Ardot 页面，支持 PC 表格与弹窗、移动端多状态长页。

一次性评审、复杂图表且无需严格绑定本地库时，优先评估本地 `html_to_ardot` 或云端 `import_to_ardot`。需要可维护的组件实例与变量时，用 Playwright 取证并按本地库重建。两条路径都保留源状态，并检查结构、语义和视觉。

从 [SKILL.md](SKILL.md) 开始。[转换流程](references/workflow.md) 说明脚本式 `batch_read`、`batch_edit` 和故障恢复。平台细则见 [PC](references/pc-spec.md) 和 [移动端](references/mobile-spec.md)。

## 使用方式

将本仓库放入 Codex skills 目录，然后调用：

```text
使用 $ardot-html-prototype-converter 将 PC 或移动端 Axure/HTML 原型转换为可编辑、可验证的 Ardot 原型。
```

移动端可用 `scripts/probe_mobile_regions.js` 区分业务区域与批注占宽，再从 `assets/` 模板建立状态配置与 manifest。

### 视觉对照图

每个状态仍保留原始源截图和 Ardot 截图。需要批量检查时，在项目目录运行：

```text
node <skill>/scripts/build_visual_review_sheet.js \
  --project-root . \
  --manifest out/ardot_manifest_<system>.json \
  --output-root out/visual-review
```

脚本兼容 Mobile manifest v2、PC 状态记录和普通 PC 页面级截图，也可用 `--pairs-file` 传入中立的 `sourceImages` / `targetImages` 列表。默认使用当前运行环境中的 Playwright 生成 HTML 与 PNG；未安装 Playwright 时会明确失败，可显式使用 `--html-only`。所有输入图片和输出目录都必须位于 `--project-root` 内。

```json
{"schemaVersion": 1, "items": [{"id": "page/state", "label": "Default", "sourceImages": ["source.png"], "targetImages": ["result.png"]}]}
```

## 本地项目隔离

公开 Skill 仓库只保存通用规则、脚本和占位模板。真实 Axure HTML、业务字段、项目 ID、截图和转换证据默认保存在仓库外：

```text
<local-project-root>/
  Axure HTML 导出物
  scripts/mobile_states.json
  out/pages_manifest.json
  out/elements/<pageId>/<state>.json
  out/screenshots/<pageId>/<state>.png
  out/visual-review/
  out/ardot_manifest_<system>.json
```

所有转换脚本通过 `--project-root <local-project-root>` 访问该目录。临时项目也可以放入本仓库的 `.local/projects/<project-key>/`，但 `.local/` 已被 Git 整体忽略。

将 `assets/audit-policy.template.json` 复制为 `.local/audit-policy.json`，在 `blockedTerms`、`blockedRegexes` 和 `blockedPaths` 中登记只属于本地项目的敏感内容。发布前运行：

```text
node scripts/audit_public_repo.js --repo-root .
```

审计器不会在输出中显示匹配到的敏感文本。GitHub Actions 会对公开分支和 Pull Request 执行不含本地词表的通用审计。

## 许可

本项目使用 [MIT License](LICENSE)。

---

## English

Convert Axure or HTML exports to editable PC and mobile Ardot designs. For review builds and complex charts, evaluate local `html_to_ardot` or cloud `import_to_ardot`. For strict design-system bindings, reconstruct from Playwright evidence using local instances. Both routes require per-state evidence and structural, semantic and visual checks.

Start with [SKILL.md](SKILL.md) and the [workflow](references/workflow.md). See the [PC](references/pc-spec.md) and [mobile](references/mobile-spec.md) specifications for platform details. Keep project data outside this public repository or in the ignored `.local/` directory. See the commands above for visual comparison and repository auditing.

Released under the [MIT License](LICENSE).
