# PC 页面规范

普通 page 只有一个业务 PageFrame。弹窗状态在同一页横向平铺完整 PageFrame。源稿有侧栏时，Sidebar 必须实例化当前系统、当前模块的 sidepanel，先核对导航归属，不跨系统复用。下图中问号表示按源稿选用。

## 页面壳与布局

```text
PageFrame
  Sidebar instance?
  Content
    TitleBar?
    业务区块...
```

- `PageFrame`、Sidebar 和 Content 的尺寸关系以源视口、当前文件页面壳或项目约定为准。Content 应占据 Sidebar 之外的业务区域，不用裁切掩盖溢出。
- Content 与主要业务区块使用 auto layout；只有源稿明确叠加的元素或下文的 ModalLayer 脱离自动布局。
- 标题、筛选、操作、主体和分页按源稿顺序排列。视觉上相邻但语义独立的区域仍使用独立命名容器。

- 文本保持可编辑。换行、截断、省略和对齐按源证据实现；不得用缩小字号、压扁行高或隐藏内容来适配固定画布。
- 图标优先使用当前文件组件或真实 SVG；不使用字符、占位矩形或无语义图形替代源图标。

## 列表与共用操作区

- `TitleBar` 放源页面可见的标题、返回或标题区操作。分隔线优先使用节点自身描边；源稿或项目组件另有结构时按其实现。
- `FilterBar` 的字段、顺序、placeholder 和按钮来自源证据。只有源页面存在时才创建查询、重置或「全部」等文案。
- `ActionBar` 只放源页面实际操作，并使用当前文件的 Button 角色组件。
- 同一区域中的主要操作、次要操作和批量操作保持源稿的分组、顺序与状态，不按按钮颜色自行重新排序。
- `Pagination` 只在源页面存在分页时创建，宽度与当前页面壳和源布局一致。

### Table

- 当前文件采用 table-column 契约时，使用 `Table -> table column 组件实例`，不要另建 `TableRow -> Cell` 混用两种结构；目标文件已有其他经过验证的本地表格组件时，记录角色映射并沿用它。
- 表头、列宽、列顺序和样例行来自 element JSON、截图或整理后的列数据；不得补造业务列。
- 数字、金额、日期、状态和操作列的对齐、换行与展示格式按源证据；表头和同列数据保持共同宽度与对齐基线。
- 宽表按源页面和项目评审方式选择完整展开或项目约定的横向模式，不为塞入固定宽度而压缩、重叠或丢列。
- 长文本按源稿使用换行、省略或完整展示；不得通过 `clipsContent` 隐藏仍需交付的文本。固定操作列或横向滚动只在源稿或项目页面壳已采用时复用。
- table column 含默认占位行时，验证最终可见区域没有泄漏默认文本。只探查一个代表列的表头和单元格路径，后续复用已确认路径。
- `clipsContent` 只按当前组件和可见区域需要设置，不能用来隐藏应交付的业务列。

复杂表格可先整理为：

```json
{"cols":["字段A","字段B"],"col_data":{"字段A":["第1行"],"字段B":["第1行"]}}
```

## 表单

- `FormArea` 按源稿的字段分组、列数和顺序建立 `Field/<字段名>`；label、必填标记、placeholder 与控件宽度来自源证据。
- 每个字段保留独立 label、控件、帮助/错误文本和单位；不得把多个字段合并为一段 Text。
- 单列、双列或多列只按源稿和实际可用宽度建立。长文本、上传、树选择、说明或跨列字段保留其真实跨度，不强制塞入等宽网格。
- 文本、多行文本、选择、日期、数字、单选、复选、开关和树分别映射当前文件中实际存在的业务角色组件；只创建本页需要的缺失角色。
- 只读、禁用、必填、校验失败和已填值等可见状态必须由对应源状态或组件状态还原，不能只改文字模拟。
- `ActionBar` 只保留源页面真实操作，主次按钮样式服从当前文件组件和源状态，不强制补造取消、返回或保存。
- ActionBar 的位置、对齐、按钮顺序及是否随 FormArea 撑高均按源稿；不得为了视觉对称移动业务操作。

## 详情与复合配置

- 每个逻辑信息组使用一个 `InfoCard`；只读字段使用独立 `label + value`，可编辑配置项使用本地控件。
- InfoCard 的标题、字段列数、跨列关系和空值展示按源稿。
- `InfoCard` 默认是普通 frame；只有当前文件已有稳定卡片组件且结构匹配时才实例化组件。
- 独立业务区域使用 `Section`，可按源稿包含说明、FilterBar、ActionBar、Table 或 Pagination；不要补造缺失区块，也不要把 Section 塞入 InfoCard。源稿存在的表格 Section（如单据明细）必须保留：构建数据缺失表格时回读 `out/elements/<pageId>.json` 或源截图补齐列、行与合计，不得因抽取器归类为表单而静默丢弃。
- 状态标签、金额、编号、时间和说明文本保留源稿的信息层级与格式；不因强调视觉效果而改写状态色、单位或数据格式。

## 报表

- `ReportArea` 按源稿选择表格、指标卡、文本分组或混合子区块；报表数值不得直接散放在 Content 下。
- 指标名称、数值、单位、同比/环比、说明和状态分别保留为可编辑节点，并按源稿的主次层级与对齐关系组织。
- 图表只在源稿存在时还原；标题、图例、坐标、数据标签和空态按可见证据建立，不根据报表名称臆造图形或数据。
- 表格遵循列表页的目标文件表格契约；指标组件只在当前文件存在匹配角色时复用。
- 多个报表区块按源稿保持横向、纵向或混合布局；空间不足时扩展画布或采用项目既有横向模式，不压缩到文字不可读。
- 列数、统计口径、样例值、分组和布局方向以源证据为准，项目规范只负责样式和画布适配。

