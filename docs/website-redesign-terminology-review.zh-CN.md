# 个人网站中英术语确认表

> 状态：Reviewed Implementation Baseline v0.3
>
> 日期：2026-07-23
>
> 作用：统一 UI 文案、双语内容、路由、组件和分析事件命名；用户于 2026-07-19 审阅修改后，作为首轮视觉原型的实施基线。

---

## 1. 使用规则

1. `Code / Route` 一律使用英文小写 kebab-case；
2. 中文与英文 UI 是面向访客的表达，不要求逐字互译，但含义必须对应；
3. 用户已直接修改的词条按当前写法实施；其余标注“推荐”或“待确认”的词条仍可继续迭代；
4. 最终批准后，术语进入 i18n 字典，页面不得自行创造同义词；
5. 诗与文章标题不受此表限制，系统功能、状态和展厅名称受此表约束；
6. 不以大量世界观术语替代普通操作，第一次访问必须看得懂。

---

## 2. 品牌与核心表述

| 用途 | Code | 中文 UI（推荐） | English UI（推荐） | 状态 / 说明 |
|---|---|---|---|---|
| 公开主标题 | `site-title` | Stefan Pao | Stefan Pao | 推荐；姓名保持一致最利于搜索与专业识别 |
| 世界观副标题 | `site-subtitle` | 深夜档案馆 | The Nocturnal Archive | 待确认；用于片头和品牌说明，不替代姓名 |
| 视觉系统 | `astral-chiaroscuro` | 星穹明暗主义 | Astral Chiaroscuro | 推荐；内部与对外设计说明均可使用 |
| 一句话定位 | `site-statement` | 一座收藏技术、人本关怀与创作的深夜档案馆。 | A nocturnal archive of technology, care, and creation. | 待确认语气 |
| 正式身份 | `formal-introduction` | 温州肯恩大学计算机科学专业本科生。 | I am currently an undergraduate student majoring in Computer Science at Wenzhou Kean University. | 英文为用户原文；中文待最终定稿 |
| 人格化身份 | `personal-introduction` | 一边文豪式编程写项目，一边调生活参数跑模型，偶尔两边都不收敛的养老人士。 | 暂不定稿 | 英译需要单独创作，避免失去幽默感 |
| 个人价值主轴 | `observe-make-reflect` | 观察 · 创作 · 回望 | Observe · Make · Reflect | 推荐 |

---

## 3. 一级导航与路由

| Code / Route | 中文 UI（推荐） | English UI（推荐） | 内容边界 | 状态 |
|---|---|---|---|---|
| `/[lang]/` | 档案 | Archive | 首页、精选、方向、近期入口 | 待确认；导航中可显示“首页”以降低理解成本 |
| `/[lang]/projects` | 项目 | Projects | 完整项目馆藏 | 推荐 |
| `/[lang]/writing` | 写作 | Writing | 技术文章、随笔、诗、笔记 | 推荐 |
| `/[lang]/gallery` | 画廊 | Gallery | 摄影、手稿、绘画、声音 | 推荐 |
| `/[lang]/profile` | 关于 | Profile | 身份、经历、简历、联系 | 推荐 |

建议原则：视觉标题可以使用“档案馆”等世界观名称；导航优先使用用户熟悉的普通词，不把每个按钮都写成隐喻。

---

## 4. 二级空间与全局工具

