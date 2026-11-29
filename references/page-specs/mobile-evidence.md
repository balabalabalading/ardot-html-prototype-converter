# 移动端取证与验收

仅在提取源状态、维护状态配方或 manifest、处理长页截图和执行验收时读取。页面设计与结构规则见 `mobile.md`。

## 状态证据

每个纳入状态保存：

```text
out/elements/<pageId>/<state>.json
out/screenshots/<pageId>/<state>.png
out/annotations/<pageId>.json
```

- 只保留自身及祖先可见、尺寸非零的业务叶子 widget，检查 display、visibility、opacity、hidden 与 aria-hidden。
- 按文本、坐标和尺寸去重；图片和输入角色可增加稳定 key。
- 产品批注单独归档，不计入业务节点或业务文本；不用固定 y 阈值划分导航、正文和底栏。
- 每个交互状态重新加载页面后执行配方；widget ID 优先，文字定位必须严格唯一。

`businessTextCount=0` 默认视为取证失败。只有源状态确实为不可拆分图片时，才标记 `sourceType: composite-image`，并同时保留非空截图和可见图片节点；能结构化的导航、标题和操作仍应重建。

## 长页截图

- Ardot 中始终保留一个连续 Screen，不因截图限制拆成多个页面。
- 截图工具无法输出完整长页、出现黑图或截断时，按业务 Section 分段取证；阈值读取 manifest 的 `evidencePolicy.sectionScreenshotHeight`，未配置时验证器兼容回退到 `2000`。
- manifest 保存 `sectionScreenshots`；需要后续重新定位节点时同时保存对应 `sectionFrameIds`。批量截图必须使用工具返回的 nodeId → path 映射。
- 截图目标使用 Screen 或业务 Section，不使用 page ID 作为降级证据。

## 状态配方

从 `assets/mobile-states.template.json` 建立配置。每个新状态必须有 `region` 和 `recipe`：

```json
{
  "key": "default",
  "label": "默认",
  "sourceType": "structured",
  "region": {"x": 0, "y": 0, "width": 375, "height": 900},
  "recipe": {"type": "initial-load", "actions": []},
  "beforeCaptureWaitMs": 0
}
```

`recipe.type` 支持 `initial-load`、`source-region` 和 `interaction`。前两者 actions 为空；交互态在页面重载后执行动作：

```json
{"type":"click","widgetId":"u123","waitAfterMs":250}
{"type":"click","text":"申请详情","exact":true,"force":true,"waitAfterMs":250}
{"type":"wait","ms":300}
```

`ms`、`waitAfterMs` 和 `beforeCaptureWaitMs` 必须是非负数；`exact`、`force` 必须是布尔值。遗留的无 recipe 配置继续兼容，新配置必须显式声明。

## Manifest v2

从 `assets/mobile-manifest-v2.template.json` 建立：

- `pageName/path` 保存源 page 名和完整源 path；`ardotPageName/ardotPageId` 保存目标页面。
- `states[]` 保存 key、label、Screen ID、配方、源证据、Ardot 截图和验证结果。
- `ardot.screenshot` 为整页证据；长页使用 `sectionScreenshots`，`sectionFrameIds` 按需保存。
- `verification` 保存 structure、semantic、visual、contentNonEmpty 和实际 screenWidth。无滚动与不裁切是 manifest 级视口契约；旧 manifest 中的状态级同名字段继续兼容。
- `completedPages` 是可选派生字段；状态枚举由验证器定义，不写入 manifest。

页面状态为 `not_started`、`rendered`、`sample_ready`、`completed`、`needs_rebuild` 或 `blocked`。只有所有纳入状态通过结构、语义、视觉和非空检查，页面才能标记 `completed`。

## 脚本验收

```bash
node <skill>/scripts/probe_mobile_regions.js --project-root . --base-url <url> --page-manifest <file> --page-id <id>
node <skill>/scripts/render_mobile_states.js --project-root . --base-url <url> --page-manifest <file> --state-config <file> --output-root out
node <skill>/scripts/summarize_mobile_states.js --project-root . --elements-root out/elements <page-id>
node <skill>/scripts/validate_mobile_manifest.js --project-root . --manifest <file> --state-config <file>
node <skill>/scripts/build_visual_review_sheet.js --project-root . --manifest <file> --output-root out/visual-review
```

验证器负责可确定的 manifest、配方、尺寸、截图和完成状态约束；字段语义、组件可编辑性与视觉忠实度仍通过窄范围回读和截图对照确认，不把主观设计判断硬编码进脚本。
