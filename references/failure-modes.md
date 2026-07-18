# 常见失败模式与修复方式

审查或修复已有 Ardot 原型页面时读取本文档。

## 目录

- 通用：跳过浏览器渲染、绝对坐标散堆、组件与命名、Manifest 和上下文控制。
- PC：TitleBar、table column、宽表、弹窗状态、分页和 sidepanel。
- 移动端：空页误通过、固定设备高度、状态串台、长页截图和模板误复用。

## 跳过 HTML 渲染

表现：

- 字段或表格列缺失。
- 只根据页面名猜页面类型。
- 样例数据是编造的，和源页面不一致。

修复：

- 通过 HTTP 服务加载原型。
- 使用 Playwright 或等价浏览器流程渲染。
- 重新生成 element JSON 和截图。
- 根据渲染证据重建不确定区域。

## 按 DOM 绝对坐标散堆节点

表现：

- page 根节点下有大量 rectangle/text 节点。
- 没有 `PageFrame`、没有 `Content`、没有清晰区块。
- 页面无法按结构编辑。

修复：

- 将该页面视为废弃页。
- PC 按 `PageFrame -> Sidebar instance + Content frame` 重建。
- 移动端按 `Screen/<状态> -> StatusBar + NavBar + Content + 可选底栏 + SafeArea` 重建。
- 使用页面类型区块和本地组件。

## 未使用本地组件

表现：

- 按钮、输入框、选择器、分页或表格列是手绘的。
- 本地组件库存在，但页面中没有复用。
- 用 Rectangle/Text 模拟 Upload、Filter、Tag、Tabs 等交互角色。
- 用一个多行 Text 合并多个需要独立编辑或纵向对齐的字段。
- 实例仍显示组件默认值，但只看节点名称便标记完成。

修复：

- 按业务角色读取本地组件库并建立当前文件的最小组件映射。
- 用当前文件的组件实例替换控件；缺少适配组件时先新增组件族样板。
- 多字段卡片按内容选择并列键值列、逐字段 Row 或专用组件，不把一种布局强制套到所有卡片。
- 窄范围回读目标实例的 `mainComponent` 和实际可见值，再结合页面视觉证据判定完成。

## 将根节点批注误判为业务结构

表现：

- PC 页面因 `PageFrame` 同级存在批注而被误判为多个业务根节点。
- 移动端批注文字被计入业务文本、字段或状态。
- 为通过检查而删除、移动或改写已有批注。
- 将任意同名 Text、Rectangle 或普通 Frame 当作合法批注。

修复：

- 只把主组件解析为当前文件本地 `AnnotationLayer` 的根节点实例视为批注。
- 根结构、业务文本和语义校验先排除该实例及其全部后代，再执行原有 PC 或移动端规则。
- 原样保留已有实例，不生成、修改、移动、删除，也不读取批注文字推断业务内容。
- 裸 Text、Rectangle 或普通 Frame 继续按非法散节点处理。

## 页面命名错误

表现：

- 页面名缺少上级菜单。
- 三级页面只使用叶子页面名。
- Ardot 文件已经按系统拆分，但页面名仍重复添加系统前缀。
- 忽略项目级命名约定，或自行推断编号继承、去重、缩写和后缀传播。

修复：

- 先按项目级命名约定修正；没有约定时使用解析后的完整菜单 path，一个文件对应一个系统时省略系统层级。

## TitleBar 使用子节点模拟边框

表现：

- `TitleBar` 里有 `BottomBorder`、rectangle、line 或只用于模拟底部分隔线的 frame。

修复：

- 删除子边框节点。
- 直接在 `TitleBar` 自身设置 `border-default` 底部描边。

## 生成表格按行组织

表现：

- `Table -> TableRow -> Cell`。
- 文本节点按 x/y 坐标散放。
- 列宽难以统一调整，组件无法复用。

修复：

- 改为 `Table -> table column 组件实例`。
- 将字段名和行数据写入各列组件实例。
- 设置 `Table.clipsContent=true`。

## 宽表被压缩

表现：

- 很多列被挤进 1160px。
- 文本不可读或重叠。

修复：

