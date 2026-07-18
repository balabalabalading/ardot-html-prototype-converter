# 通用 Ardot 页面规则

本文件只定义 PC 与移动端共享的规则。根结构、尺寸和平台组件必须继续读取对应页面规范，不能把 PC 规则套到移动端。

## 页面命名

Ardot page 不能分组。创建 page 前先读取项目级页面命名约定；存在约定时严格执行，不自行补充编号继承、去重、缩写或后缀传播逻辑。

- 项目未约定时使用解析后的完整菜单 path。
- 一个 Ardot 文件对应一个系统时，默认省略系统层级。
- 不得只根据平铺页面名推断层级。

## 平台根结构

PC：

```text
Page
  PageFrame
    Sidebar instance
    Content frame
  AnnotationLayer instance...  可选
```

PC 存在真实弹窗状态时：

```text
Page
  PageFrame/默认
  PageFrame/<弹窗状态>...
  AnnotationLayer instance...  可选
```

移动端：

```text
Page
  Screen/<状态一>
  Screen/<状态二>
  AnnotationLayer instance...  可选
```

- `AnnotationLayer` 只按主组件为当前文件本地同名组件的实例识别；不按节点名称模糊匹配。根结构、业务文本和语义校验忽略该实例及其全部后代。
- PC 普通 page 排除 `AnnotationLayer` 实例后只保留一个 `PageFrame`。只有浏览器证据能够证明真实弹窗状态时，才允许改为多个 `PageFrame/<状态>`；所有状态从左到右平铺，默认间距 `80`，并遵循 `pc-dialog.md`。
- PC 多状态 page 中，每个 PageFrame 都有自己的 Sidebar 实例和普通 Content frame。弹窗态的 `ModalLayer` 必须位于对应 PageFrame 内并启用「忽略自动布局」；根节点下独立的 Dialog、Scrim 或 ModalLayer 不合法。
- 移动端排除 `AnnotationLayer` 实例后允许根节点平铺多个 `Screen/<状态>`，但每个 Screen 内仍必须有普通 `Content` frame。
- Converter 原样保留已有 `AnnotationLayer` 实例，不生成、修改、移动或删除，也不根据批注文字推断业务内容或交互状态。裸 `Text`、Rectangle 或普通 Frame 不属于批注例外。
- page、PageFrame、Screen 或 Content 下不得散挂大量 rectangle/text；使用命名区块和 auto layout 组织。
- `Content` 是普通可编辑 frame，不转为组件。

## 本地组件

先根据源稿识别业务角色，再映射目标 Ardot 文件中的本地组件：

- Button、Input、Textarea、Select、DatePicker
- Checkbox、Radio、Switch、Tabs、Tag、Card
- PC：Tree、Pagination、table column、sidepanel
- 移动端：状态栏、小程序导航、字段行、操作栏、TabBar、安全区、价格表、时间轴等本地适配组件
- 批注：根节点可选的本地 `AnnotationLayer` 实例，仅用于识别和排除，不由 Converter 创建

组件名称只是常见示例，不是跨文件接口。每个 Ardot 文件都要建立“业务角色 → 本地 component ID”的最小映射。Input、Select、Upload、Button、Filter、Tag、Tabs、Pagination 等交互角色存在本地组件时，不用矩形加文本手绘等价控件；不存在时先新增本地适配组件。远程组件库只作为基础控件来源，业务页面统一引用当前文件的本地实例。

如果 Ardot 接口不能创建组件属性或组件集变体，使用清晰命名的独立类型组件，并在创建实例时完成后代覆盖；不要复制后继续引用旧子节点 ID。

### 多字段卡片

- 固定单行且需要纵向对齐的键值信息，可以在横向 auto layout Body 中使用独立标签列、值列和可选补充列；各列保持相同字段数、行高和显式换行。
- 存在长文本、动态换行、独立操作或不同字段高度时，使用逐字段 Row 或专用子组件，不能依赖意外换行维持对齐。
- 只有源内容本身是连续正文时才使用单一 Text；不得把多个应独立编辑或对齐的字段合并为一个 Text。
- Header、Body、Footer 保持独立。Footer 中的真实操作使用 Button 等对应组件；单条信息行只能承载一个简单键值对，不能替代多字段详情结构。

## 变量与样式

共享颜色、字体、间距和安全区优先使用当前文件变量：

- `surface`、`page-bg`、`sidebar-bg`
- `text-primary`、`text-secondary`、`placeholder`
- `accent-primary`、`accent-success`、`accent-error`、`accent-warning`
- `border-default`
- `spacing-base`、`spacing-lg`、`spacing-xl`

变量或字体不可用时使用视觉等价值，并在 manifest 记录实际值和回退原因。不得复制其他 Ardot 文件中未验证的变量 ID。

## 容器纪律

- 所有主要区块使用 auto layout 和清晰名称，例如 `TitleBar`、`FilterBar`、`ActionBar`、`Table`、`FormArea`、`InfoCard`、`SectionGroup`。
- PC `Content` 垂直 padding 必须为 `0`，水平 padding 默认为 `24`（可行时绑定 `spacing-xl`）；移动端 padding、宽度和安全区按 `mobile.md`。
- 字段 label 不以中文或英文冒号结尾，除非它属于业务正文。
- 结构必须可编辑。只有源状态确实为不可拆分的复合图片时才允许保留图片，并在 manifest 显式标记。
- 复用页面模板前，必须证明对应源状态的字段、按钮、样例数据和区块顺序一致。
