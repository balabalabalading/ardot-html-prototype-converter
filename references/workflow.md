# 转换与验收流程

## 定位与取证

续做先核对每个系统独立的 manifest、已有交接和实际证据。新系统、缺少映射或简称无法定位时先按 [系统发现](system-discovery.md) 从 `data/document.js` 恢复源 page ID、名称、URL 和完整菜单 path。按实际视口、导航和主体判断平台，记录目标文件、平台与本批页面。上下文只加载本批摘要和单页证据。

按结构签名选择样板：根结构、区块组合和交互模型一致的页面共用样板；仅文案、样例值或选中态不同不自动产生新样板。

### 状态覆盖

每个页面至少覆盖默认态，并补充：

- 结构、字段或业务信息发生变化的状态；
- 弹窗、错误、空态、不可逆提交等高风险状态；
- 源稿中独立平铺、且不能由默认态推断的状态。

只改变颜色、选中图标或等价短文案的状态，可由代表状态加组件级验证覆盖。不要默认枚举 Tab × 单位 × 步骤 × 弹窗的全部组合；项目明确要求全状态交付时除外。每个纳入状态仍保存自己的源证据。

### 渲染源原型

PC 保存页面级 element JSON 和截图，至少包含非零业务节点、文本、页面尺寸及文本坐标。表格列宽优先读取节点宽度，缺失时再根据相邻坐标推导。

存在弹窗时，分别保存默认态和每个纳入弹窗态。弹窗证据必须覆盖标题、字段、提示、按钮、样例值和层级；默认页面背景由默认态证据负责。

移动端按 [移动端规范](mobile-spec.md) 采集配方与区域。

两条路线都要在任何导入或建节点之前，通过 HTTP 用 Playwright 或等价浏览器渲染并保存每个纳入状态的 element JSON 与截图。排除隐藏祖先和产品批注。渲染失败、状态无法复现或业务证据为空时先修复取证。

## 选择交付路线

- 一次性评审、复杂报表或图表，且无需严格绑定本地库时，优先试导入一个代表状态作为高保真基线。本地 `ardot` 用 `html_to_ardot`，本地不可用且允许上传源内容时才评估云端 `ardot-remote` 的 `import_to_ardot`。
  - 两种工具的 `htmlUrl` 均须为公网可访问的 HTML 地址，或经授权登记资产后返回的下载 URL。本机 HTTP 服务渲染的 Axure URL 不可直传。没有可用地址，或源资源、交互态无法可靠复现时，转回 Playwright 取证与本地组件重建。
  - 返回 `pending` 时，沿用原工具和原参数，加上返回的 `taskId` 查询进度。连接超时后先查已有任务和目标页面，结果未明时禁止盲目重发，以免重复导入。完成后回读实际落点，逐状态核对字体、资源、图层与数据。
- 需要严格本地组件实例、变量绑定或长期维护设计系统时，直接按 Playwright 证据重建。导入丢失动态状态、控件被扁平化、表格不符合目标契约时，保留基线作对照，重建受影响区块或整页。导入成功只说明获得基线，不能跳过下述验收。

## 脚本式 MCP

本地 `ardot` 使用当前打开的文件，先确认文件身份。云端 `ardot-remote` 的 `batch_read` 和 `batch_edit` 每次必填顶层 `fileUrl`，与 `operations` 并列。后者是脚本字符串，用 `const` 或 `let` 声明局部变量，用 `output(value, label)` 显式返回所需数据。跨调用只传回读确认的真实 ID。

首次读写分别查官方 Resource `text://ardot/tool-usage/batch-read` 和 `text://ardot/tool-usage/batch-edit`。组件属性、实例覆盖与变量细节按需查 `text://ardot/edit-rules/component-instance` 和 `text://ardot/tool-usage/apply-variables`，以当前服务列出的 `text://ardot/*` 为准。

若工具声明要求 `stepPurpose`，在顶层补充本次操作目的。本地 `batch_read` 的核心入参示例：

```json
{"operations":"const state = FetchEditorState(); output(state, 'state'); output(FetchFileInfo(), 'file')"}
```

确认目标后在 `batch_read` 的 `operations` 中按需执行以下读取。组件库与变量最多各完整读取一次，之后仅保留本批角色、变量与本文件 ID 的最小映射。检查同类已验页面，缺少变量时按 [设计令牌](design-tokens.md) 补差异。

```js
const library = FetchComponentLib()
output(library, "components")
output(FetchVariables(), "tokens")
```

新建页时的 `batch_edit` 脚本片段，替换占位名称并在同批继续填充。已有页直接用目标 pageId 作 parent，不依赖选区。

```js
const page = CreateNewPage({ name: "<目标页名>", select: true })
const frame = Insert(page, { type: "FRAME", name: "PageFrame", layout: "horizontal" })
output({ page, frame })
```