| Code / Route | 中文 UI（推荐） | English UI（推荐） | 状态 / 说明 |
|---|---|---|---|
| `/[lang]/research` | 研究 | Research | 推荐 |
| `/[lang]/now` | 此刻 | Now | 推荐；页面内解释为近期学习、开发、阅读 |
| `/[lang]/timeline` | 时轴 | Timeline | 推荐；不建议称“人生轨迹” |
| `/[lang]/library` | 书架 | Library | 待确认；收藏、阅读记录与推荐 |
| `/[lang]/lab` | 实验 | Lab | 推荐 |
| `/[lang]/archive` | 总览 | All Archives | 待确认；避免和首页 Archive 混淆 |
| `/[lang]/topics` | 主题 | Topics | 已实施；列表与知识星图共用同一主题登记表 |
| `/[lang]/contact` | 联系 | Contact | 推荐 |
| `/[lang]/privacy` | 隐私与数据 | Privacy & Data | 已实施；Cookie、本地偏好、匿名统计与私密联系信息 |
| `/[lang]/colophon` | 制作与权利 | Colophon & Rights | 已实施；站点构成、公开资产、字体与许可证 |
| `/[lang]/changelog` | 演化记录 | Changelog | 已实施；网站结构、内容与体验修订历史 |
| `search` | 搜索 | Search | 推荐 |
| `language` | 语言 | Language | 推荐 |
| `theme` | 主题 | Theme | 推荐 |
| `music` | 音乐 | Music | 推荐 |
| `table-of-contents` | 目录 | On this page | 推荐 |
| `reading-progress` | 阅读进度 | Reading progress | 文章页顶部的非交互式进度书签 |
| `standard-article` | 普通文章 | Standard article | Writing 默认模板；保持稳定的纸张阅读布局 |
| `feature-article` | 专题文章 | Feature article | 仅用于年度回顾、重要项目复盘和研究长文 |
| `chapter-navigation` | 章节导航 | Chapter navigation | 专题文章的增强目录；不替代正文与原生标题锚点 |
| `interactive-article` | 互动文章 | Interactive article | 仅用于交互能够帮助理解内容的少量 MDX 文章 |
| `decision-study` | 决策对照 | Decision study | 对照备选方案、判断依据与结果的文章组件 |
| `static-fallback` | 静态后备 | Static fallback | 脚本不可用时仍完整显示的文字或图像内容 |
| `copy-page-link` | 复制页面链接 | Copy page link | Control 内的当前页面操作 |
| `copy-email` | 复制邮箱 | Copy email | Contact 的直接联系操作 |
| `copy-code` | 复制代码 | Copy code | Markdown 代码块的增强操作 |
| `content-link-preview` | 内容预览 | Content preview | 已实施；桌面端站内公开内容链接的补充信息 |
| `timeline-scale` | 阅读尺度 | Reading scale | Timeline 桌面端的阅读密度选择 |
| `timeline-overview` | 全景 | Overview | 保留时间、分类、语境与标题，收起详细说明 |
| `timeline-detail` | 详读 | Detail | 完整显示说明与相关档案入口；默认状态 |
| `related-content` | 相关 | Related | 待确认；文章页可以用“相关阅读” |
| `topic-list-view` | 列表 | List | 主题索引的默认与移动端查看方式 |
| `topic-graph-view` | 星图 | Constellation | 桌面端增强查看方式；视觉标题使用“知识星图 / Knowledge Constellation” |
| `topic-graph-reset` | 重置缩放 | Reset zoom | 回到 100% |
| `command-palette` | 命令面板 | Command Palette | Control 的全局快速检索界面；保留完整搜索原生链接 |
| `random-walk` | 随机漫游 | Random Walk | 从当前语言的公开档案中随机打开一条记录 |
| `full-search` | 完整搜索 | Full Search | 提供类型筛选、排序与完整结果的搜索页 |
| `route-announcement` | 当前页面：{title} | Current page: {title} | 仅供辅助技术播报跨文档转场完成后的页面标题 |
| `focus-indicator` | 键盘焦点 | Keyboard focus | 不作为可见文案；使用当前主题强调色的共享 2px 焦点环 |

---

## 5. 首页标题场景

| Code | 中文 UI（推荐） | English UI（推荐） | 状态 / 说明 |
|---|---|---|---|
| `enter-archive` | 进入档案馆 | Enter the Archive | 推荐，主按钮 |
| `view-profile` | 查看个人档案 | View Profile | 推荐，快速专业路径 |
| `return-to-entrance` | 返回入口 | Return to Entrance | 推荐；明确重新触发片头 |
| `loading-archive` | 档案馆正在显影 | Revealing the archive | 待确认；必须对应真实加载 |
| `preparing-light` | 正在校准光线 | Calibrating light | 仅作为真实资源组状态 |
| `preparing-space` | 正在展开空间 | Unfolding the space | 仅作为真实场景资源状态 |
| `ready-to-enter` | 准许进入 | Ready to enter | 推荐 |
| `enable-sound` | 开启声音 | Enable sound | 推荐 |
| `continue-without-sound` | 保持安静 | Continue in silence | 推荐 |

