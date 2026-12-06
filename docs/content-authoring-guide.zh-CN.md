# 内容维护指南：项目馆藏

本阶段将项目内容从页面组件中分离为 Astro Content Collection。每一份公开项目档案都是一个 Markdown 文件，构建时接受 Schema 校验并生成中英文静态路由。

## 目录结构

```text
src/content/projects/
├── zh/
│   └── project-slug.md
└── en/
    └── project-slug.md
```

同一个项目的中英文文件使用相同的 `translationKey`。`slug` 可以按语言分别设置；详情页会根据 `translationKey` 找到另一语言版本。

## 新增流程

1. 分别复制 `docs/templates/project.zh.md` 与 `docs/templates/project.en.md`。
2. 将文件放入对应语言目录，并把文件名改为稳定、可读的英文 slug。
3. 填写 Frontmatter；不要删除 Schema 要求的字段。
4. 正文以二级标题组织使用场景、个人角色、设计方法和完成情况；用具体事实说明项目。
5. 遵守 [公开文案规范](./public-copy-style-guide.zh-CN.md)，不要把内部披露规则或系统说明写到访客页面。
6. 执行 `npm run check` 和 `npm run build`。内容缺字段、类型错误、URL 无效或命中文案禁用模式时，构建会直接失败。

## 披露级别

- `public`：公开站可索引、可直链；当前项目馆藏只渲染此级别。
- `controlled`：未来用于定向审阅，不进入公开路由。
- `private`：只存在于私有内容源，不应提交到公开仓库。

即使是 `public`，也不要写入真实患者或儿童信息、医院记录、未公开论文假设、私有密钥、后台配置、核心提示词或可直接复制的敏感方案。

## 分组与状态

`group` 可用值：

- `signature`：代表作；
- `impact`：公益与人本；
- `engineering`：工程档案；
- `in-progress`：进行中。

`status` 可用值：

- `complete`：已完成；
- `in-progress`：推进中；
- `mvp`：MVP 阶段；
- `archived`：旧项目保留公开档案，但不再继续维护。

项目索引还会组合读取 `years` 与 `roleTags`：

```yaml
years: ["2025", "2026"]
roleTags: [design, development, testing]
```

- `years` 使用四位字符串，跨年项目逐年列出，不要从 `period` 文案自动推断；
- `roleTags` 只使用 `design`、`development`、`research`、`ai`、`testing`、`content`；
- `roleTags` 是索引，不替代面向读者的 `role` 职责说明；
- 同一项目的中英文必须保持相同的 `group`、`status`、`years` 与 `roleTags`，构建和 Archive Studio 会校验这一点。

公开项目馆藏支持类型、年份、角色与状态组合筛选。筛选状态写入 URL 的 `type`、`year`、`role`、`status` 参数，直链可以恢复；关闭 JavaScript 时不显示失效控件，并保留完整项目列表。

项目索引会直接显示 `role`、年份/时间与第一条 `evidence`。因此第一条证据应当是最适合快速扫读、且已有材料能够核对的结果；不要用目标、愿景或尚未发生的计划占位。

`order` 决定列表顺序，数字越小越靠前；`featured: true` 决定当前主展台项目。

## 共享主题

`topics` 只填写 `src/data/topics.ts` 中已经登记的英文键，例如：

```yaml
topics: [social-good, special-education, interaction-design]
```

中英文项目必须使用完全相同的主题键。访客看到的中英文名称由主题登记表统一提供，不要在 Frontmatter 中另写中文主题，也不要为一个近义词新建重复主题。主题的新增与合并流程见 [主题与反向关联维护指南](./topics-maintenance.zh-CN.md)。

## 过程与判断

项目可以使用 `process` 记录被推翻的方向、关键判断、迭代或测试验证。该字段可选；没有已确认事实时保持空数组或直接省略，公开页不会生成空画廊。

每条记录包含：

- `id`：中英文一致的稳定英文键；
- `kind`：`discarded`、`decision`、`iteration` 或 `validation`；
- `title`：该次判断的具体名称；
- `situation`：当时面对的限制或备选方向；
- `decision`：最后保留、改变或停止的方向；
- `reason`：作出判断的依据；
- `result`：测试、反馈、日志或已经观察到的结果；
- `media`：可选，最多两张本人创作或已获许可的过程图。

中英文记录必须保持相同的 `id`、`kind`、顺序和媒体路径/尺寸；标题与说明分别人工维护。构建会检查这组结构是否一致。过程图必须填写站内绝对路径、真实尺寸与非空 `alt`，并先登记到公开素材权利台账。不要用参考图、未公开研究材料、真实患者/儿童信息或无法核对的“废稿”填充版面。

本地 Archive Studio 在项目编辑区提供过程记录编辑器，可新增、排序和删除记录。图片仍需先经过素材与权利流程；若暂时没有图片，文字记录可以独立成立。

## 双语维护原则

- 中英文是两份完整内容，而不是运行时机器翻译。
- 两种语言可以采用不同段落节奏，但事实、状态、证据与披露边界必须一致。
- 更新一侧时同时检查同一 `translationKey` 的另一侧。