- 将 `Table`、`Content`、`PageFrame` 的宽度都设为「适应内容」(`RESIZE_TO_FIT_WITH_IMPLICIT_SIZE`)，让宽表所有列完整展示，不裁剪、不手算列宽。
- `Table` 的 `clipsContent=true` 仅用于裁剪 table column 组件默认行高（垂直方向），不要用于裁剪列（水平方向）。
- PC 列表页的 `PaginationComponent` 仍保持宽度 `1160`；其他区块（TitleBar/FilterBar/ActionBar）也固定标准宽，左对齐，右侧留白可接受。
- 列宽优先使用 element JSON 的 `w`，缺失时再根据相邻列 x 坐标或页面右边界推导，不编造。

## PC 弹窗状态复制宽表 PageFrame

表现：

- 为展示弹窗直接复制宽表默认态，导致弹窗 PageFrame 继承远大于标准视口的宽度。
- 弹窗状态重复保留完整 Table、筛选器和正文，画布难以评审且证据重复。
- Dialog、Scrim 或 ModalLayer 单独悬挂在 page 根节点，与对应页面状态脱离。
- 为简化结构，把普通页面也改成空 Content 后标记完成。

修复：

- 保留宽表 `PageFrame/默认` 作为完整页面证据。
- 独立创建 `PageFrame/<弹窗状态>`，使用外部宽度 `1208`、水平 padding `24`、垂直 padding `0` 的空 Content，不复制默认态业务节点。
- 将 ModalLayer 作为对应 PageFrame 的直接子节点，并启用 Ardot 的「忽略自动布局」属性，使它叠加在 Content 上且不参与 Sidebar 与 Content 的主体 auto layout。
- 逐状态保存源截图和 Ardot PageFrame 截图，只对照弹窗标题、字段、提示、按钮、样例值和层级。
- 只有 `kind=dialog` 且同时存在源弹窗证据、有效 ModalLayer 和可见 Dialog 时允许 Content 为空；其他空 Content 一律失败。

## Manifest 混用

表现：

- 一个系统的进度覆盖到另一个系统的 manifest。
- 一个 Ardot 文件中的组件 ID 被直接复用到另一个文件。

修复：

- 按系统拆分 manifest，例如 `out/ardot_manifest_<system>.json`。
- 从当前 Ardot 文件重新读取组件 ID 和变量 ID。

## 读取或编辑过量

表现：

- 大范围 `batch_read` 导致上下文爆炸。
- 宽泛 `rg` 或全量读取把压缩 `document.js`、大段 DOM/HTML 输出进上下文。
- 每个表格列都完整回读。
- 反复全量读取组件库，只为确认少量组件 ID。
- `componentProperties` 更新产生大量 potential issue 输出。
- 源图、结果图和同一张工具返回图片被逐张、重复送入模型。

修复：

- 先生成 compact manifest 和 render summary，只输出目标页面摘要。
- 只读取当前判断需要的节点和属性。
- 优先浅层读取。
- 组件库全量读取后立即整理最小组件映射，后续引用映射。
- 先探查一个 table column 的文本路径，再复用已确认模式。
- 优先复制正确组件变体，再更新实例内部可见文本。
- 保留逐状态原始截图，但用缩略对照图批量检查；同一图片只查看一次，异常时再展开原图。

## Ardot 组件展开过量

表现：

- `fetch_component_lib` 的完整组件集反复进入上下文。
- `batch_read(resolveInstances=true)` 展开完整 table column 子树，产生大量重复行结构。
- 为每一列重复探查表头、单元格路径。

修复：

- 组件库只全量读取一次，并记录最小组件映射。
- table column 只深读一个代表实例，记录 header 和 cell 文本路径。
- 后续批量生成只使用已确认路径和表格列数据 JSON。

## 表格默认占位行泄漏

表现：

- Ardot 截图中出现「项目名称」等 table column 组件默认占位文本。
- 只覆写了前几行数据，但 Table 可见区域露出了未覆写的默认行。

修复：

- 补齐所有可见行的真实样例数据。
- 确认 `Table.clipsContent=true`，避免默认行溢出可见。
- 按列表页规范调整 Table 可见高度；紧凑后台列表页仍优先遵守 `276` 的默认高度规则。
- 重新截图或在 manifest 中明确记录截图不是最终状态。

误判警示：

