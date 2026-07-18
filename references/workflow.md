# HTML 转 Ardot 转换流程

处理 Axure 或类似工具导出的 HTML 原型时，按本流程执行。先判断平台，再进入 PC 或移动端分支。

## 目录

1. [确认输入与平台](#1-确认输入与平台)
2. [解析页面树](#2-解析页面树)
3. [选择小批量与样板](#3-选择小批量与样板)
4. [渲染源原型](#4-渲染源原型)
5. [检查 Ardot 文件](#5-检查-ardot-文件)
6. [构建样板页](#6-构建样板页)
7. [批量构建与模板复用](#7-批量构建与模板复用)
8. [验证](#8-验证)
9. [Manifest 与交接](#9-manifest-与交接)

## 1. 确认输入与平台

开始建页前确认：

- HTML 原型目录可通过 HTTP 服务访问。
- 已实际检查本地 HTTP 地址可返回页面，并能成功启动 Playwright/Chromium；不要等到状态抓取时才发现端口绑定或浏览器权限问题。
- 页面树来源存在，例如 `data/document.js`。
- 目标 Ardot 文件、系统专用 manifest 路径和当前文件权限明确。
- 已根据渲染宽度、导航和页面主体判断 PC 或移动端。
- PC 文件中存在本地组件库和对应 sidepanel 示例；移动端文件中存在或计划建立本地 Mobile 组件。

不要用文件名猜平台。平台决定根结构、组件映射、视口和验收规则，必须写入 manifest。

### 通用仓库与本地项目隔离

本 Skill 仓库只保存通用规则、参数化脚本和占位模板。真实 Axure 项目默认放在仓库外，并通过 `--project-root <local-project-root>` 传入；也可临时放入被 Git 整体忽略的 `.local/projects/<project-key>/`。

```text
<local-project-root>/
  Axure HTML 导出物
  scripts/mobile_states.json
  out/pages_manifest.json
  out/elements/<pageId>/<state>.json
  out/screenshots/<pageId>/<state>.png
  out/ardot_manifest_<system>.json
```

- 项目名、客户名、业务字段、真实 page/file/component/frame ID、源截图和 Ardot 证据不得复制进公开 Skill 仓库。
- 项目专属脱敏词表放在 `.local/audit-policy.json`，从 `assets/audit-policy.template.json` 建立；该文件不得提交。
- README、SKILL 和 references 可以保留上述占位目录结构、接口和通用布局规则。

## 2. 解析页面树

生成 `out/pages_manifest.json` 或等价 compact manifest，至少记录：

- `pageId`、`pageName`、URL/HTML 路径
- 完整菜单 path、上级 path、页面编号
- 平台、可能的页面类型
- 页面是否包含多个状态、复合图片或动态面板

使用完整 path 判断层级。先只输出本批页面的 compact manifest，不把压缩 `document.js`、全量 HTML 或宽泛搜索结果灌入上下文。

同时读取并记录项目级页面命名约定。存在项目约定时严格执行，不自行补充编号继承、去重、缩写或后缀传播逻辑；没有约定时使用完整菜单 path，一个 Ardot 文件对应一个系统时省略系统层级。

## 3. 选择小批量与样板

- 一次只处理一个模块或一类页面。
- 每种新页面类型先完成一个样板。
- 样板通过结构、语义和视觉验证前，不批量生成同类页面。
- 移动端优先按门户、分组入口、记录列表、查询详情、分步表单、审批详情分类；遇到看板、扫描、上传等新类型时先新增样板。

## 4. 渲染源原型

通过 HTTP 服务和 Playwright 或等价浏览器流程渲染。原始 HTML 通常不包含运行后的动态内容。

### PC 页面证据

至少输出页面级 element JSON 和截图，包含非零节点、业务文本、页面宽高及文本 `x/y/w/h`。表格列宽优先使用节点 `w`，缺失时再根据相邻 x 或页面右边界推导。

页面存在弹窗时，默认态和每个真实可达弹窗态分别保存截图或等价状态证据。弹窗态只需证明弹窗标题、字段、提示、按钮、样例值和层级，不要求重复提取默认态的完整背景业务文本。

### 移动端状态证据

先编写状态配方，再逐状态输出：

```text
out/elements/<pageId>/<state>.json
out/screenshots/<pageId>/<state>.png
out/annotations/<pageId>.json
```

- `initial-load`：页面初始状态。
- `source-region`：原型用横向或纵向并排状态稿表达，无需交互。
- `interaction`：重新加载页面后按 actions 执行真实交互。
- 点击优先使用 Axure widget ID；仅当文字严格唯一时允许按文字点击。
- 只提取祖先可见的叶子节点，按文本、坐标和尺寸去重；隐藏动态面板状态不得混入。
- 产品批注与业务节点分别归档。
- 不按固定 y 阈值划分导航、正文或底栏。

优先使用 `scripts/render_mobile_states.js` 和 `scripts/summarize_mobile_states.js`，并显式传入项目 `--project-root`；接口与模板见 `page-specs/mobile.md` 和 `assets/`。

如果渲染失败、状态无法复现或业务证据为空，先修复抓取流程，不创建 Ardot 节点。

在 macOS 沙箱或受限运行环境中，本地端口绑定和 Chromium 启动可能分别因权限失败。先保留原始错误，再按当前运行环境申请必要授权；不要绕过浏览器证据直接开始建页。

## 5. 检查 Ardot 文件

编辑前读取 editor state、组件库、变量和现有页面。组件 ID 仅在当前文件内有效。

- PC 最小映射通常包括 sidepanel、Button、Input、Select、DatePicker、Pagination、table column。
- 移动端最小映射通常包括状态栏、导航栏、字段行、信息行、按钮、操作栏、TabBar、安全区，以及页面类型专用组件。
- 映射键使用业务角色，组件名称只作为当前文件内的实现信息；缺少适配组件时先建立一个可复用组件族样板。
- 只全量读取组件库一次并整理最小映射；后续不要为单个控件反复展开完整组件库。

## 6. 构建样板页

共同步骤：

1. 按项目级命名约定命名 Ardot page；项目未约定时使用完整菜单 path，一个文件对应一个系统时省略系统层级。
2. 显式使用目标 pageId 作为 `batch_edit` parent，不依赖当前选中 page。
3. 按平台规范创建根结构和普通 `Content` frame。
4. 按页面类型创建命名区块和本地组件实例。
5. 从当前页面或状态证据填入字段、按钮、样例数据和区块顺序。
6. 完成结构、语义和视觉验证。

排除 page 根节点中主组件为当前文件本地 `AnnotationLayer` 的实例后，PC 普通页创建唯一 `PageFrame -> sidepanel instance + Content`；存在真实弹窗状态时，按 `pc-dialog.md` 横向平铺完整 `PageFrame/<状态>`。移动端横向平铺 `Screen/<状态>`。已有批注实例原样保留，不生成、修改、移动、删除或读取其文字推断业务状态。

`batch_edit` 的 `document` binding 会跟随当前选中 page。始终显式指定 pageId；如果建错位置，用 `M(nodeId, targetPageId)` 移动完整子树。

### 多页面单页事务

批量转换时不要先用 `select: false` 创建一组空 page，再在切换上下文后统一补建。部分 Ardot MCP 会在跨页切换后无法继续解析较早页面的 Screen 或 PageFrame 节点。

每个页面按一个可回滚事务完成：

1. 创建 page 时使用 `select: true`。
2. 立即创建并填充该页的 PageFrame 或 Screen。
3. 在切换 page 前窄范围回读关键节点；只对目标组件实例使用 `resolveInstances=true` 验证 `mainComponent` 和可见覆盖，不深读整个 PageFrame 或 Screen。
4. 对该页执行 `capture_layout`，再对 PageFrame、Screen 或业务 Section 截图；不要用 page ID 代替画面节点截图。
5. 校验截图尺寸与实际可见内容，立即更新 manifest。
6. 完成后再创建下一页。

重建既有页面时先保留旧页。只有替代页通过结构、语义和视觉验证后，才删除本轮明确创建的废弃页；不要按名称批量删除不确定来源的页面。

## 7. 批量构建与模板复用

- 同类页面可以复用已通过样板的结构，但每页或每状态的 label、字段、数据和按钮仍来自自己的源证据。
- 多页批次复用的是样板结构，不复用“先建空页、批末统一取证”的生命周期；每页仍按单页事务完成。
- 只有状态清单、业务文本、关键节点和区块顺序一致时才允许复用完整页面模板。
- 复制可复用组件时，在创建实例或 Copy 操作内完成后代覆盖；不要用原组件或原页面的旧子节点 ID 修改副本。
- 源主体确实是不可拆分复合图片时，不编造结构；在 manifest 标记 `composite-image`，保存截图并重建可靠的可见业务结构。

## 8. 验证

### 共同验收

- 结构：先排除根节点 `AnnotationLayer` 本地组件实例及其后代，再检查根节点、Content、区块、组件实例和 auto layout 正确。
- 语义：源状态的字段、按钮、样例数据、列数、字段分组、顺序和信息层级均有对应内容。
- 视觉：检查 Ardot 截图中的布局、溢出、字体、图标和可读性。
- `capture_layout` 只是结构证据；空页面也可能无布局问题，不能单独标记完成。

### 低 Token 视觉检查

每个状态仍保存原始源截图和 Ardot 截图，不削弱 manifest 证据。完成结构回读、语义核对和 `capture_layout` 后，使用 `scripts/build_visual_review_sheet.js` 将源图与结果图按最多 4 项一张生成缩略对照图。

- 每张对照图只查看一次；同一图片已由工具返回时不再用第二个图片工具重复打开。
- 只有裁切、重叠、黑图、文字溢出、组件默认值、布局告警或明显源/结果差异需要展开对应原图。
- 新组件每个组件族只做一次组件页视觉验证；页面中的重复实例由窄范围回读和页面对照图验证。
- 长页继续保留原始 Section 截图；缩略对照图只减少查看次数，不改变页面结构或完成条件。
- 全部对照项已检查且异常项复核通过后，才能把对应状态的视觉验证标记为通过。

### PC 追加项

- 排除根节点 `AnnotationLayer` 实例后，普通 page 根节点只有一个 PageFrame；有弹窗状态时只包含合法的 `PageFrame/<状态>`。每个 PageFrame 的 Sidebar 为实例，Content 为普通 frame。
- 宽表默认态保持完整列；弹窗态使用宽度 `1208` 的空 Content，并为 ModalLayer 启用「忽略自动布局」使其叠加在 Content 上，不继承宽表 PageFrame 宽度。
- 只有具备源弹窗证据、有效 ModalLayer 和可见 Dialog 的弹窗态允许 Content 为空；普通状态仍执行完整业务内容检查。
- 表格使用 `Table -> table column`，宽表不压缩或横向裁切。
- TitleBar 使用自身底部描边。

### 移动端追加项

- 排除根节点 `AnnotationLayer` 实例后，page 根节点只包含真实状态的 Screen。
- 每个 Screen 宽度等于 manifest 视口宽度，高度由内容撑开。
- Screen 与 Content 均 `clipsContent=false`，不创建纵向滚动容器。
- 操作栏、TabBar 和底部安全区位于完整正文之后。
- 每个状态都有源证据和 Ardot 整页截图或 Section 截图。
- Ardot 截图的目标是 PageFrame、Screen 或业务 Section；截图文件必须具有合理画布尺寸且不是空白、透明或明显截断的画面。
- 超过截图工具限制的长页保持一个连续 Screen，只按 Section 分段取证。

## 9. Manifest 与交接

PC 单 PageFrame 页面可继续使用既有页面级 manifest；存在弹窗状态时，在页面记录中增加 `pc-dialog.md` 定义的可选 `states[]`。移动端使用状态级 manifest v2，状态只允许：

`not_started`、`rendered`、`sample_ready`、`completed`、`needs_rebuild`、`blocked`。

只有全部状态通过结构、语义和视觉验证后，页面才能标记 `completed`。每完成一个页面或状态立即更新 manifest，并记录 Ardot file ID、page ID、根 frame/Screen ID、组件映射、源证据、Ardot 截图、限制和下一步。

优先运行 `scripts/validate_mobile_manifest.js` 做确定性检查；不要等整批完成后再补交接数据。

项目需要额外验收时，应先运行通用验证器，再追加项目专属检查；不要复制出一个缺少 `contentNonEmpty`、截图尺寸或状态级证据约束的弱化验证器。

如果修改的是准备公开发布的 Skill 仓库，再运行 `scripts/audit_public_repo.js`。本地默认检查已跟踪文件和未忽略的未跟踪文件；CI 使用 `--tracked-only`，任何项目专属内容都必须在提交前移回本地项目目录。
