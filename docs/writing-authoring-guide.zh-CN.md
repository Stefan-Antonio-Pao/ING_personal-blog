# Writing 内容维护指南

Writing 使用 Astro Content Collection 管理 Markdown。公开页面只读取已经发布、允许公开且拥有对应语言版本的内容。

## 目录

```text
src/content/writing/
├── zh/
│   └── stable-slug.md
└── en/
    └── stable-slug.md
```

同一篇内容的中英文文件使用相同 `translationKey`。所有目录、字段与 slug 使用英文；标题、摘要和正文分别以目标语言写作。

## 内容类型

- `technical`：技术文章；
- `essay`：随笔；
- `poetry`：诗歌；
- `note`：短笔记。

首发只使用这四类，不继续增加近义标签。

## 发布流程

1. 技术文章、随笔与诗歌复制 `docs/templates/writing.zh.md` 与 `docs/templates/writing.en.md`；笔记复制 `docs/templates/note.zh.md` 与 `docs/templates/note.en.md`。
2. 在中英文文件中填写相同 `translationKey` 与对应事实。
3. 写作期间保留 `publicationStatus: draft`；Draft 不进入公开索引或独立路由。
4. 完成双语校对后填写真实 `publishedAt`，再改为 `publicationStatus: published`。
5. 修订正文时更新 `updatedAt`，不要修改原始发布时间。
6. 执行 `npm run check`、`npm run build`、`tests/writing_phase_b.py` 与 `tests/writing_note_network.py`。

使用 Archive Studio 新建 Writing 时，先选择“文章”或“笔记”。“笔记”直接使用 Note 双语模板，不需要先建立技术文章再手工补齐笔记字段；模板选择由本地服务白名单校验。

## 字段规则

- 已发布内容必须填写 `publishedAt`。
- `maturity` 只用于 `kind: note`，并且笔记必须填写。代码值保持 `seedling`、`growing`、`evergreen`，公开界面分别显示“初记”“修订中”“稳定”。
- `seedling` 表示首次形成并允许继续大幅修订；`growing` 表示主要判断已经存在、证据或结构仍在调整；`evergreen` 表示内容已稳定，后续通常只做勘误或资料更新。成熟度不是质量评分，也不表示阅读热度。
- 非笔记不得填写 `maturity`。同一笔记的中英文版本必须使用相同成熟度；修改成熟度时同时更新两种语言的 `updatedAt`。
- `revisions` 只登记已经公开且会影响判断、证据、结构或结论的修订。拼写、标点和排版修正不单独登记。
- `aliases`、`related` 与 `sources` 只用于 `kind: note`。非笔记不要保留这些字段的非空值。
- `presentation` 默认为 `standard`。只有年度回顾、重要项目复盘或研究长文可以显式填写 `presentation: feature`。
- `readingMinutes` 使用人工校准后的正整数。
- `topics` 只填写 `src/data/topics.ts` 中登记的英文主题键，并只保留确实能连接其他公开记录的主题；不要把每个名词都变成标签。具体规则见 [主题与反向关联维护指南](./topics-maintenance.zh-CN.md)。
- `disclosure: controlled` 或 `private` 的内容不进入公开构建。
- 中英文可以采用不同段落节奏，但事实、引用、发布日期、成熟度与修订状态必须一致。

## 笔记关联与来源

笔记可以登记本语言别名、显式相关笔记和直接引用的外部来源。Topic 仍负责主题级浏览；`related` 只记录作者确认存在直接关系的另一则笔记。

```yaml
aliases: [另一种检索名称]
related: [another-stable-note-key]
sources:
  - label: 来源名称
    url: https://example.com/source
    note: 说明这则笔记具体使用了来源中的什么内容。
```

- `aliases` 使用当前语言，进入站内搜索，但不代替正式标题。同一语言内不得重复。
- `related` 使用目标笔记的 `translationKey`，不使用标题、slug 或页面地址。目标必须是中英文成对存在的 `note`，不得指向自身或重复。
- `sources` 只登记正文实际使用或回应的资料。每条必须有本语言 `label` 与 HTTPS `url`；`note` 可选，但填写时必须具体说明引用用途。
- 同一笔记的中英文版本使用相同的 `related` 顺序和 `sources.url` 顺序；来源名称、引用说明和别名分别准确撰写。
- 文章页将显式关系分别列为“相关笔记”和“链接至此”。“链接至此”由其他公开笔记的 `related` 自动计算，不需要手工重复维护。
- 私有、受控或未发布笔记不会出现在公开关系区。不要为了让关系区看起来更丰富而登记没有直接联系的记录。

## 公开修订记录

修订记录由作者策展，不等同于 Git 提交、Studio 自动草稿或 `private/studio-history` 中的私有备份。公开页面只展示日期和一句具体说明。

