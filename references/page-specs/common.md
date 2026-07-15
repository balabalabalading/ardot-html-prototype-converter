# 通用 Ardot 页面规则

本文件只定义 PC 与移动端共享的规则。根结构、尺寸和平台组件必须继续读取对应页面规范，不能把 PC 规则套到移动端。

## 页面命名

Ardot page 不能分组，页面名必须来自解析后的完整菜单 path。

- 一个 Ardot 文件对应一个系统时，不重复添加系统名前缀。
- PC 可按项目既有约定压缩为 `上级菜单-页面名-编号`。
- 移动端优先保留完整菜单 path，避免状态页和三级页面失去来源。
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

移动端：

```text
Page
  Screen/<状态一>
  Screen/<状态二>
  AnnotationLayer instance...  可选
```

- `AnnotationLayer` 只按主组件为当前文件本地同名组件的实例识别；不按节点名称模糊匹配。根结构、业务文本和语义校验忽略该实例及其全部后代。
- PC page 排除 `AnnotationLayer` 实例后只保留一个 `PageFrame`。
- 移动端排除 `AnnotationLayer` 实例后允许根节点平铺多个 `Screen/<状态>`，但每个 Screen 内仍必须有普通 `Content` frame。
- Converter 原样保留已有 `AnnotationLayer` 实例，不生成、修改、移动或删除，也不根据批注文字推断业务内容或交互状态。裸 `Text`、Rectangle 或普通 Frame 不属于批注例外。
- page、PageFrame、Screen 或 Content 下不得散挂大量 rectangle/text；使用命名区块和 auto layout 组织。
- `Content` 是普通可编辑 frame，不转为组件。

## 本地组件

控件优先使用目标 Ardot 文件中的本地组件库：

- Button、Input、Textarea、Select、DatePicker
- Checkbox、Radio、Switch、Tabs、Tag、Card
- PC：Tree、Pagination、table column、sidepanel
- 移动端：状态栏、小程序导航、字段行、操作栏、TabBar、安全区、价格表、时间轴等本地适配组件
- 批注：根节点可选的本地 `AnnotationLayer` 实例，仅用于识别和排除，不由 Converter 创建

如果本地已有组件，不要用矩形加文本手绘等价控件。远程组件库可作为基础控件来源，但业务页面统一引用当前文件的本地适配组件。

如果 Ardot 接口不能创建组件属性或组件集变体，使用清晰命名的独立类型组件，并在创建实例时完成后代覆盖；不要复制后继续引用旧子节点 ID。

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
