# 移动端页面规范

将移动端运行态重建为便于评审和继续编辑的 Ardot 页面。“完整展开”是评审画布规则，不等同于最终 App 的运行时滚动实现。

## 视口与状态

- 视口宽度和安全区以源原型或项目约定为准并写入 manifest；微信小程序规格缺失时，才回退到宽度 `375`、顶部/导航/底部 `44/44/34`。
- 一个 Axure 页面对应一个 Ardot page，一个纳入交付的业务状态对应一个 `Screen/<状态>`。
- Screen 固定项目视口宽度，高度由完整业务内容撑开；Screen 与 Content 不裁切、不创建纵向滚动容器。
- 同一 page 的 Screen 横向排列，间距由项目 manifest 配置；不从文件名、documentWidth 或批注占宽补造状态。

### 状态覆盖规则

必须覆盖默认态，以及结构、字段、信息层级或高风险交互发生变化的状态。弹窗、错误、空态、提交确认和源稿独立平铺状态通常需要独立 Screen。

只改变颜色、选中图标、单位文案或等价短文本的状态，可以由代表 Screen 加组件级验证覆盖。不要默认生成 Tab × 单位 × 步骤 × 弹窗的全部组合；项目明确要求全状态交付时除外。多个源页面只是共享同一导航或 Tab 时仍保持兄弟页面，不合并成一个 page。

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

## 状态证据

每个纳入状态保存：

```text
out/elements/<pageId>/<state>.json
out/screenshots/<pageId>/<state>.png
out/annotations/<pageId>.json
```

提取时：

- 只保留自身及祖先可见、尺寸非零的业务叶子 widget，检查 display、visibility、opacity、hidden 与 aria-hidden。
- 按文本、坐标和尺寸去重；图片和输入角色可增加稳定 key。
- 产品批注单独归档，不计入业务节点或业务文本；不用固定 y 阈值划分导航、正文和底栏。
- 每个交互状态重新加载页面后执行配方；widget ID 优先，文字定位必须严格唯一。

`businessTextCount=0` 默认视为取证失败。只有源状态确实为不可拆分图片时，才标记 `sourceType: composite-image`，并同时保留非空截图和可见图片节点；能结构化的导航、标题和操作仍应重建。

## 本地组件

- 只为本批实际出现的状态栏、导航、字段、按钮、操作栏、TabBar、卡片、表格或时间轴等角色建立最小映射。
- 不要求每个文件预建固定版本或完整 Mobile 组件全集；组件命名和版本服从当前文件约定。
- 导航和 TabBar 图标使用真实 SVG。远程组件可作为内部基础，业务页面引用当前文件本地适配实例。
- 接口不支持 `COMPONENT_SET` 或组件属性时，可以使用独立类型组件，并在创建实例时完成后代覆盖。
- `potentialIssues` 或“后代未找到”只是告警：窄读实例实际可见值并结合截图判断；文本覆盖成功不代表嵌套 SVG 已替换。

## 模板与长页

- 状态签名、业务文本、字段顺序、按钮和区块顺序一致时可复用结构；各页仍保留自己的证据和目标截图。
- Ardot 中始终保留一个连续 Screen，不因截图限制拆成多个页面。
- 截图工具无法输出完整长页、出现黑图或截断时，按业务 Section 分段取证；阈值读取 manifest 的 `evidencePolicy.sectionScreenshotHeight`，未配置时验证器兼容回退到 `2000`。
- manifest 保存 `sectionScreenshots`；需要后续重新定位节点时同时保存对应 `sectionFrameIds`。批量截图必须使用工具返回的 nodeId → path 映射。
- 截图目标使用 Screen 或业务 Section，不使用 page ID 作为降级证据。

## 状态配方接口

从 `assets/mobile-states.template.json` 建立配置。每个状态必须有 `region` 和 `recipe`：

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

`recipe.type`：

- `initial-load`：初始状态，actions 为空。
- `source-region`：源稿并排区域，actions 为空。
- `interaction`：重载后执行一个或多个 actions。

支持的 action：

```json
{"type":"click","widgetId":"u123","waitAfterMs":250}
{"type":"click","text":"申请详情","exact":true,"force":true,"waitAfterMs":250}
{"type":"wait","ms":300}
```

`ms`、`waitAfterMs` 和 `beforeCaptureWaitMs` 必须是非负数；`exact`、`force` 必须是布尔值。遗留的无 recipe 配置仍由脚本兼容，但新配置必须显式声明。

## Manifest v2

从 `assets/mobile-manifest-v2.template.json` 建立。字段约定：

- `pageName/path` 保存源 page 名和完整源 path；`ardotPageName/ardotPageId` 保存目标页面。
- `states[]` 保存 key、label、Screen ID、配方、源证据、Ardot 截图和验证结果。
- `ardot.screenshot` 为整页证据；长页使用 `sectionScreenshots`，`sectionFrameIds` 按需保存。
- `verification` 保存 structure、semantic、visual、contentNonEmpty 和实际 screenWidth。无滚动与不裁切是 manifest 级视口契约；旧 manifest 中的状态级同名字段继续兼容。
- `completedPages` 是可选派生字段；`statusEnums` 不写入 manifest，枚举由验证器定义。

页面状态：

- `not_started`：未开始。
- `rendered`：源状态证据已生成。
- `sample_ready`：样板结构已构建，尚未完成三层验证。
- `completed`：所有状态完成结构、语义、视觉和非空检查。
- `needs_rebuild`：证据存在，但当前结构或组件无法可靠还原。
- `blocked`：缺少权限、接口能力或关键源证据。

只有所有纳入状态通过验证且 `contentNonEmpty=true`，页面才能标记 `completed`。

## 通用脚本

```bash
node <skill>/scripts/probe_mobile_regions.js --project-root . --base-url <url> --page-manifest <file> --page-id <id>
node <skill>/scripts/render_mobile_states.js --project-root . --base-url <url> --page-manifest <file> --state-config <file> --output-root out
node <skill>/scripts/summarize_mobile_states.js --project-root . --elements-root out/elements <page-id>
node <skill>/scripts/validate_mobile_manifest.js --project-root . --manifest <file> --state-config <file>
node <skill>/scripts/build_visual_review_sheet.js --project-root . --manifest <file> --output-root out/visual-review
```

## 完成门槛

- 源状态证据非空，动态状态未混入隐藏节点。
- Screen 宽度、内容撑高、正文与底栏顺序符合项目视口契约。
- 可见字段、按钮、样例值、列数、分组、顺序和信息层级与源状态一致。
- 本地组件实例可编辑，图标为真实 SVG，组件告警已通过实际值验证。
- 整页或 Section 截图覆盖完整；`capture_layout`、语义对照和视觉检查均通过。