## 字段网格与标签校准

FilterBar、FormArea 和 InfoCard 先判断标签相对控件的位置、文本对齐、标点和字段阅读顺序。左对齐保留左缘，顶对齐保持标签在控件上方，不补冒号或强行排成左右两列。筛选条件按实测标签宽度随内容排列，按组换行，跨行对齐只在源稿需要时检查。

以下仅当源稿为右对齐标签或项目显式约定该样式时作为回退，不能覆盖已知源稿：

- 同列 LabelBox 取最长自然宽度，包含实际存在的必填标记和冒号。横向槽用 `primaryAxisAlignItems: "MAX"`，必填标记独立可编辑。长标签优先扩宽同列槽，控件或值与槽的默认间隔为 8px。
- 源稿按纵列组织时使用纵向 FieldCol，缺失尺寸可取单行高 32px、行间距 24px、列距 80px。跨列宽度取所跨列宽之和加内部列距。多行和复合控件随内容撑高。
- 仅对明确同基线的项目检查同列控件或值左缘、已有冒号右缘和等距行间距，默认极差 ≤ 1px。标题、标签槽和按钮组仅在需要共用左缘时核对。

可在单次 `batch_edit` 的 `operations` 中建标签、实测、校准。下例假设两个已存在的横向右对齐槽为空，文本自然撑宽，替换为源文案和实际槽 ID。测量时关闭仅返回异常的过滤，不按字符数估宽。

```js
const boxA = "<labelBoxA>"
const boxB = "<labelBoxB>"
const a = Insert(boxA, { type: "TEXT", characters: "名称：" })
const b = Insert(boxB, { type: "TEXT", characters: "显示名称：" })
const wa = CaptureLayout(a, { problemsOnly: false })[0].bounds.width
const wb = CaptureLayout(b, { problemsOnly: false })[0].bounds.width
let width = wa
if (wb > width) width = wb
Update(boxA, { width })
Update(boxB, { width })
output({ a, b, width })
output(CaptureLayout("<fieldGridId>", { problemsOnly: false }))
```

若首轮未取得可靠字宽，回读已创建的标签并校准已有槽，不能重复插入。按最终实际位置验证。

## 弹窗状态

### 状态结构

```text
Page
  PageFrame/默认
    Sidebar instance?
    Content                    完整默认页面
  PageFrame/<弹窗状态>
    Sidebar instance?
    Content                    full 或 reference 模式
    ModalLayer                 启用「忽略自动布局」
      Scrim?
      Dialog
  AnnotationLayer instance?   原样保留
```

- 只创建真实可达并有源证据的弹窗状态；多个独立弹窗分别建立状态。
- ModalLayer 位于对应 PageFrame 内，与 Sidebar、Content 同级并脱离主体 auto layout；Dialog、Scrim 或 ModalLayer 不悬挂在 page 根节点。
- 源状态同时显示多层弹窗时，在同一 PageFrame 中按真实层级放置多个 ModalLayer。

### 背景模式

每个弹窗状态在 manifest 记录 `backgroundMode`：

- `full`：保留或复用完整默认背景。用于项目要求完整状态还原，视觉验证比较整个 PageFrame。
- `reference`：Content 只提供项目标准视口尺寸，可以为空，不复制宽表正文。用于评审弹窗本身，视觉验证只比较源弹窗区域与 Ardot Dialog/ModalLayer，不得拿空背景 PageFrame 与完整源截图做相似度判断。

选择规则：项目约定优先；无约定时，能稳定复用完整背景使用 `full`，宽表复制代价高或只需评审弹窗时使用 `reference`。标准视口、Content padding 和 PageFrame 尺寸来自项目页面壳或源浏览器视口，不在通用 Skill 中硬编码。

只有 `kind=dialog` 且同时存在源弹窗证据、有效 ModalLayer 和可见 Dialog 时允许 `reference` 空 Content。默认态和其他普通 PC 状态的空 Content 仍然失败。

### 弹窗内容

- Dialog 的标题、字段、提示、按钮、样例值、顺序和层级来自当前弹窗证据。
- Dialog 的宽高、内边距、区块间距和内容溢出方式按源截图和 element JSON 还原，缺失时参考同文件同类弹窗或变量。
- 标题区、正文区和操作区保持独立命名容器。正文过长时只在源状态确有内部滚动时创建滚动区域，否则由内容撑高。
- 重建弹窗时交互控件使用当前文件本地适配组件。
- 按钮的主次关系、顺序、对齐、禁用与危险状态以源证据为准，不自动套用通用「取消/确定」顺序。
- Scrim 的范围和透明度以源状态或项目规范为准；不要为了显示弹窗而改变默认页面的业务内容。

### Manifest 状态记录

```text
states[]
  key
  label
  kind: default | dialog
  backgroundMode: full | reference
  pageFrameId
  dialogFrameId              kind=dialog 时必填
  sourceScreenshot           默认态为整页；弹窗态可为整页或弹窗区域
  ardotScreenshot            与视觉比较范围一致
  pageFrameScreenshot        reference 模式可选，仅作结构证据
  verification:
    structure
    semantic
    visual
```
