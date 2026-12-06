# Refactor Content Review

日期：2026-10-19。状态：全部待用户审核。本文件整理审阅对象与迁移建议，不将任何旧文案自动标记为已确认，也没有改写或发布旧内容。

审核时可在最后一列填写“保留原文 / 修改后保留 / 仅存档”，并注明需要改的事实或表达。一个条目的审核应包含中英文标题、摘要、正文、日期、角色、数据与素材说明；本表标题不是全文审阅的替代。正文可由链接打开。

## 首页、个人介绍与固定文案

这些内容散落在组件和数据文件里，制作器重构时应集中编辑。保留美术和交互不等于已经确认其中所有文字。

| 审阅对象 | 当前来源 | 建议处理 | 用户决定 |
| --- | --- | --- | --- |
| 开屏与主展厅文案、身份描述、段落与页尾文字 | [双语文字](../src/i18n/ui.ts)、[展厅组件](../src/components/ArchiveExperience.astro) | 逐项核对后迁入页面文案管理；保留已确认的视觉与交互 | 待确认 |
| Profile 介绍、经历、能力与个人信息 | [Profile 双语文字](../src/i18n/profile.ts)、[组件](../src/components/ProfileRoom.astro)、[时间轴数据](../src/data/timeline.json) | 核对事实与措辞，合并需要保留的个人经历 | 待确认 |
| 简历与下载文件 | [简历数据](../src/data/public-resume.json)、[生成脚本](../scripts/generate_public_resumes.py) | 数据与实际下载内容一并核对 | 待确认 |
| Projects 列表说明与固定项目数量 | [双语文字](../src/i18n/projects.ts)、[组件](../src/components/ProjectsRoom.astro) | 移除硬编码数量，核对剩余介绍文字 | 待确认 |
| Writing/Gallery 列表及合并名称 | [Writing 文字](../src/i18n/writing.ts)、[Gallery 文字](../src/i18n/gallery.ts) | 合并后使用一套经确认的名称和说明 | 待确认 |
| 其他栏目中的个人表述 | [研究](../src/i18n/research.ts)、[此刻数据](../src/data/now.json)、[主题](../src/data/topics.ts) | 只迁移用户决定保留的内容，不为填充页面改写新介绍 | 待确认 |
| 导航、设置与系统状态文字 | [共用文字](../src/i18n/ui.ts)、[顶栏](../src/components/SiteHeader.astro)、[原入口表](../src/data/control-routes.ts) | 依据四个主要入口同步整理；发布时列出差异 | 待确认 |
| 既有站点与素材说明 | [隐私文字](../src/i18n/privacy.ts)、[制作说明](../src/i18n/colophon.ts)、[素材台账](../src/data/rights-register.json) | 根据新版实际功能核对，并安排到保留页面或页尾适当位置 | 待确认 |

## 项目与内容记录

共 26 组中英记录、52 个源文件。这里的“当前公开”沿用本机内容规则与前轮构建清单，不表示已经核对线上版本。每组均保留原文件来源；退出公开页面规划不等于删除源文件。

