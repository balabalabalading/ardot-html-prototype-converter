# PC 字段网格对齐契约

适用于 FilterBar、FormArea、InfoCard 中「label + 控件 / label + value」字段组的网格对齐。不适用于 Table 列、Pagination、报表图表——它们分别遵循列表页表格契约与对应主体规范。

## 统一规则

- **内容左缘基准**：CardTitle、每条网格列的 LabelBox、按钮组共享同一条左缘（Content 内边距内侧）。字段行与按钮组不另做缩进。
- **LabelBox 定宽**：每条网格列内所有 LabelBox 同宽，等于该列最长标签的自然渲染宽（含必填 `*` 与冒号）。宽度在标签创建后用 `capture_layout` / `batch_read` 实测，再用 U() 校准；禁止用 `len(label)×14` 估算或让 FieldGroup 按内容自适应——估算与真实字宽的偏差是控件起点漂移的根源。
- **标签槽内右对齐**：LabelBox 使用 `primaryAxisAlignItems: "MAX"`，标签文字右对齐、冒号右缘钉在槽右缘，使「内容左对齐」与「冒号纵向对齐」并存；同一系统内不得混用左对齐标签风格。必填 `*` 是 LabelBox 内独立的 accent-error 文本节点，随标签一起右对齐。
- **控件/值左缘恒定**：控件或值左缘 = LabelBox 右缘 + 8（itemSpacing 8），同列内所有行一致；FieldGroup / FieldRow 宽 = LabelW + 8 + 控件宽，写精确值。
- **多列按纵列组织**（column-major，字段纵向顺序与源稿一致）：FieldCol 为垂直 auto layout（行高 32，行距按源稿，缺省 24，即 56 行距），多条列横向排列；列起点与列宽按源稿，源稿缺失时列间距缺省 80。跨列字段宽 = 跨距×列宽 + (跨距-1)×列距；列数按源稿。
- **长标签**：加宽所在列全部 LabelBox，不折行、不缩字号。
- **详情页只读字段对**：Label 用 text-secondary，Value 用 text-primary 左对齐；状态值按语义色（如 accent-success）。值左缘同样是 LabelBox 右缘 + 8。

## 构建流程

1. 建列骨架（FieldGrid → FieldCol），LabelBox 用预估值占位。
2. 创建全部标签（hug 宽），`capture_layout` 实测每列最长标签宽。
3. U() 把该列所有 LabelBox 校准到实测值，冒号右缘即精确落在槽右缘，控件左缘由 auto layout 自动落到槽右缘 + 8。
4. 控件宽度来自源证据或当前文件组件默认值。

测量、校准与断言共享同一次捕获：校准后的坐标可由布局参数推算，每页最终验证捕获不超过一次；不要为校准和断言分别做全树捕获。

## 验证断言

`capture_layout` 后逐项核对，不满足则修复重验：

- 同列所有标签冒号右缘 x 极差 ≤ 1px；
- 同列所有控件/值左缘 x 极差 ≤ 1px；
- LabelBox 左缘 = CardTitle 左缘 = 按钮组左缘；
- 行距一致，极差 ≤ 1px。

## FilterBar 例外

FilterBar 的字段是筛选条件而非表单网格：字段组按实测标签宽 hug 排布，控件紧随其后；跨行字段是否按列对齐以源稿为准，源稿本身不对齐时不强制。估算标签宽度的做法在 FilterBar 中同样禁止。
