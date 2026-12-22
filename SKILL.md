---
name: ardot-html-prototype-converter
description: 将 Axure 或 HTML 导出物转换为可编辑的 Ardot 原型，按交付目标选择官方导入或本地组件重建，支持 PC 弹窗、移动端多状态长页和转换结果验收。
---

# Ardot HTML 原型转换器

先读 [转换流程](references/workflow.md)。一次性评审或复杂报表可先导入高保真基线。要求严格绑定本地组件时，按浏览器证据重建。两条路径都须先取证，再逐状态验收。

## 按需读取

- 新系统或简称无法定位时，按 [系统发现](references/system-discovery.md) 解析 Axure 页面树。
- PC 页面查 [PC 规范](references/pc-spec.md)，移动端查 [移动端规范](references/mobile-spec.md)，含取证脚本与 manifest。
- 缺少项目变量时查 [设计令牌](references/design-tokens.md)。节点失效、实例覆盖异常或截图陈旧时查 [故障处理](references/failure-modes.md)。

## 不可跳过的检查

- 源状态证据优先于项目约定，项目约定优先于默认值。禁止补造业务内容、隐藏真实控件或用假图形替代。
- 使用脚本式 `batch_read` 和 `batch_edit`。写入失败不会自动回滚，先回读再补修。
- 仅在结构、语义和视觉都通过后标记 `completed`。禁止对 pageId 截图。
- 真实 ID、导出物、业务数据、manifest 和证据只放在仓库外的 `--project-root` 或已忽略的 `.local/`。公开仓库只保留通用规则、脚本和占位模板。
