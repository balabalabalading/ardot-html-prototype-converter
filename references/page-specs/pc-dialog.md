# PC 弹窗状态规范

适用于 PC 页面中通过新增、编辑、删除确认、审批或其他交互打开的真实弹窗状态。本规范只处理弹窗状态在 Ardot 评审画布中的组织方式；默认态的页面主体仍读取对应的列表、表单、详情或报表规范。对于 `kind=dialog`，本规范的空 Content 和标准宽度规则明确覆盖页面类型规范中的 Content 子区块与宽表自适应规则。

## 页面与状态模型

- 一个源页面仍对应一个 Ardot page。
- 没有弹窗状态时，继续使用单个 `PageFrame`。
- 存在浏览器证据可证明的弹窗状态时，将完整状态从左到右平铺，默认间距为 `80`：

```text
Page
  PageFrame/默认
    Sidebar instance
    Content
      完整业务页面
  PageFrame/新增弹窗
    Sidebar instance
    Content                    空内容，仅提供标准尺寸
    ModalLayer                 启用「忽略自动布局」，叠加在 Content 上
      Scrim
      Dialog
  AnnotationLayer instance...  可选
```

- 只创建真实可达并有源截图或状态证据的弹窗状态，不根据按钮名称补造。
- 多个独立弹窗分别使用 `PageFrame/<状态>`。确认框、二次确认等也按真实可达状态分别取证。
- 源状态确实同时显示两层弹窗时，在同一状态 PageFrame 中按实际层级放置多个启用「忽略自动布局」的 ModalLayer，后出现的层级置顶；不要把它们拆成脱离上下文的根节点。

## 默认态与弹窗态尺寸隔离

- `PageFrame/默认` 继续遵循对应页面类型规范。宽表可以让 Table、Content 和 PageFrame 适应内容，完整展示全部列。
- `PageFrame/<弹窗状态>` 独立创建，不复制默认态 Content，不继承宽表撑大的横向尺寸。
- 弹窗态 Content 是空的普通 frame，只承担尺寸基准，不包含 TitleBar、FilterBar、Table、表单或其他页面正文：
  - 内部可用业务宽度：`1160`
  - 左右 padding：各 `24`
  - Content 外部宽度：`1208`
  - 垂直 padding：`0`
- Sidepanel 使用当前文件本地实例的固有宽度，不在 Skill 中硬编码。
- 弹窗态 PageFrame 宽度为 `Sidepanel 实际宽度 + 1208`。高度按源弹窗状态的浏览器视口或完整弹窗展示需要确定，不复制宽表造成的横向自适应结果。
- 空 Content 是弹窗评审态的明确例外。默认态和其他普通 PC 状态仍必须有完整业务内容。

## ModalLayer

- ModalLayer 是弹窗态 PageFrame 的直接子节点，与 Sidebar、Content 同级。必须为 ModalLayer 启用 Ardot 的「忽略自动布局」属性，使其脱离 PageFrame 的主体 auto layout，并能够叠加在 Content 上。
- 「忽略自动布局」只用于 ModalLayer；Sidebar 和 Content 继续参与 PageFrame 的主体 auto layout。
- ModalLayer 的遮罩范围、位置、尺寸和层级以源弹窗状态为准；可以只覆盖 Content，也可以覆盖整个 PageFrame。
- ModalLayer 至少包含可见 `Dialog`；源状态存在遮罩时同时包含 `Scrim`。
- Dialog 内的标题、字段、提示、按钮、样例值和顺序必须来自该弹窗状态证据。控件继续使用当前文件的本地组件实例。
- 不要求弹窗态复制弹窗背后的完整业务页面。完整页面和宽表证据由 `PageFrame/默认` 负责，弹窗态只验证标准页面壳与弹窗本身。
- Dialog、Scrim 或 ModalLayer 不得直接放在 page 根节点，也不得用根节点裸 Text 或普通 Frame 伪装弹窗状态。

## PC 状态记录

PC 单 PageFrame 页面可继续使用既有页面级 manifest。存在弹窗状态时，在页面记录中增加可选 `states[]`：

```text
states[]
  key
  label
  kind: default | dialog
  pageFrameId
  sourceScreenshot
  ardotScreenshot
  verification:
    structure
    semantic
    visual
```

- `kind=default` 执行原有完整业务内容检查。
- 只有 `kind=dialog` 可以使用空 Content；必须同时有源弹窗截图或状态证据、有效 ModalLayer 和可见 Dialog。
- 弹窗态的语义验证只对照弹窗本身，不要求把默认态业务文本重复计入。
- 每个状态分别执行窄范围回读、`capture_layout`、PageFrame 截图、语义和视觉验证。
- 不允许仅通过把普通页面标记为 `dialog` 绕过 Content 非空检查。

## 验收

- 排除根节点 AnnotationLayer 实例后，根节点只包含合法的 `PageFrame/<状态>`。
- 默认态可以适应宽表；弹窗态 Content 外部宽度为 `1208`，没有继承宽表宽度。
- 弹窗态 Content 为空且 padding 为 `24 / 0`；ModalLayer 已启用「忽略自动布局」，能够叠加在 Content 上且不改变主体 auto layout 尺寸。
- 每个弹窗态都有源证据、可见 Dialog 和独立 Ardot PageFrame 截图。
- 普通 PC 页面的空 Content、缺少 Dialog 的弹窗态以及根节点悬空弹窗均验证失败。