- `capture_layout` 报告「列 N 超出 Table bounds」是宽表/高表的预期 warning，因为 table column 实例（如 row=20 变体）本身高度（966）远大于 Table 容器（276）。这不等于占位行泄漏。
- 只要 `Table.clipsContent=true`，超出 Table 高度的占位行会被容器裁剪，不会出现在可见区域。`clipsContent` 本就是为此设计。
- 不要因此清空占位行文本，也不要试图改 table column 的 row 变体——这破坏组件默认状态且无必要。`componentProperties` 更新 VARIANT 属性（如 `row 行数`）会失败（报 "Expected one of 'VARIABLE_ALIAS' at .type"），只能依赖 `clipsContent` 裁剪。
- 只有当 Table 可见区域确实露出了占位文本（如「项目名称」）时，才需要补齐可见行数据或调整 Table 高度；不要仅凭 `capture_layout` 的 bounds warning 就行动。

## 为通过截图而隐藏真实结构

表现：

- 将真实按钮、字段、Table 或 table column 的 `width` / `height` 设为 `0`、`1` 等不可见尺寸。
- 将真实 `Table` 压缩为不可见数据层，再新增自绘或展示层覆盖视觉效果。
- 用 rectangle/text 叠加伪装本应由 Button、Input、Select、DatePicker、Pagination、table column 等组件承载的内容。
- 截图看似接近源页面，但 Ardot 结构变成一套隐藏组件结构和一套可见自绘结构。

风险：

- 破坏可编辑性和组件复用。
- 后续接手者会误读 manifest、节点命名和页面层级。
- 截图验证失真，掩盖真正的布局、实例属性或可见区域问题。

修复：

- 立即停止扩大改动，不要继续添加视觉覆盖层。
- 回读并检查当前节点的 `width`、`height`、`clipsContent`、auto layout、层级顺序、实例属性和可见区域。
- 如果已经做了隐藏或覆盖，先向用户汇报已改动节点和影响范围，由用户决定是否回滚或手动修复。
- 若仍无法定位组件为什么显示默认文案或空白，停止并向用户报告截图路径、异常节点 ID、已验证属性和最小复现步骤。

## 移动端：空页面也通过 `capture_layout`

表现：

- `capture_layout` 没有 overflow 或 overlap，但 Screen/Content 为空。
- Manifest 仅记录“布局无问题”便标记 `completed`。

原因：

- `capture_layout` 只检查现存节点的几何异常；没有业务节点时同样可能通过。

修复：

- 对每个状态对比源 element JSON 与 Ardot Content。
- 源状态 `businessTextCount > 0` 时，要求 `contentNonEmpty=true` 并通过语义验证。
- `completed` 必须同时通过结构、语义和视觉验证。

## 移动端：固定设备高度或创建滚动容器

表现：

- Screen 固定为 812px，长表单下半部分被裁切。
- Content 使用滚动、mask、clip 或隐藏区块。
- 操作栏覆盖最后几个字段。

修复：

- 设备尺寸只定义宽度和安全区，不限制 Ardot 评审画布高度。
- Screen 与 Content 高度由全部内容撑开，`clipsContent=false`，不创建滚动容器。
- ActionBar/TabBar 放在完整正文之后，SafeArea 放在最后。

## 移动端：隐藏动态面板内容混入状态

表现：

- 同一 element JSON 同时出现多个 Tab、步骤或动态面板状态的文本。
- 后一个状态继承了前一个状态的交互结果。

修复：

- 只提取自身与所有祖先均可见的叶子节点。
- 按“文本 + 坐标 + 尺寸”去重，批注单独归档。
- 每个交互状态重新加载页面，再按配方执行动作并截图。

## 移动端：固定 y 阈值误判底栏

表现：

- 以 `y=600` 等固定阈值切分正文和底栏。
- 长表单的字段被归入底栏，或底栏插入正文中间。

修复：

- 根据实际坐标、CSS 可见状态和组件语义识别 StatusBar、NavBar、Content、ActionBar/TabBar 与 SafeArea。
- 以完整业务区块顺序重建，不用设备高度推导分区。

## 移动端：状态截图与节点错配

表现：

- 多状态批量截图后，文件名、pageId、state key 或 element JSON 对不上。
- 交互截图来自旧页面状态。

修复：

- 输出路径固定为 `out/elements/<pageId>/<state>.json` 和 `out/screenshots/<pageId>/<state>.png`。
- 在 element JSON 中写入 pageId、state key、region、recipe 和稳定签名。
- 每个状态保存后立即校验路径和签名，避免批次末尾统一猜测映射。

