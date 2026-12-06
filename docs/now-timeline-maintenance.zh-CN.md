# Now 与 Timeline 维护指南

本文档约束 `/zh/now/`、`/en/now/`、`/zh/timeline/` 与 `/en/timeline/` 的内容维护。两处页面共享首页和主展厅确定的光标、粒子与光感玻璃体系，同时保留各自的空间基调。

## Now：近期状态

事实内容位于 `src/data/now.json`；`src/i18n/now.ts` 只保留页面界面文字与类型适配。中文和英文各包含：

- 页面说明与最后更新时间；
- `learning`、`building`、`reading` 三组信号；
- 每组中的具体条目、状态与可选项目链接。

更新要求：

1. 只保留近期仍真实发生的学习、开发与阅读方向；旧条目应转入 Timeline、项目页、Writing 或删除。
2. 每次改动同时更新 `updatedDisplay` 与机器可读的 `updatedIso`。
3. 中英文事实、数量、项目状态与链接保持一致；句式可以分别调整。
4. 不为了显得活跃而填写固定更新频率，也不虚构书目、进度或研究状态。
5. 站内链接只填写不含语言前缀的绝对路径，例如 `/projects/cursed-canvas/`。

Now 页尾固定提供私密短笺入口，指向 `/{lang}/contact/?topic=personal-message&mode=note`。该入口属于界面功能，不写入 `now.json`，也不公开展示访客提交。

### 使用 Archive Studio 更新

1. 启动本地 Archive Studio，在左侧“专用编辑工具”选择“此刻”。
2. 机器日期、中英文展示日期、三组状态及每条信号均使用结构化字段编辑。
3. 添加、删除与排序以一组中英文信号为单位执行；共享站内路径会同步到两种语言。
4. 停止输入约 1.2 秒后，未完成内容写入 `private/studio-drafts/now.json`。草稿允许暂时缺少字段，正式保存仍要求三组结构、双语数量、链接与公开文案全部通过检查。
5. “保存 Now”写入 `src/data/now.json`，覆盖前的版本进入 `private/studio-history`。保存后使用“正式预览”打开中英文 Now 页面。

仍可直接在 IDE 中维护 JSON；两种工作方式共享同一数据 Schema 与发布检查。

## Timeline：选择性的时间坐标

时间线事实位于 `src/data/timeline.json`。Profile 与独立 Timeline 页面都从该文件读取坐标；`src/i18n/profile.ts` 负责转换双语条目，`src/i18n/timeline.ts` 只保留页面标题、筛选名称与界面文字。

每个坐标包含：

- `period`：展示时间或时间范围；
- `title`：具体事件；
- `context`：学校、组织、项目或站点；
- `description`：可核对的职责、变化或结果；
- `category`：`site`、`projects`、`learning`、`roles` 之一；
- `href`：可选的相关站内页面，不含语言前缀。

新增坐标时按时间倒序排列。时间线只收录改变方法、方向、角色或网站版本的重要节点，不做逐日生活记录，不加入敏感个人位置、未公开合作或第三方隐私信息。

### 使用 Archive Studio 更新

1. 在“专用编辑工具”选择“时轴”。
2. 先维护记录跨度，再以一条中英文坐标为单位添加、删除或排序。
3. `id` 使用小写英文与连字符；`sortDate` 使用 `YYYY-MM`，列表保持倒序。
4. 分类只能是 `site`、`projects`、`learning` 或 `roles`；站内路径不包含语言前缀。
5. 未完成字段可写入 `private/studio-drafts/timeline.json`；正式保存会检查双语字段、排序、链接、公开文案和版本冲突，并将旧版本备份至 `private/studio-history`。

## 视觉与交互边界

- `Now` 使用水平信号线、缓慢漂移的信号点和分组面板；它不模拟实时在线状态。
- `Timeline` 桌面端使用双侧中轴，窄屏转为单列阅读路径。
- `Timeline` 桌面端提供“全景 / 详读”阅读尺度。“详读”为默认状态，保留说明和相关档案入口；“全景”只压缩节点间距并收起说明与入口，时间、分类、语境和标题不得缺失。
- 分类筛选与阅读尺度相互独立；切换尺度不得改变筛选结果、节点顺序或结构化事实。
- 窄屏始终使用“详读”，不显示尺度控件；桌面选择只在当前页面内保留，不写入 Cookie、Local Storage 或其他持久化位置。
- 可操作控件使用 `data-responsive-glass` 接入既定位置响应光效。
- 两页通过 `inner-page` 自动获得全站光标、拖尾、点击涟漪与主题适配。
- 新增局部设计时保留页面特色，不复制项目馆藏的青色方格或 Writing 的纸张纹理。
- 减少动态偏好下，尺度变化取消位移和尺寸补间，只保留即时状态切换。

## 发布检查

```bash
npm run check
npm run build
python3 tests/now_timeline_phase_c.py
```

公开文案同时遵守 `docs/public-copy-style-guide.zh-CN.md`。构建结束后还会检查最终 HTML，内部规则、占位说明和已知生成式套句不得进入访客页面。