内部场景阶段 `threshold`、`revelation`、`identity`、`crossing` 只用于代码和设计文档，不直接展示给访客。

---

## 6. 项目与研究

### 6.1 项目分组

| Code | 中文 UI（推荐） | English UI（推荐） | 典型内容 | 状态 |
|---|---|---|---|---|
| `signature-work` | 代表作 | Signature Work | 被诅咒的画布 | 推荐 |
| `impact-projects` | 公益与人本项目 | Social Impact & Human-Centered Projects | 抑郁症沟通培训、儿童购物教学、光语伴读 | 中文待精简确认 |
| `engineering-archive` | 工程档案 | Engineering Archive | 系统、课程与工程能力证据 | 推荐 |
| `in-progress` | 进行中 | In Progress | 音乐盒、社区医院系统、研究 | 推荐 |

### 6.2 项目案例章节

| Code | 中文 UI（推荐） | English UI（推荐） |
|---|---|---|
| `context` | 情境与问题 | Context & Problem |
| `why-it-matters` | 为什么值得做 | Why It Matters |
| `role` | 我的角色 | My Role |
| `constraints` | 约束 | Constraints |
| `discarded-directions` | 被推翻的方案 | Discarded Directions |
| `decisions` | 关键判断 | Key Decisions |
| `iterations` | 迭代 | Iterations |
| `demonstration` | 演示 | Demonstration |
| `testing` | 测试与验证 | Testing & Validation |
| `feedback` | 用户反馈 | User Feedback |
| `outcome` | 结果 | Outcome |
| `limitations` | 局限 | Limitations |
| `reflection` | 回望 | Reflection |
| `next-steps` | 下一步 | Next Steps |

### 6.3 研究披露

| Code | 中文 UI（推荐） | English UI（推荐） | 公开行为 |
|---|---|---|---|
| `public` | 公开 | Public | 所有人可见 |
| `controlled` | 定向审阅 | Controlled Access | 仅授权链接可见 |
| `private` | 私有 | Private | 不参与公开构建 |
| `private-viewing-room` | 定向审阅室 | Private Viewing Room | 待 P1/P2 建设 |
| `request-access` | 申请查看 | Request Access | 进入私密联系表单 |

---

## 7. 写作与内容类型

| Code / Route | 中文 UI（推荐） | English UI（推荐） | 说明 |
|---|---|---|---|
| `articles` | 文章 | Articles | 总集合或技术长文 |
| `technical-writing` | 技术 | Technical Writing | 方法、研究与开发文章 |
| `essays` | 随笔 | Essays | 生活、观察、思考 |
| `poetry` | 诗歌 | Poetry | 长诗与短诗 |
| `notes` | 笔记 | Notes | 较短、可成长的记录 |
| `reading` | 阅读 | Reading | 阅读记录与书架内容 |
| `life-records` | 札记 | Life Notes | 待确认是否并入 Essays |

不建议在访客界面同时出现“文章 / 博客 / 随笔 / 札记 / 笔记 / 想法”等大量近义分类。首发应以 `技术、随笔、诗歌、笔记` 四类为上限。

---

## 8. 内容状态

| Code | 中文 UI（推荐） | English UI（推荐） | 使用位置 |
|---|---|---|---|
| `draft` | 未定稿 | Draft | 仅 Studio |
| `published` | 已发布 | Published | Studio；公开页通常不显示 |
| `updated` | 已修订 | Updated | 文章元信息 |
| `in-progress` | 进行中 | In Progress | 项目与研究 |
| `completed` | 已完成 | Completed | 项目 |
| `archived` | 已归档 | Archived | 停止维护但保留的内容 |
| `translation-pending` | 待翻译 | Translation Pending | 仅 Studio，不能正式发布 |
| `embargoed` | 缓公开 | Embargoed | 仅 Studio / 受控内容 |

公开修订区使用“修订记录 / Revision history”；单条日期使用“修订于 / Revised”。不要把 Studio 私有备份、Git 提交或自动草稿称为公开修订记录。

笔记成熟度沿用稳定的代码值，但公开文案避免“萌芽 / 生长 / 常青”这类装饰性比喻：

