# PC 详情页规范

适用于只读对象、单据详情，以及信息卡片与业务列表混合的页面。

## 结构

按源页面实际区块组织，常见结构为：

```text
Content
  TitleBar?
  InfoCard...
  Section...
  ActionBar?
```

- 每个逻辑信息组使用一个 `InfoCard`；只读字段使用独立 `label + value`，可编辑配置项使用本地控件。
- `InfoCard` 默认是普通 frame；只有当前文件已有稳定卡片组件且结构匹配时才实例化组件。
- 独立业务区域使用 `Section`，可按源稿包含说明、FilterBar、ActionBar、Table 或 Pagination；不要补造缺失区块，也不要把 Section 塞入 InfoCard。
- 表格遵循列表页的目标文件表格契约，字段与样例行来自渲染证据。
- 状态颜色、字段分组、列数、顺序、标题和操作以源证据为准；padding、圆角和间距服从项目规范。