每批执行后先检查正常响应中的 `summary.ok` 和 `errors`。若 `summary.ok` 为假或 `errors` 非空，即使只部分失败也不得标记完成，立即回读补修。

`batch_edit` 无自动回滚。部分失败、异常或超时后停止重放，先在 `batch_read` 用 `FetchEditorState()`、`GetChildren` 或 `Read` 确认已落地的父子节点及覆盖，再只补缺项并复验。若未返回 ID，按目标父级、名称和结构定位，避免重复创建。

## 组织可编辑页面

- 创建 page 前读取项目命名约定，不自行补充编号继承、去重、缩写或后缀传播逻辑。
- 项目未约定时使用完整菜单 path；一个 Ardot 文件对应一个系统时省略系统层级。
- manifest 分别记录源 page 名/path 与生成后的 Ardot page 名，不用同一字段混写两种名称。
- `AnnotationLayer` 只按主组件为当前文件本地同名组件的根节点实例识别；排除该实例及后代后再执行结构和业务语义校验。
- 原样保留已有批注实例，不生成、修改、移动或删除，也不根据批注文字推断业务状态。裸 Text、Rectangle 或普通 Frame 不属于批注例外。
- `Content` 保持普通可编辑 frame。page、PageFrame、Screen 或 Content 下不散挂大量业务 rectangle/text，使用命名区块和 auto layout。

### 组件与样式

按 [PC 规范](pc-spec.md) 或 [移动端规范](mobile-spec.md) 组织状态。源稿决定字体、间距、标点和尺寸，证据缺失时参考同文件已验页面。只保留源稿确实不可拆的复合图片并在 manifest 标记。

- Button、Input、Select、Upload、Tabs、Pagination 等交互角色存在适配组件时，使用本地实例，不用 Rectangle/Text 手绘等价控件。
- 缺少组件时只创建当前批次需要的可复用角色。远程组件可以作为内部基础，重建时业务页面引用当前文件的本地适配实例。
- 接口不支持组件属性或组件集变体时，使用清晰命名的独立类型组件，并在创建实例时完成后代覆盖；复制后不继续引用旧子节点 ID。

### 多字段内容

- 固定单行且字段高度一致时，可以使用独立标签列、值列和补充列。
- 存在长文本、独立操作或不同字段高度时，使用逐字段 Row 或专用子组件。
- 只有连续正文使用单一 Text；不得把多个需要独立编辑或对齐的字段合并为一个 Text。

### 多页执行

跨页引用稳定时可小批构建，禁止批量预建空页。出现 `Node not found` 或项目要求时降级为严格单页事务，选中一页后完成构建、回读、布局、截图和 manifest 更新再切页。这里的事务只约束执行顺序。

## 逐状态验收与交接

先用 `batch_read` 窄读目标实例和画面容器，替换示例中的 ID：

```js
const instance = Read(["<instanceId>"], { resolveInstances: true, readDepth: 1 })
output(instance, "instance")
output(CaptureLayout("<frameId>", { problemsOnly: false }), "geometry")
```

- 结构检查平台根、非空内容、命名区块、auto layout、真实控件与可编辑性。按目标契约核对 `mainComponent`、变量绑定和可见覆盖。新组件按族检查，实例按需窄读。
- 语义逐项对照字段、列数、分组、顺序、样例值、操作和层级。结构相似不能代替本页核对。
- 视觉保留每个状态的源图和结果图。单独用 `capture_screenshot` 截 PageFrame、Screen、Dialog、ModalLayer 或业务 Section，禁止对 pageId 截图。本地 `ardot` 用 `screenShotDir` 指定 `--project-root` 内的截图目录。云端 `ardot-remote` 必须传 `fileUrl`，先将返回的图片 URL 下载到 `--project-root` 内，再按 nodeId 将对应的本地相对路径登记到 manifest，供 `scripts/build_visual_review_sheet.js` 使用。确认非空、完整、布局一致、文字图标可读、无重叠裁切。`CaptureLayout` 只证明几何。批量查看对照图，异常再展开原图。仅项目明确要求时追求像素级一致。

逐页更新 manifest，记录路线、状态、节点 ID、证据和检查结果。全部纳入状态三层通过才标记 `completed`。修正后仍需重建记 `needs_rebuild`，权限、接口或证据阻塞记 `blocked`，参见 [故障处理](failure-modes.md)。移动端先跑通用验证器，再跑项目检查，不降低完成门槛。

单页单次交付只需上述记录。多页或跨会话项目按需在批末更新人工交接文档和看板，仅记范围、异常和下一步。保留旧页作恢复点，替代页通过验收后才可按授权清理本轮新建的废弃页。