| 类别 | 原标题 | 源文件 | 当前状态 | 迁移建议 | 用户决定 |
| --- | --- | --- | --- | --- | --- |
| projects | 自闭症儿童互动音乐盒 | [ZH](../src/content/projects/zh/autism-music-box.md) · [EN](../src/content/projects/en/autism-music-box.md) | 当前公开 | 保留为项目；正文与成果数据重新审核 | 待确认 |
| projects | 儿童购物教学 | [ZH](../src/content/projects/zh/children-shopping-instruction.md) · [EN](../src/content/projects/en/children-shopping-instruction.md) | 当前公开 | 保留为项目；正文与成果数据重新审核 | 待确认 |
| projects | 社区医院体检登记系统 | [ZH](../src/content/projects/zh/community-clinic-registration.md) · [EN](../src/content/projects/en/community-clinic-registration.md) | 当前公开 | 保留为项目；正文与成果数据重新审核 | 待确认 |
| projects | 被诅咒的画布 | [ZH](../src/content/projects/zh/cursed-canvas.md) · [EN](../src/content/projects/en/cursed-canvas.md) | 当前公开 | 保留为项目；正文与成果数据重新审核 | 待确认 |
| projects | 抑郁症沟通培训 | [ZH](../src/content/projects/zh/depression-communication-training.md) · [EN](../src/content/projects/en/depression-communication-training.md) | 当前公开 | 保留为项目；正文与成果数据重新审核 | 待确认 |
| projects | Dive Into Web | [ZH](../src/content/projects/zh/dive-into-web.md) · [EN](../src/content/projects/en/dive-into-web.md) | 当前公开 | 保留为项目；正文与成果数据重新审核 | 待确认 |
| projects | 库存管理系统 | [ZH](../src/content/projects/zh/inventory-system.md) · [EN](../src/content/projects/en/inventory-system.md) | 当前公开 | 保留为项目；正文与成果数据重新审核 | 待确认 |
| projects | 光语伴读 | [ZH](../src/content/projects/zh/lumiread.md) · [EN](../src/content/projects/en/lumiread.md) | 当前公开 | 保留为项目；正文与成果数据重新审核 | 待确认 |
| writing | 互动文章系统验证记录 | [ZH](../src/content/writing/zh/interactive-writing-system-check.mdx) · [EN](../src/content/writing/en/interactive-writing-system-check.mdx) | 非公开 | 系统验证资料保留为测试/存档，不迁入公开 Posts | 待确认 |
| writing | 笔记关系系统验证甲 | [ZH](../src/content/writing/zh/note-network-alpha-system-check.md) · [EN](../src/content/writing/en/note-network-alpha-system-check.md) | 非公开 | 系统验证资料保留为测试/存档，不迁入公开 Posts | 待确认 |
| writing | 笔记关系系统验证乙 | [ZH](../src/content/writing/zh/note-network-beta-system-check.md) · [EN](../src/content/writing/en/note-network-beta-system-check.md) | 非公开 | 系统验证资料保留为测试/存档，不迁入公开 Posts | 待确认 |
| writing | Writing 内容系统验证记录 | [ZH](../src/content/writing/zh/writing-system-check.md) · [EN](../src/content/writing/en/writing-system-check.md) | 非公开 | 系统验证资料保留为测试/存档，不迁入公开 Posts | 待确认 |
| gallery | 画廊系统检查 | [ZH](../src/content/gallery/zh/gallery-system-check.md) · [EN](../src/content/gallery/en/gallery-system-check.md) | 非公开 | 系统验证资料保留为测试/存档，不迁入公开 Posts | 待确认 |
| lab | 缓动观测台 | [ZH](../src/content/lab/zh/easing-observatory.md) · [EN](../src/content/lab/en/easing-observatory.md) | 当前公开 | 保留原始实验；是否作为项目或 Posts 发布由用户决定 | 待确认 |
| library | 书架系统检查 | [ZH](../src/content/library/zh/library-system-check.md) · [EN](../src/content/library/en/library-system-check.md) | 非公开 | 退出栏目；保留非公开验证资料 | 待确认 |
| changelog | 总览、搜索与二级展厅完成 | [ZH](../src/content/changelog/zh/archive-discovery.md) · [EN](../src/content/changelog/en/archive-discovery.md) | 当前公开 | 保留为项目历史；不继续作为独立公开栏目 | 待确认 |
| changelog | 项目馆藏与个人档案上线 | [ZH](../src/content/changelog/zh/content-archive.md) · [EN](../src/content/changelog/en/content-archive.md) | 当前公开 | 保留为项目历史；不继续作为独立公开栏目 | 待确认 |
| changelog | 全局命令面板接入公开档案 | [ZH](../src/content/changelog/zh/global-command-palette.md) · [EN](../src/content/changelog/en/global-command-palette.md) | 当前公开 | 保留为项目历史；不继续作为独立公开栏目 | 待确认 |
| changelog | 知识星图加入主题索引 | [ZH](../src/content/changelog/zh/knowledge-constellation.md) · [EN](../src/content/changelog/en/knowledge-constellation.md) | 当前公开 | 保留为项目历史；不继续作为独立公开栏目 | 待确认 |
| changelog | 本地双语编辑流程建立 | [ZH](../src/content/changelog/zh/local-editorial-workflow.md) · [EN](../src/content/changelog/en/local-editorial-workflow.md) | 当前公开 | 保留为项目历史；不继续作为独立公开栏目 | 待确认 |
| changelog | 笔记引用与关联记录上线 | [ZH](../src/content/changelog/zh/note-relations-sources.md) · [EN](../src/content/changelog/en/note-relations-sources.md) | 当前公开 | 保留为项目历史；不继续作为独立公开栏目 | 待确认 |
| changelog | 联系、隐私与匿名统计底座完成 | [ZH](../src/content/changelog/zh/private-services.md) · [EN](../src/content/changelog/en/private-services.md) | 当前公开 | 保留为项目历史；不继续作为独立公开栏目 | 待确认 |
| changelog | 制作说明与公开资产台账上线 | [ZH](../src/content/changelog/zh/rights-register.md) · [EN](../src/content/changelog/en/rights-register.md) | 当前公开 | 保留为项目历史；不继续作为独立公开栏目 | 待确认 |
| changelog | 主题索引与内容反向入口上线 | [ZH](../src/content/changelog/zh/topic-relations.md) · [EN](../src/content/changelog/en/topic-relations.md) | 当前公开 | 保留为项目历史；不继续作为独立公开栏目 | 待确认 |
| changelog | 视觉原型确立 | [ZH](../src/content/changelog/zh/visual-prototype.md) · [EN](../src/content/changelog/en/visual-prototype.md) | 当前公开 | 保留为项目历史；不继续作为独立公开栏目 | 待确认 |
| changelog | 写作笔记状态与公开修订记录上线 | [ZH](../src/content/changelog/zh/writing-revision-history.md) · [EN](../src/content/changelog/en/writing-revision-history.md) | 当前公开 | 保留为项目历史；不继续作为独立公开栏目 | 待确认 |

## 迁移时的检查

- 所有旧记录在迁移清单中有去向，保留稳定标识与中英文配对；私有和测试记录保持非公开。
- 用户确认前，新增介绍、译文和重新组织的旧内容只进入草稿及本机预览。
- 草稿素材单独存放；内容不公开时，其上传素材也不能随 `public/` 进入正式产物。
- 已公开项目若迁移后保留，逐项检查旧详情链接、素材与双语跳转；没有等价内容的旧栏目不盲目重定向。
- 每轮确认应记录所审版本，后续修改重新进入待审；不得把“当前公开”批量改写为“用户已确认”。

来源：[原内容清单](../log/review-2026-10-19/content-inventory.json)。本表是迁移与审阅清单，不改变原文件的公开状态。
