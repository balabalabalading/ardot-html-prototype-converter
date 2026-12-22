# 移动端页面规范

将移动端运行态重建为便于评审和继续编辑的 Ardot 页面。「完整展开」是评审画布规则，不等同于最终 App 的运行时滚动实现。

## 视口与状态

- 视口宽度和安全区以源原型或项目约定为准并写入 manifest；微信小程序规格缺失时，才回退到宽度 `375`、顶部/导航/底部 `44/44/34`。
- 一个 Axure 页面对应一个 Ardot page，一个纳入交付的业务状态对应一个 `Screen/<状态>`。
- Screen 固定项目视口宽度，高度由完整业务内容撑开；Screen 与 Content 不裁切、不创建纵向滚动容器。
- 同一 page 的 Screen 横向排列，间距由项目 manifest 配置；不从文件名、documentWidth 或批注占宽补造状态。

多个源页面只是共享同一导航或 Tab 时仍保持兄弟页面，不合并成一个 page。

## Screen 结构

```text
Screen/<状态>                 固定宽度，内容撑高
  SystemStatusBar?            按源稿或项目配置
  MiniProgramNavBar/AppBar?
  Content                     普通纵向 auto layout frame
    SectionGroup/...
  ActionBar/BottomTabBar?     位于正文之后
  BottomSafeArea?
```

- Screen、Content 和主要 Section 使用 auto layout；区块顺序、列数、字段分组和信息层级按源证据重建。
- 操作栏、TabBar 和安全区位于完整正文之后，不悬浮、不覆盖正文。
- 弹窗状态保留完整页面上下文、遮罩和弹窗；不要只放悬空卡片。
- 组件不适配时调整或新增当前批次需要的组件；不能通过改列数、换顺序、删字段或压缩正文迁就组件。

导航和 TabBar 图标使用真实 SVG。文本保持可编辑，按源稿处理换行、省略和长内容。

## 主体页面合同

### 列表与集合

- 重复项使用命名 Row、Card 或当前文件本地列表组件；标题、摘要、状态、数值和操作保持独立可编辑节点。
- 保留源稿的列表密度、分隔方式、卡片层级和空态。复杂 PC 表格不得直接压缩成移动端窄表，除非源稿本身如此呈现。

### 表单与操作

- 每个字段保留独立 label、控件、帮助/错误文本和单位；列数、字段顺序、必填、只读、禁用及已填状态按源证据重建。
- 多行文本、上传、选择器、说明和复合字段由内容撑高。主要操作、次要操作和危险操作保持源稿顺序与状态。

### 详情与结果

- 信息按源稿的 Section 或 Card 分组，label、value、状态、时间、金额和说明分别保留；长值按源稿换行或撑高。
- 时间轴、步骤、统计或结果反馈只在源稿存在时创建，不根据页面名称补造信息层级。

### 弹窗与反馈

- 弹窗、确认、错误和空态保留完整 Screen 上下文、遮罩与可见操作；尺寸、间距和按钮顺序按源证据还原，缺失时参考当前文件同类组件。
- 仅状态颜色或短文案变化可使用代表 Screen 加组件级验证；结构、字段或操作变化必须有独立 Screen。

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
- 当 `ardot.height` 超过 manifest 的 `evidencePolicy.sectionScreenshotHeight`（默认 2000px）时，即使整图成功输出，也必须按业务 Section 分段取证并提交非空的 `ardot.sectionScreenshots` 才能通过校验。未超过阈值但整图无法输出、出现黑图或截断时，也要分段取证。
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

```jsonl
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
