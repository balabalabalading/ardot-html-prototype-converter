# 项目设计令牌

先在目标文件的 `batch_read` 中执行 `const tokens = FetchVariables(); output(tokens)`。只绑定与源状态相符的本文件变量。涉及作用域、模式、别名和属性支持时读取官方 Resource `text://ardot/tool-usage/apply-variables` 与 `text://ardot/tool-usage/batch-edit`。

缺项时从项目已确认同体系的参考文件另行读取变量，或使用项目侧 `design-tokens.json`。按集合名、模式、变量名、类型和值整理差异，重映射别名，去掉跨文件 ID。切回目标文件核对身份，避免写入参考文件。没有授权来源时使用源稿等价值并记录回退，严格绑定要求未满足时不能通过验收。

以下为 `batch_edit` 的 `operations` 示例，用已确认的项目差异替换示意集合和值。保留其他集合，不全量替换。

```js
const changes = { Example: { modes: ["Default"], variables: {
  spacing: { type: "FLOAT", value: 8 }
} } }
const result = ApplyVariables({ variables: changes, replace: false })
output(result)
output(FetchVariables())
```

再以独立的 `batch_read` 核对目标集合、模式和实际值，缺项只补差异。用目标文件返回的 ID 绑定填充、描边和支持的尺寸属性。通过 `output(Read(["<nodeId>"], { properties: ["boundVariables", "fills"], resolveVariables: true }))` 核实绑定与解析值。