| Code | 中文 UI（推荐） | English UI（推荐） | 使用边界 |
|---|---|---|---|
| `seedling` | 初记 | Early note | 笔记首次形成，仍可能大幅修订 |
| `growing` | 修订中 | Developing | 主要判断存在，证据或结构仍在调整 |
| `evergreen` | 稳定 | Stable | 内容已稳定，通常只做勘误或资料更新 |

成熟度只在 `Notes` 使用，不扩散到技术文章、随笔或诗歌，也不作为质量、热度或推荐权重。

笔记关系区使用以下固定名称：

| Code | 中文 UI | English UI | 说明 |
|---|---|---|---|
| `aliases` | 别名 | Aliases | 当前语言的其他检索名称 |
| `sources` | 引用来源 | Sources | 正文直接使用或回应的资料 |
| `note-connections` | 笔记关联 | Note connections | 来源与显式笔记关系的区块标题 |
| `related-notes` | 相关笔记 | Related notes | 作者显式维护的笔记关系 |
| `backlinks` | 链接至此 | Links here | 由其他公开笔记自动计算的反向链接 |

“继续这一主题 / Continue this topic”仍用于 Topic 级自动推荐，不与显式“相关笔记”混用。

Writing 列表排序使用“首次发布 / First published”“最近修订 / Recently revised”“笔记状态 / Note status”。“最近修订”只改变列表顺序，不改写原始发布日期，也不使用“最新发布”描述旧内容。

---

## 9. Gallery 与素材

| Code | 中文 UI（推荐） | English UI（推荐） |
|---|---|---|
| `photography` | 摄影 | Photography |
| `manuscripts` | 手稿 | Manuscripts |
| `drawings` | 绘画 | Drawings |
| `sound` | 声音 | Sound |
| `collection` | 系列 | Collection |
| `artist-note` | 创作说明 | Artist's Note |
| `rights` | 权利说明 | Rights & Usage |
| `original-work` | 原创作品 | Original Work |
| `licensed-work` | 已获授权 | Licensed Work |
| `reference-only` | 仅供参考，禁止发布 | Reference Only |
| `rights-register` | 公开资产台账 | Public Asset Register |

附带的紫色人物图必须登记为 `reference-only`，不得复制到站点资源目录或设计稿导出物。

---

## 10. 主题、动效与效果配置

### 10.1 主题

| Code | 中文 UI（推荐） | English UI（推荐） | 状态 |
|---|---|---|---|
| `night` | 深夜 | Nightfall | 与 Daybreak 形成语义与词形对称，使用标准英文 |
| `day` | 晨曦 | Daybreak | 待确认浅色主题名称 |
| `system` | 跟随系统 | System | 推荐 |

### 10.2 动效类别

| Code | 中文名称 | English Name | 是否显示给访客 |
|---|---|---|---|
| `reveal` | 显影 | Reveal | 否 |
| `drift` | 漂移 | Drift | 否 |
| `focus` | 聚焦 | Focus | 否 |
| `crossing` | 穿行 | Crossing | 否 |
| `cursor-halo` | 光标光环 | Cursor Halo | 设置中可见 |
| `stardust-trail` | 星尘尾迹 | Stardust Trail | 设置中可见 |
| `light-ripple` | 光纹涟漪 | Light Ripple | 设置中可见 |
| `touch-glow` | 触控微光 | Touch Glow | 设置中可见 |

### 10.3 效果与可访问性设置

| Code | 中文 UI（推荐） | English UI（推荐） | 说明 |
|---|---|---|---|
| `visual-effects` | 视觉效果 | Visual Effects | 设置组 |
| `effects-auto` | 自动 | Auto | 默认，动态选择内部配置 |
| `effects-full` | 丰富 | Rich | 用户主动提高效果密度 |
| `effects-quiet` | 宁静 | Quiet | 保留材质和基本动画，减少持续效果 |
| `reduce-motion` | 减少动态 | Reduce Motion | 无障碍选项，优先级高于效果密度 |
| `skip-link` | 跳至正文 | Skip to content | 键盘聚焦时显示；所有公开内容页使用同一名称 |

内部值 `cinematic`、`balanced`、`core-art` 不直接展示给访客，避免出现“设备被判定为低配”的负面感受。

---

## 11. 音乐播放器

