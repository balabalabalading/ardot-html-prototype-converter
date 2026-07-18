# 执行检查清单

转换、修复、审查或交接 Ardot 原型页面时使用本清单。先执行通用项，再执行对应平台项；不要把 PC 规则套到移动端。

## 编辑 Ardot 前：通用

- [ ] 已读取 `workflow.md` 和 `page-specs/common.md`。
- [ ] 已判断平台为 PC 或移动端，并读取对应页面规范。
- [ ] 已解析页面树并确认完整 page path / 层级与项目命名约定；没有项目约定时使用完整 path，单系统文件省略系统层级。
- [ ] 已通过摘要方式解析页面树，未将整段 `document.js` 或全量 HTML 输出进上下文。
- [ ] 已用 Playwright 或等价浏览器流程渲染 HTML。
- [ ] 已确认本地 HTTP 地址和 Playwright/Chromium 在当前权限环境中可实际运行；失败时已保留错误并处理授权，而不是跳过渲染。
- [ ] 已确认目标 Ardot file ID、文件名、组件库和变量。
- [ ] 已记录当前 Ardot 文件的最小组件映射。
- [ ] 组件映射以业务角色为键；交互控件未用 Rectangle/Text 模拟，缺少适配组件时已先建立组件族样板。
- [ ] 已确认系统专用 manifest 路径。
- [ ] 项目专属 HTML、业务数据、真实 ID、截图和证据位于外部 `--project-root` 或被忽略的 `.local/`，不在公开 Skill 文件中。

## 编辑 Ardot 前：PC

- [ ] 已确认页面主体类型并读取 PC 列表、表单、详情或报表规范。
- [ ] 页面存在真实弹窗状态时已追加读取 `page-specs/pc-dialog.md`，并为默认态和每个弹窗态保存独立源证据。
- [ ] 已确认 element JSON 和页面截图存在且有内容。
- [ ] 已确认所需 sidepanel 与本地组件存在；不存在时先建立样板或组件。

## 编辑 Ardot 前：移动端

- [ ] 已读取完整 `page-specs/mobile.md`。
- [ ] 已建立状态配置；Tab、分步表单、弹窗、单位切换和动态面板均按真实可达状态登记。
- [ ] 每个状态都有独立 element JSON 和源截图，产品批注单独归档。
- [ ] 状态配方优先使用 widget ID；按文字点击时已证明文字唯一。
- [ ] 每个交互状态都从重新加载页面开始，未继承上一个状态。
- [ ] 已确认默认视口；375 和 44/44/34 仅作为微信小程序默认值，源规格明确时已覆盖。
- [ ] 已确认所需 Mobile v2 本地组件存在；不存在时先完成一个样板。

## 建页过程中：通用

- [ ] 多页面批次按单页事务执行：`select: true` 创建、构建、回读、布局检查、截图、更新 manifest 后才切换下一页。
- [ ] 未先用 `select: false` 批量创建空 page，也未把跨页验证集中拖到批次末尾。
- [ ] 页面区块使用 auto layout，不按 DOM 绝对坐标散堆业务节点。
- [ ] 已有根节点 `AnnotationLayer` 本地组件实例保持原样；未生成、修改、移动、删除或读取其文字推断业务状态。
- [ ] 常用控件使用当前文件的本地适配组件实例。
- [ ] 多字段卡片按内容选择并列键值列、逐字段 Row 或专用组件；未用单一 Text 合并需要独立编辑或对齐的字段。
- [ ] 组件属性或后代覆盖修改后已窄范围回读目标实例的 `mainComponent` 和实际值；未深读整个画面，也未把 `potentialIssues` 告警直接当作失败。
- [ ] 没有复制页面后继续依赖旧实例的子节点 ID。
- [ ] 图标使用真实 SVG，不使用空 frame 占位。

## 建页过程中：PC

- [ ] 排除主组件为当前文件本地 `AnnotationLayer` 的根节点实例后，普通 page 根节点只有一个 `PageFrame`；弹窗 page 根节点只包含合法的 `PageFrame/<状态>`。
- [ ] 每个 `PageFrame` 都有自己的 sidepanel 实例和普通 `Content` frame；Dialog、Scrim 或 ModalLayer 未悬挂在 page 根节点。
- [ ] `Content` 垂直 padding 为 `0`，水平 padding 为 `24`，可行时将水平 padding 绑定 `spacing-xl`。
- [ ] 宽表默认态保持适应内容；弹窗态未复制默认态 Content，使用外部宽度 `1208` 的空 Content，PageFrame 宽度为 sidepanel 实际宽度加 `1208`。
- [ ] 弹窗态的 ModalLayer 位于对应 PageFrame 内并已启用「忽略自动布局」，能够叠加在 Content 上且不参与主体 auto layout；遮罩范围和 Dialog 层级与源状态一致。
- [ ] 只有具有源弹窗证据、有效 ModalLayer 和可见 Dialog 的 `kind=dialog` 状态使用空 Content；普通状态未使用该例外。
- [ ] 页面自有容器 padding 为 `0`、圆角为 `0`，除非页面类型规范另有说明。
- [ ] TitleBar 使用自身底部描边，没有 `BottomBorder` 子节点。
- [ ] label 不包含 `:` 或 `：`。
- [ ] 表格使用直接的 table column 组件实例，`Table.clipsContent=true`。
- [ ] 宽表所有列完整展示，未水平裁剪列。

