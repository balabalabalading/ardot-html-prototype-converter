# 设计令牌初始化（Design Tokens）

目标：目标 Ardot 文件拥有统一的 Design Tokens 变量集，供页面填充/描边/间距绑定，避免各系统因缺失变量而用源稿等价值代替。

本 Skill **不内置任何系统的具体变量值**（开源通用）——令牌由项目侧提供。同一套原型转换出的各系统令牌天然一致，因此优先从项目已有系统复制。

## 变量来源（二选一，优先 1）

1. **从项目已有 Ardot 文件复制**（推荐）：
   - `fetch_variables({fileUrl: <参考文件>})` 提取变量集的 `name` / `type` / `value`；
   - 构造与 `apply_variables` 入参相同的结构，`apply_variables({fileUrl: <新文件>, variables: <同结构>})` 创建到新文件。
2. **项目侧模板**：
   - 项目在 `--project-root`（或被忽略的 `.local/`）提供 `design-tokens.json`（`apply_variables` 的 `variables` 入参结构）；
   - 流程读取该文件后 `apply_variables` 创建。

## 步骤

1. 读取源变量（参考文件 `fetch_variables`，或项目侧 `design-tokens.json`）。
2. 对新文件执行 `apply_variables`。
3. 用 `fetch_variables` 校验新文件变量集存在、变量齐全；缺失则重跑。
4. 页面用变量 ID 绑定填充/描边/间距（如 Content 白底绑 `surface`、页面灰底绑 `page-bg`、描边绑 `border-default`）；新文件内的变量 ID 以本文件 `fetch_variables` 结果为准。

## 说明

- `apply_variables` 创建变量时新文件会自动分配变量 ID；模板与跨文件引用不携带 Ardot 真实 ID。
- 颜色变量设置 `scopes: ["ALL_SCOPES"]` 可绑定 fills/strokes；FLOAT 变量（radius/spacing）可绑定 cornerRadius/gap/width。
- 具体变量名以项目令牌为准，页面构建时按项目实际命名引用。