## 多页创建后旧页面节点不可解析

表现：

- 先创建多张空 page 后，较早页面的 Screen 或 PageFrame 报 `Node not found`。
- page tree 仍显示页面和子节点，但窄范围回读、布局检查或截图无法定位节点。

修复：

- 停止继续批量创建空页。
- 后续页面使用 `select: true`，每页完成构建、回读、`capture_layout`、截图和 manifest 更新后再切换。
- 重建当前页时保留旧页作为回滚点；替代页通过三重验证后，只删除本轮创建的废弃页。

## 使用 page ID 得到空白截图

表现：

- Screen 截图失败后改用 page ID，输出极小、空白或透明图片。
- 截图文件存在且非零，但无法证明页面视觉完成。

修复：

- 截图目标只使用 PageFrame、Screen 或业务 Section。
- Screen ID 不可解析时，先重新选中页面并窄范围回读，不把 page 截图当作降级证据。
- 检查图片宽高、可见内容和截断情况；文件存在不等于视觉证据有效。

## 后代覆盖告警被误判为失败

表现：

- 创建组件实例时出现 `potentialIssues` 或“后代未找到”，随后立即重建组件。
- 实际截图和实例文字已经正确，但因告警产生重复工作。
- 文本覆盖成功后，误以为嵌套 SVG 也已替换。

修复：

- 用 `batch_read(resolveInstances=true)` 回读实例中的实际可见值，再结合截图判断覆盖是否成功。
- 把 `potentialIssues` 视为需要验证的告警，而不是失败结论。
- 图标需要变体时使用独立组件，或在创建组件前放入正确 SVG；不要依赖后代覆盖替换嵌套 SVG 结构。

## 可用空间定位落在错误页面

表现：

- 为组件页寻找空位时，返回坐标却属于当前业务页面。
- 新组件被建到错误 page，或覆盖当前页面内容。

修复：

- 将可用空间定位视为当前页面上下文相关操作。
- 先选中目标组件页；不能切换时，浅读组件页已有组件边界并显式指定新组件坐标。
- 创建后立即回读父 page 和组件 ID，不在批次末尾统一检查。

## 移动端：超长截图黑图或失败

表现：

- 超过浏览器或 Ardot 截图工具限制后得到全黑、透明或截断图片。
- 为获得单张截图而缩短 Screen、减小字号或删字段。

修复：

- Ardot 中保持一个连续完整 Screen。
- 超过工具限制时，按业务 Section 生成多张 Ardot 证据并写入 `sectionScreenshots`。
- 不为截图工具限制改变业务布局。

## 移动端：复制后依赖旧子节点 ID

表现：

- 复制页面或组件实例后，仍用原实例子节点 ID 修改文字。
- 更新落在旧页面、失效，或不同状态之间互相污染。

修复：

- 优先使用组件属性或变体。
- 当前 Ardot 接口不支持属性时，建立独立类型组件，并在创建实例时完成后代覆盖。
- 复制后重新读取新实例的必要结构；不要持久化旧子节点 ID 作为模板接口。

## 移动端：为“相似页面”省略业务内容

表现：

- 只保留主要字段、用几行 InfoRow 代替价格表或时间轴。
- 因页面文字相似，直接复制表单而未对照各自状态。
- 为迁就已有组件，把源稿双列改成单列，或改变字段分组、顺序和信息层级。

修复：

- 对每个状态比较字段、按钮、样例数据、列数、字段分组、顺序和信息层级。
- 只有状态级证据一致时才允许复用模板。
- 发现字段或布局差异时，在共同样板之上分别生成；组件不适配时调整或新增本地组件，不以压缩正文或改变布局换取批量速度。
- 接口确实无法实现源稿结构时标记 `needs_rebuild` 或 `blocked` 并说明原因，不得标记 `completed`。

## 移动端：滥用 `businessTextCount=0`

表现：

- 空页面把业务文本数写为 0 后通过验证。
- 页面只有一张复合图，但没有明确说明不可结构化提取。

修复：

- 默认把 `businessTextCount=0` 视为失败。
- 只有显式声明 `source.type=composite-image`，并同时保留源截图和图片/可视节点证据时允许通过。
- Ardot 中仍要保留完整状态画面；能结构化的标题、操作和导航不得因为复合图而省略。
