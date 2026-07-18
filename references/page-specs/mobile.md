# 移动端页面规范

本规范用于把 Axure/HTML 移动端原型重建为便于评审和继续编辑的 Ardot 页面。这里的“无滚动、完整展开”是 Ardot 评审画布规则，不等同于最终 App 的运行时滚动实现。

## 目录

- [视口与安全区](#视口与安全区)
- [页面与状态模型](#页面与状态模型)
- [Screen 结构](#screen-结构)
- [状态证据](#状态证据)
- [页面类型样板](#页面类型样板)
- [Mobile v2 组件](#mobile-v2-组件)
- [模板复用](#模板复用)
- [长页与截图](#长页与截图)
- [状态配方接口](#状态配方接口)
- [Manifest v2 接口](#manifest-v2-接口)
- [验收](#验收)

## 视口与安全区

- 视口宽度必须写入系统 manifest，并以源原型或项目约定为准。
- 微信小程序无明确规格时默认宽度为 `375`。
- 微信小程序 iPhone X 默认安全区：顶部状态栏 `44`、业务导航 `44`、底部 `34`；其他设备或平台必须显式覆盖。
- Ardot Screen 高度不固定为 667、812 或其他设备高度，始终由完整业务内容撑开。
- Screen 和 Content 均 `clipsContent=false`，不创建纵向滚动容器。
- 轮播、分页或运行时滚动应表达为独立业务状态，不通过裁切评审画布模拟。

## 页面与状态模型

- 一个 Axure 页面对应一个 Ardot page。
- 一个真实业务状态对应一个 `Screen/<状态>`。
- 同一 page 的 Screen 从左到右平铺，默认间距 `80`。
- 只创建浏览器证据能够证明的状态，不根据文件名补造状态。
- 多个源页面分别显示同一导航或 Tab 的不同选中项时，默认视为兄弟页面，不合并成一个 Axure 页的多个 Screen；可以抽取共享导航的独立选中态组件。
- `documentWidth` 或最右侧 widget 超过视口宽度时，先排除产品批注和说明稿。只有业务节点或真实交互证据跨出视口，才能据此新增 `source-region` 状态。
- 弹窗状态也创建完整 Screen，包含其背景页面、遮罩和弹窗内容；不要只保留悬空弹窗卡片。
- Ardot page 名优先服从项目级命名约定；没有约定时保留源页面完整菜单 path，并在单系统文件中省略系统层级。

移动端使用独立的 Screen 状态模型：从 page 根节点排除主组件为当前文件本地 `AnnotationLayer` 的批注实例后，可以包含多个 Screen，但不能散挂大量 rectangle/text。PC 的单 PageFrame 与弹窗多 PageFrame 规则均以 PC 规范为准，不套用到移动端；批注与 Screen 不建立结构关系。

## Screen 结构

```text
Screen/<状态>                 固定宽度，内容撑高
  SystemStatusBar             可选，使用配置高度
  MiniProgramNavBar/AppBar    使用配置高度
  Content                     普通纵向 auto layout frame
    SectionGroup/...          完整业务区块
  可选 ActionBar/BottomTabBar 位于全部正文之后
  BottomSafeArea              使用配置高度
```

- Screen、Content 和 SectionGroup 使用 auto layout。
- `Content` 不转组件，页面控件尽量使用本地实例。
- 操作栏和 TabBar 不悬浮、不固定、不覆盖正文。
- 区块顺序以源状态为准，不为压缩高度重新排序。
- 列数、字段分组、字段顺序和信息层级遵循源原型；除安全区和画布适配外不额外重设计。
- 本地组件不适配源稿时调整或新增组件，不能通过改变列数、分组或顺序完成转换；确实无法实现时标记 `needs_rebuild` 或 `blocked` 并说明原因，不得标记 `completed`。

## 状态证据

每个状态分别保存：

```text
out/elements/<pageId>/<state>.json
out/screenshots/<pageId>/<state>.png
out/annotations/<pageId>.json
```

提取规则：

- 只保留当前状态中祖先可见、尺寸非零的叶子 widget。
- 检查 `display`、`visibility`、`opacity`、`hidden`、`aria-hidden` 和实际叠放可见性。
- 按“文本 + x + y + width + height”去重；图片和输入角色可加入 key 避免误合并。
- 产品批注单独归档，不混入业务节点或业务文本计数。
- 不使用固定 y 值判断导航、正文、操作区或底栏。
- 每个交互状态先重新加载页面，再执行配方，避免动态面板串台。
- widget ID 优先于文字；按文字点击时必须严格唯一，否则立即失败。

如果 `businessTextCount=0`：

- 普通状态视为抓取失败。
- 只有源状态确实是一张不可拆分复合图片时，才允许标记 `sourceType: composite-image`。
- composite-image 仍必须有非空源截图、可见图片节点和人工/模型语义核对，不得直接标记完成。

## 页面类型样板

| 类型 | 典型结构 |
|---|---|
| 门户 | 导航 + 入口卡片列表 |
| 分组入口 | 导航 + Section + 入口卡片 + 可选 TabBar |
| 记录列表 | 导航 + 搜索/筛选 + RecordCard 列表 + 可选 TabBar |
| 查询详情 | 导航 + 查询条件 + 客户/对象信息 + 数据 Section |
| 分步表单 | 导航 + 提报信息 + SegmentTabs + 字段组 + 操作栏 |
| 审批详情 | 导航 + 基础信息 + 价格/政策 + 业务选项 + 时间轴 + 意见 + 操作栏 |

遇到数据看板、扫描、上传、地图等新类型时，先完成一个新样板并通过验收，再批量处理同类页面。

## Mobile v2 组件

每个移动端 Ardot 文件建立本地 Mobile v2，不直接破坏已使用的旧组件版本。基础集合至少覆盖：

- SystemStatusBar、MiniProgramNavBar/AppBar、BottomSafeArea
- BottomTabBar、SegmentTabs、SearchBar、EntryCard、SectionTitle
- 字段行：文本、选择、日期、只读、带操作、带单位
- InfoRow、StatusTag、RecordCard、Textarea
- PrimaryButton、SecondaryButton、ActionBar
- 按需增加 PriceTable、ApprovalTimeline、Upload、Scanner 等业务组件

导航和 TabBar 使用真实 SVG 图标。远程组件只作为内部基础来源，页面统一引用当前文件的本地适配组件。

如果 Ardot 接口不能创建 `COMPONENT_SET` 或 `componentPropertyDefinitions`：

- 为每种字段或状态建立独立命名组件，例如 `FieldRow/Text`、`FieldRow/Select`。
- 创建实例时通过 descendants 覆盖 label、value、placeholder、action 和状态。
- 在 manifest 记录接口限制和实际配置策略。
- 不得复制实例后继续使用原组件或原页面的子节点 ID。

`descendants` 返回 `potentialIssues` 或“后代未找到”时，先用 `batch_read(resolveInstances=true)` 检查实例中的实际可见文字，再结合截图决定是否失败；告警本身不是覆盖失败的充分证据。文本覆盖能够生效也不代表嵌套 SVG 可以替换，图标状态应优先使用独立组件或在组件化前放入正确 SVG。

移动端多字段卡片继续遵循 `common.md` 的通用选择规则：紧凑、固定单行的键值信息可以使用并列 Text 列；可能换行、带独立操作或字段高度不一致时使用逐字段 Row 或专用组件。不要把某一种项目组件名或双列布局当作所有详情卡的固定模板。

## 模板复用

- 同类页面先比较状态 key、业务文本、关键节点、字段顺序、按钮和区块顺序。
- 状态签名一致只代表可以复用结构，不代表视觉验证可以省略。
- 修改、再次提交、再来一单等相似页面仍需逐状态源证据和 Ardot 截图。
- 任一状态存在字段、样例数据、按钮或业务选项差异时，必须单独配置或新建样板。

## 长页与截图

- Ardot 内始终保留一个连续 Screen，不因截图限制拆成多个页面。
- 全页不超过截图工具限制时，记录整页截图。
- 超过限制、出现黑图或导出失败时，用 `SectionGroup/<业务区块>` 分段截图。
- Section 截图必须覆盖从正文开始到操作区结束的全部内容。
- manifest 记录 `sectionFrameIds`、`sectionScreenshots` 和无法整页截图的原因。
- 对 manifest 关键证据优先逐节点截图；如果批量截图，必须使用工具返回的 nodeId → path 映射，不能按请求顺序猜文件名。
- 不用 Ardot page ID 作为 Screen 截图失败后的降级目标；page 截图可能是空白小图。Screen ID 不可解析时，先恢复当前页面上下文并重新读取节点。
- 原始整页或 Section 截图全部保存后，可以用 `scripts/build_visual_review_sheet.js` 生成缩略对照图；默认只查看对照图，异常项再打开原图。

## 状态配方接口

优先从 `assets/mobile-states.template.json` 复制配置。通用结构：

```json
{
  "schemaVersion": 1,
  "defaults": {"viewportWidth": 375, "viewportHeight": 812, "sliceHeight": 700},
  "pages": {
    "page-id": {
      "states": [
        {
          "key": "default",
          "label": "默认",
          "kind": "screen",
          "sourceType": "structured",
          "region": {"x": 0, "y": 0, "width": 375, "height": 900},
          "recipe": {"type": "initial-load", "actions": []}
        }
      ]
    }
  }
}
```

`recipe.type` 只允许：

- `initial-load`：初始状态，actions 为空。
- `source-region`：并排状态稿，actions 为空，region 必填。
- `interaction`：重载页面后执行 actions。

actions 只允许：

```json
{"type": "click", "widgetId": "u123"}
{"type": "click", "text": "申请详情", "exact": true}
{"type": "wait", "ms": 300}
```

## Manifest v2 接口

优先从 `assets/mobile-manifest-v2.template.json` 复制。页面记录：

- `sourcePageId`、完整 `pageName/path`、`pageType`、`ardotPageId`、`status`
- `states[]`：`key`、`label`、`screenFrameId`、`interactionRecipe`
- `source.elementJson`、`source.screenshot`、可选 `source.type`
- `ardot.screenshot` 或 `ardot.sectionScreenshots`
- `verification.structure/semantic/visual/contentNonEmpty`
- `verification.screenWidth/clipsContent/scrollContainer`

状态枚举：

`not_started`、`rendered`、`sample_ready`、`completed`、`needs_rebuild`、`blocked`。

只有所有状态均通过结构、语义和视觉验证，且 `contentNonEmpty=true`，页面才能标记 `completed`。

## 通用脚本

```bash
node <skill>/scripts/probe_mobile_regions.js \
  --project-root . \
  --base-url http://127.0.0.1:8765/ \
  --page-manifest out/pages_manifest.json \
  --page-id source-page-id

node <skill>/scripts/render_mobile_states.js \
  --project-root . \
  --base-url http://127.0.0.1:8765/ \
  --page-manifest out/pages_manifest.json \
  --state-config scripts/mobile_states.json \
  --output-root out

node <skill>/scripts/summarize_mobile_states.js \
  --project-root . --elements-root out/elements page-id

node <skill>/scripts/validate_mobile_manifest.js \
  --project-root . \
  --manifest out/ardot_manifest_mobile.json \
  --state-config scripts/mobile_states.json

node <skill>/scripts/build_visual_review_sheet.js \
  --project-root . \
  --manifest out/ardot_manifest_mobile.json \
  --output-root out/visual-review
```

## 验收

- 每个状态都有源 element JSON、源截图和独立交互配方。
- 源状态有业务文本但 Ardot Content 为空时必须失败。
- Screen 宽度等于 manifest 视口宽度，高度由内容撑开。
- Screen 和 Content 不裁切、无纵向滚动容器。
- 底栏位于完整正文之后。
- 动态状态不混入隐藏节点。
- 可见字段、按钮、样例数据、列数、字段分组、顺序和信息层级与源状态一致。
- 图标为真实 SVG，本地组件实例可编辑。
- 组件覆盖告警已通过实例实际值验证，不以 `potentialIssues` 单独判定失败。
- 长页整页或 Section 截图覆盖完整。
- 批量使用视觉对照图时，每个纳入的状态均已检查；发现异常时已展开原图复核。
- `capture_layout`、语义对照和视觉检查全部通过。
