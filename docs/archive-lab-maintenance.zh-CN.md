# 全站档案、搜索与实验室维护指南

## 全站档案与搜索

`src/lib/archive.ts` 是公开索引的聚合入口。构建时读取当前语言下已经发布且允许公开的 Projects、Writing、Gallery 与 Library，统一转换为以下字段：

- 类型；
- 标题与摘要；
- 详情地址；
- 日期与状态；
- 最多三项可见主题；
- 用于本地匹配的搜索文字。

`/[lang]/archive/` 提供完整索引，`/[lang]/search/` 使用同一份数据并采用搜索页标题。两条路由均为静态页面，访客输入内容只在浏览器当前页面中匹配，不发送到服务器，也不写入持久存储。

### 收录规则

- Projects：`disclosure: public`；
- Writing：`publicationStatus: published` 且 `disclosure: public`；
- Gallery：已经发布、允许公开且素材权利不是 `reference-only`；
- Library：已经发布且允许公开。

Draft、Controlled 与 Private 内容不会进入索引。新增集合时，需要在 `getArchiveRecords()` 中明确映射字段，并补充中英文类型名称与专项测试。

### 交互规则

- `/`、Command K 或 Control K 聚焦搜索框；
- Escape 在搜索框中清除当前条件；
- 类型筛选与关键词同时生效；
- 排序支持最近更新、最早记录与标题；
- 查询和类型写入 URL，便于复制当前搜索地址；
- 无结果状态必须提供清除入口。

搜索与筛选采用渐进增强：

- 服务端始终按默认顺序输出当前语言的全部公开记录；
- 搜索框、类型筛选和排序只在脚本完成行为绑定后显示；
- JavaScript 未启用或搜索脚本初始化失败时，页面保留完整索引与记录总数；浏览器的页面查找仍可作为原生路径；
- 七种类型筛选在桌面端保持同一行，手机端使用可横向容纳的七列布局，不产生孤立的第二行按钮；
- 结果数量使用独立的 `aria-live` 状态，记录列表本身不作为实时播报区域；
- 查询词只存在于当前页面与可复制 URL，不写入 Cookie 或浏览器持久存储。

## 实验室

实验记录位于：

```text
src/content/lab/
├── zh/
└── en/
```

新增实验时分别复制 `docs/templates/lab.zh.md` 和 `docs/templates/lab.en.md`。两种语言使用相同 `translationKey`，事实、日期、状态、控制方式和兼容范围保持一致。

### 必填信息

- `status`：`live`、`prototype` 或 `archived`；
- `recordedAt` 与 `updatedAt`；
- `controls`；
- `sourceHref`；
- `staticCover`；
- `loadPolicy`：`inline` 或 `on-demand`；
- `performance`：`low`、`medium` 或 `high`；
- `compatibility`。

交互组件由 `componentKey` 对应到代码中的实验实现。新增组件类型时需要同步修改 Schema、`LabRoom.astro` 中的组件映射和专项测试。

### 负载与兼容

- `performance: high` 的记录必须显示资源提示；
- 高负载组件必须使用 `loadPolicy: on-demand`；Schema 会阻止 `high + inline` 的记录发布；
- `loadPolicy: inline` 会在页面基础脚本就绪后导入对应交互模块；组件脚本不再进入 Lab 首屏基础包；
- `loadPolicy: on-demand` 只在访客按下“启动实验”后导入交互模块，启动过程中禁止重复触发，失败时回到静态预览；
- 列表和详情始终保留静态封面、文字说明与控制方式；
- 归档实验保留当时的兼容快照，升级主站时不要直接改写旧实验的运行条件；
- `prefers-reduced-motion` 下保留参数与控制，取消大幅循环位移。

`staticCover` 是稳定的静态预览标识，不是装饰性占位文案。公开页面在以下情况保留静态预览：

- JavaScript 未启用；
- 交互模块尚未主动启动；
- 模块下载或初始化失败；
- 打印页面。

交互模块位于 `src/scripts/`，统一导出 `mountExperiment(root, options)`。新增 `componentKey` 时，需要同时完成：

1. Schema 枚举；
2. `LabRoom.astro` 的静态结构与模块登记；
3. Studio 的 `componentKey` 选项；
4. 中英文运行事实一致性检查；
5. 专项回归测试。

Archive Studio 的 Lab 结构化表单必须显示 `controls`、`sourceHref`、`componentKey`、`staticCover`、`loadPolicy`、`performance` 与 `compatibility`，避免维护者只能在高级 YAML 中修改运行契约。

## 发布检查

```bash
npm run check
npm run build
python3 tests/archive_lab_phase.py
python3 tests/archive_search_progressive.py
python3 tests/lab_loading_policy.py
```

同时执行公开文案检查，页面只呈现项目事实、操作方式和可观察结果。