| Code | 中文 UI（推荐） | English UI（推荐） |
|---|---|---|
| `music-player` | 音乐 | Music |
| `play` | 播放 | Play |
| `pause` | 暂停 | Pause |
| `previous-track` | 上一首 | Previous |
| `next-track` | 下一首 | Next |
| `volume` | 音量 | Volume |
| `mute` | 静音 | Mute |
| `queue` | 播放队列 | Queue |
| `music-library` | 曲库 | Music Library |
| `suggested-for-this-room` | 本展厅推荐 | Suggested for this room |
| `no-tracks-yet` | 曲库仍在准备中 | The music library is still being curated. |

---

## 12. 联系与交流

| Code | 中文 UI（推荐） | English UI（推荐） |
|---|---|---|
| `contact` | 联系我 | Contact |
| `project-conversation` | 项目交流 | Project Conversation |
| `research-academic` | 研究与学术 | Research & Academic |
| `collaboration` | 合作 | Collaboration |
| `site-feedback` | 网站反馈 | Site Feedback |
| `personal-message` | 朋友来信 | Personal Message |
| `private-note` | 私密短笺 | Private Note |
| `full-message` | 完整来信 | Full Message |
| `email-address` | 邮箱 | Email Address |
| `message` | 内容 | Message |
| `send-message` | 发送 | Send Message |
| `message-received` | 来信已存入档案，我会通过邮箱回复。 | Your message has been archived. I will reply by email. |
| `privacy-note` | 你的邮箱只会用于回复本次来信。 | Your email will only be used to reply to this message. |

“来信已存入档案”是少量世界观文案；按钮仍使用清楚的“发送”，不使用“封存信件”等隐喻操作。

---

## 13. Archive Studio

| Code | 中文 UI（推荐） | English UI（推荐） |
|---|---|---|
| `archive-studio` | 档案工坊 | Archive Studio |
| `new-entry` | 新建内容 | New Entry |
| `edit-content` | 编辑内容 | Edit Content |
| `bilingual-editor` | 双语编辑 | Bilingual Editor |
| `preview` | 预览 | Preview |
| `asset-library` | 素材库 | Asset Library |
| `rights-register` | 版权台账 | Rights Register |
| `validate` | 检查 | Validate |
| `save-draft` | 保存草稿 | Save Draft |
| `commit-changes` | 记录版本 | Commit Changes |
| `publish` | 发布 | Publish |
| `publish-blocked` | 暂不能发布 | Publishing Blocked |
| `missing-translation` | 缺少对应译文 | Missing Translation |

“档案工坊”比“后台管理”更有沉浸感，但只用于私有工具；技术文档和目录仍使用 `studio`。

---

## 14. 错误与空状态

| Code | 中文 UI（推荐） | English UI（推荐） |
|---|---|---|
| `not-found` | 这份档案尚未被找到。 | This record could not be found. |
| `return-home` | 返回档案馆 | Return to the Archive |
| `no-results` | 没有找到相关内容。 | No related records were found. |
| `scene-load-failed` | 场景未能完整展开，内容仍可继续阅读。 | The scene could not fully unfold. The archive remains available. |
| `audio-unavailable` | 当前声音无法播放。 | This audio is currently unavailable. |
| `form-failed` | 来信未能送达，请稍后重试或使用邮箱。 | Your message could not be delivered. Please try again or use email. |

错误文案应诚实说明发生了什么，不用世界观语言掩盖故障。

---

## 15. 当前实施结论与后续确认

本轮已按用户修改实施：

- 一级中文导航：`档案 / 项目 / 写作 / 画廊 / 关于`；
- 二级中文导航：`总览 / 主题 / 研究 / 此刻 / 时间轴 / 书架 / 实验 / 联系 / 隐私 / 制作与权利 / 演化记录`；
- 写作分类：`技术 / 随笔 / 诗歌 / 笔记`，生活记录使用 `札记`；
- 内容状态：`未定稿 / 缓公开`；
- 主题：`深夜 / Nightfall` 与 `晨曦 / Daybreak`；
- 路由和开发命名继续使用英文。

仍建议后续确认：

1. 正式身份中文和人格化身份英文的最终表达；
2. `Archive Studio / 档案工坊` 是否作为编辑器正式名称；
3. 研究内容的权限层级与对申请方开放方式。

后续新增或改动的系统术语应先回填本表，再同步至 `src/i18n/ui.ts`。
