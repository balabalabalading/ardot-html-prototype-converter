# PC 弹窗状态规范

适用于有浏览器证据证明的 PC 弹窗状态。默认态页面主体继续读取对应列表、表单、详情或报表规范。

## 状态结构

```text
Page
  PageFrame/默认
    Sidebar instance
    Content                    完整默认页面
  PageFrame/<弹窗状态>
    Sidebar instance
    Content                    full 或 reference 模式
    ModalLayer                 启用「忽略自动布局」
      Scrim?
      Dialog
  AnnotationLayer instance?   原样保留
```

- 只创建真实可达并有源证据的弹窗状态；多个独立弹窗分别建立状态。
- ModalLayer 位于对应 PageFrame 内，与 Sidebar、Content 同级并脱离主体 auto layout；Dialog、Scrim 或 ModalLayer 不悬挂在 page 根节点。
- 源状态同时显示多层弹窗时，在同一 PageFrame 中按真实层级放置多个 ModalLayer。

## 背景模式

每个弹窗状态在 manifest 记录 `backgroundMode`：

- `full`：保留或复用完整默认背景。用于项目要求完整状态还原，视觉验证比较整个 PageFrame。
- `reference`：Content 只提供项目标准视口尺寸，可以为空，不复制宽表正文。用于评审弹窗本身，视觉验证只比较源弹窗区域与 Ardot Dialog/ModalLayer，不得拿空背景 PageFrame 与完整源截图做相似度判断。

选择规则：项目约定优先；无约定时，能稳定复用完整背景使用 `full`，宽表复制代价高或只需评审弹窗时使用 `reference`。标准视口、Content padding 和 PageFrame 尺寸来自项目页面壳或源浏览器视口，不在通用 Skill 中硬编码。

只有 `kind=dialog` 且同时存在源弹窗证据、有效 ModalLayer 和可见 Dialog 时允许 `reference` 空 Content。默认态和其他普通 PC 状态的空 Content 仍然失败。

## 弹窗内容

- Dialog 的标题、字段、提示、按钮、样例值、顺序和层级来自当前弹窗证据。
- Dialog 的宽高、内边距、区块间距和内容溢出方式优先沿用当前文件同类弹窗或变量；没有可复用实现时按源截图和 element JSON 还原。
- 标题区、正文区和操作区保持独立命名容器。正文过长时只在源状态确有内部滚动时创建滚动区域，否则由内容撑高。
- 交互控件使用当前文件本地适配组件。
- 按钮的主次关系、顺序、对齐、禁用与危险状态以源证据为准，不自动套用通用“取消/确定”顺序。
- Scrim 的范围和透明度以源状态或项目规范为准；不要为了显示弹窗而改变默认页面的业务内容。

## Manifest 状态记录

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

- `kind=default` 检查完整业务内容。
- `kind=dialog, backgroundMode=full` 比较完整状态。
- `kind=dialog, backgroundMode=reference` 只对照弹窗区域；PageFrame 截图不能替代 Dialog/ModalLayer 视觉证据。
- 每个状态执行窄范围回读和结构检查；一个 page 级 `capture_layout` 能覆盖所有状态时，不重复调用同一检查。