## 建页过程中：移动端

- [ ] 一个 Axure 页面只对应一个 Ardot page。
- [ ] 排除主组件为当前文件本地 `AnnotationLayer` 的根节点实例后，page 根节点只包含本页真实状态的 `Screen/<状态>`，状态横向排列且间距一致。
- [ ] 每个 Screen 宽度等于项目视口，默认 375；高度由内容撑开，不固定为设备高度。
- [ ] Screen 顺序为 `StatusBar -> NavBar -> Content -> 可选 ActionBar/TabBar -> SafeArea`。
- [ ] `Screen` 与 `Content` 均 `clipsContent=false`，不存在滚动容器和隐藏业务区块。
- [ ] 操作栏与 TabBar 位于完整正文之后，不悬浮、不覆盖正文。
- [ ] 弹窗状态保留完整页面上下文，不是脱离背景的弹窗卡片。
- [ ] 所有可见字段、表格、时间轴、说明和样例数据均已展开，列数、字段分组、顺序和信息层级与源稿一致；未为截图或迁就组件而省略、压缩或改排正文。
- [ ] 长页在 Ardot 中仍为一个连续 Screen；超过截图限制时只拆分 Section 证据。

## 验证：通用

- [ ] 使用窄范围读取；只需要少量属性时没有读取整页。
- [ ] 根结构、业务文本和语义校验已排除 `AnnotationLayer` 实例及其后代；裸 Text、Rectangle 或普通 Frame 未被误当成批注例外。
- [ ] 已生成或引用 Ardot 截图用于视觉检查。
- [ ] 截图目标是 PageFrame、Screen 或业务 Section，不是 page ID；截图尺寸合理，且不是空白、透明或明显截断的画面。
- [ ] 批量状态优先生成并检查缩略对照图；同一图片未重复送入模型，只有异常项展开原图。
- [ ] 已对照源证据检查字段、按钮、样例数据、列数、字段分组、顺序、信息层级和文本溢出。
- [ ] `capture_layout` 仅作为结构辅助，未单独作为完成依据。
- [ ] 结构、语义、视觉验证均通过后才标记 `completed`。

## 验证：PC

- [ ] 已验证 page root、PageFrame、Sidebar、Content、页面类型区块及适用的 Table/Pagination。
- [ ] 弹窗 page 已逐状态验证并截图；默认态检查完整业务内容，弹窗态只对照弹窗标题、字段、提示、按钮、样例值和层级。
- [ ] 弹窗 page 的 manifest 页面记录包含可选 `states[]`，每个状态都有 `kind`、`pageFrameId`、源截图、Ardot 截图和结构/语义/视觉结果。
- [ ] Sidebar 是组件实例，Content 是普通 frame。
- [ ] 列表/报表表格子节点是 table column 实例，且可见区域没有默认占位文本。
- [ ] PC 列表页 PaginationComponent 宽度为 `1160`。

## 验证：移动端

- [ ] 源状态有业务文本时，Ardot `Content` 非空，且 `contentNonEmpty=true`。
- [ ] 每个 Screen 宽度、内容撑高、`clipsContent=false`、无滚动容器均已验证。
- [ ] 导航、安全区、正文和底栏顺序正确，底栏位于正文之后。
- [ ] 动态状态没有混入隐藏祖先节点或其他状态内容。
- [ ] `businessTextCount=0` 仅出现在显式 `composite-image` 状态，且有截图和可视节点证据。
- [ ] 超过 2000px 的状态已生成业务 Section 截图证据，Ardot Screen 未拆开。
- [ ] 模板复用已由各状态结构和业务文本证据支持。
- [ ] Manifest v2 验证器运行通过。
- [ ] 项目专属验证没有替代或弱化通用 `validate_mobile_manifest.js`，而是在通用验证通过后追加检查。

## 交接

- [ ] 每完成一个 PC 页面或移动端状态都立即更新系统 manifest。
- [ ] PC 普通页记录 PageFrame、Content 和 sidepanel；PC 弹窗页追加记录各 PageFrame 状态及状态级证据；移动端记录 Screen ID、状态配方及状态级证据路径。
- [ ] 记录页面类型、素材、结构/语义/视觉验证和已知限制。
- [ ] manifest 状态、页面文档、系统总览和实际 Ardot 节点一致。
- [ ] 公开发布 Skill 仓库前，`scripts/audit_public_repo.js` 已运行通过。
- [ ] 明确写出下一位 agent 的具体下一步。
- [ ] 重建产生重复页面时，仅在替代页完成三重验证后删除本轮明确创建的废弃页。
