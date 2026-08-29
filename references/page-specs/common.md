# 通用 Ardot 页面规则

本文件只定义 PC 与移动端共享的规则。出现差异时按“源证据 → 项目约定 → 平台规范中的回退默认值”处理。

## 页面命名

- 创建 page 前读取项目命名约定，不自行补充编号继承、去重、缩写或后缀传播逻辑。
- 项目未约定时使用完整菜单 path；一个 Ardot 文件对应一个系统时省略系统层级。
- manifest 分别记录源 page 名/path 与生成后的 Ardot page 名，不用同一字段混写两种名称。

## 根结构

```text
PC 普通页                 PC 弹窗页                    移动端
Page                      Page                         Page
  PageFrame                 PageFrame/<状态>...          Screen/<状态>...
    Sidebar instance        AnnotationLayer?             AnnotationLayer?
    Content frame
  AnnotationLayer?
```

- `AnnotationLayer` 只按主组件为当前文件本地同名组件的根节点实例识别；排除该实例及后代后再执行结构和业务语义校验。
- 原样保留已有批注实例，不生成、修改、移动或删除，也不根据批注文字推断业务状态。裸 Text、Rectangle 或普通 Frame 不属于批注例外。
- `Content` 保持普通可编辑 frame。page、PageFrame、Screen 或 Content 下不散挂大量业务 rectangle/text，使用命名区块和 auto layout。
- PC 普通 page 只有一个业务 PageFrame；真实弹窗状态和移动端多状态分别遵循 `pc-dialog.md` 与 `mobile.md`。

## 本地组件

- 先识别本批实际出现的业务角色，再建立“业务角色 → 当前文件 component ID”最小映射。
- 组件名只是当前文件实现信息，不是跨文件接口；不得复用其他 Ardot 文件中未验证的组件或变量 ID。
- Button、Input、Select、Upload、Tabs、Pagination 等交互角色存在适配组件时，使用本地实例，不用 Rectangle/Text 手绘等价控件。
- 缺少组件时只创建当前批次需要的可复用角色。远程组件可以作为内部基础，但业务页面引用当前文件的本地适配实例。
- 接口不支持组件属性或组件集变体时，使用清晰命名的独立类型组件，并在创建实例时完成后代覆盖；复制后不继续引用旧子节点 ID。

### 多字段内容

- 固定单行且字段高度一致时，可以使用独立标签列、值列和补充列。
- 存在长文本、独立操作或不同字段高度时，使用逐字段 Row 或专用子组件。
- 只有连续正文使用单一 Text；不得把多个需要独立编辑或对齐的字段合并为一个 Text。

## 样式与容器

- 构建前通过 Ardot MCP 读取当前文件变量；颜色、间距、圆角、描边和安全区等优先绑定当前文件已有变量，变量名、数值和 ID 以本次读取结果为准。
- 当前文件没有适用变量时，使用源稿或同文件已验证页面的视觉等价值，并在 manifest 记录回退原因。新文件只按 `design-tokens.md` 初始化变量，不额外建立项目级设计系统。
- 字体、字号、行高和控件尺寸优先沿用当前文件同类组件或已验证页面；两者均不存在时才按源证据直接还原。
- 主要区块使用清晰业务名称，例如 `TitleBar`、`FilterBar`、`ActionBar`、`Table`、`FormArea`、`InfoCard`、`SectionGroup`。
- padding、圆角、label 标点和控件尺寸以源证据或当前文件既有实现为准；平台规范提供的数值只能作为证据缺失时的回退值。
- 只有源状态确实为不可拆分复合图片时保留图片，并在 manifest 标记；能结构化的导航、标题和操作仍应可编辑。
- 复用页面模板前，比较状态签名、字段、按钮、样例值和区块顺序；签名一致只允许复用结构，不免除该页证据。