```yaml
updatedAt: 2026-07-29
revisions:
  - date: 2026-07-29
    summary: 补充测试范围，并修正对结果边界的说明。
```

- `revisions` 按日期严格正序排列；同一天的多项修改合并为一条。
- 每条必须包含 `date` 与本语言的 `summary`，不要使用“优化内容”“完善细节”一类无法核验的概括。
- 第一条修订不得早于 `publishedAt`，任何修订不得晚于 `updatedAt`。
- 只要 `revisions` 非空，最后一条日期就必须等于 `updatedAt`。
- 正式发布的内容如果 `updatedAt` 晚于 `publishedAt`，至少需要一条修订记录。
- 中英文的修订条数和日期序列必须一致；说明分别准确撰写，不使用运行时翻译。
- Studio 会在增加修订时同步当前语言的 `updatedAt`，双语保存前仍需确认两侧日期完全对应。

## 专题文章

专题文章仍使用同一套 Markdown、Head、SEO、字体、双语关联和公开边界，只增强章节叙事，不另建一套内容系统。

- 普通文章、随笔、诗歌和短笔记保持 `presentation: standard`；没有填写时也按普通文章处理。
- 专题模式只接受 `technical` 或 `essay`，并且至少需要三个二级标题（`##`）。每个二级标题是一章，标题文字同时进入章节导航。
- 中英文文件的 `presentation` 必须一致，章节可以采用不同句式，但章节数量、顺序与事实对应关系必须一致。
- 专题模式不会隐藏正文。脚本不可用时，内容仍按普通文章顺序完整显示，标题锚点仍可直接访问。
- 桌面端显示增强章节轨道；手机端在文首提供可展开的章节导航，并继续使用单栏正文。
- `prefers-reduced-motion` 下停用章节显影和位移动画；打印时隐藏章节导航并连续输出全部正文。
- 视觉组件必须解释内容或阅读位置。不要为了获得滚动效果而拆出空章节，也不要给普通短文开启专题模式。

## 互动文章

普通文字继续使用 `.md`。只有交互能够帮助读者比较方案、理解证据或操作模型时，才把对应双语文章写成 `.mdx`。

- Writing 内容集合同时读取 `.md` 与 `.mdx`；两种格式使用完全相同的 frontmatter、公开边界、双语关联与文章路由。
- 当前首个登记组件是 `DecisionStudy`（决策对照），用于展示两个或更多方案的标题、说明、判断依据与结果。
- 组件的每一项内容都必须在初始 HTML 中存在。脚本不可用时全部方案按顺序显示；脚本可用时才增强为键盘可操作的单项查看。
- 不允许把核心结论只放在悬浮、动画、Canvas 或音频中。互动失败时，正文必须仍能解释同一事实。
- 组件不写入浏览器存储，不上传交互内容，也不作为热度、偏好或访客画像依据。
- 打印时显示全部方案；`prefers-reduced-motion` 下取消面板进入动画。
- 中英文文章使用同一组件顺序与选项数量，内容分别准确撰写，不依赖运行时机器翻译。
- 互动文章目前使用 IDE 模板维护，不通过 Archive Studio 新建或保存。Studio 继续负责普通 Markdown；不要在 Studio 中把 `.mdx` 另存为 `.md`。

复制 `docs/templates/interactive-writing.zh.mdx` 与 `docs/templates/interactive-writing.en.mdx` 后，替换示例内容。组件 ID 使用稳定的英文小写 kebab-case；每个决策对照至少包含两个选项。

## 阅读体验

- 技术文章正文可使用标题、引用、代码、图片和链接。
- Writing 列表默认按首次发布时间排列；“最近修订”单独按 `updatedAt` 排列，不把旧内容修订伪装成新发布。
- 选择“笔记状态”时列表自动收窄到 Notes，并按“稳定、修订中、初记”排列；成熟度仍不代表质量或热度。
- 类型、排序与 Topic 写入 `kind`、`sort`、`topic` 查询参数。链接可直接恢复当前列表状态；无脚本时继续显示按首次发布时间排列的完整列表。
- 诗歌使用更窄行宽和更慢行距，正文仍保持可读。
- 文章页桌面端显示目录，当前章节随阅读位置更新；移动端隐藏目录并保持单栏阅读。
- 专题文章的章节导航沿用相同标题锚点；当前章节只在本次浏览中计算，不写入本地存储。
- 页面顶部使用非交互式阅读进度书签，仅表示当前文章的阅读位置，不记录个人阅读历史。
- 页面支持打印；打印时移除导航、粒子和交互层。
- 不加入点赞、公开评论、热度或阅读排名。

## 文案要求

遵守 `docs/public-copy-style-guide.zh-CN.md`。不要发布开发备注、占位说明或“内容之后补齐”一类文字；没有正式内容时，公开列表只显示直接的空状态。
