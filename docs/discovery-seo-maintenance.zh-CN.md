# SEO、RSS、sitemap 与 404 维护指南

## 页面元数据

所有正式页面通过 `BaseLayout.astro` 输出：

- 独立 `title` 与 `description`；
- canonical；
- 中英文 `hreflang` 与 `x-default`；
- Open Graph 与 X / Twitter 分享字段；
- 当前语言的 RSS 地址；
- WebSite、Person 与 WebPage JSON-LD。

项目详情使用 `CreativeWork`，文章详情使用 `BlogPosting`，画廊详情使用 `CreativeWork`。翻译后的 slug 不一致时，详情页必须把已经解析的 `alternatePath` 同时传给 BaseLayout，避免 `hreflang` 指向错误地址。

搜索页使用 `noindex, follow`，因为它与总览共享主要记录；404 使用 `noindex, follow`。其余公开页面默认 `index, follow`。

## 社交分享图

默认图片为 `public/og.png`，尺寸 1731 × 909。图像为本站原创生成素材，只包含 Stefan Pao、The Nocturnal Archive、深夜档案馆与既定星轨/档案视觉语言。

替换分享图时：

1. 保持接近 1.91:1 的横向比例；
2. 在小尺寸预览中确认姓名仍清晰；
3. 不使用未授权参考图或第三方艺术作品；
4. 同步修改 BaseLayout 中的宽高；
5. 检查中文、英文和姓名拼写。

## RSS

公开订阅地址：

- `/feed.xml`：默认中文订阅；
- `/zh/feed.xml`：中文；
- `/en/feed.xml`：英文。

RSS 使用全站档案的同一公开聚合结果，包含项目、已发布写作、公开画廊、公开书架和网站演化记录。Draft、Controlled、Private 与无公开权利的内容不会进入订阅。

每条记录包含标题、详情地址、摘要、类型和记录日期。Feed 不包含访客输入、搜索词或统计信息。

## 全局命令面板与随机漫游

顶栏 Control 中的“搜索”是全站可见入口。链接始终保留 `/{lang}/search/` 原生地址；脚本可运行时在当前页面打开命令面板，脚本不可用时直接进入完整搜索页。`Command/Ctrl + K` 与未处于输入状态时的 `/` 可以打开同一面板，但快捷键不替代可见入口。

命令面板第一次被悬停、聚焦或打开时，按当前语言读取同源静态文件 `/{lang}/command-index.json`。索引只包含公开档案，不请求第三方服务，也不嵌入访客数据。面板最多显示八条结果；需要类型筛选、排序或完整结果时进入搜索页。

键盘操作保持一致：

- `↑`、`↓` 在当前结果中移动；
- `Enter` 打开选中记录；
- `Escape` 关闭面板；
- `Tab` 在打开的面板内循环焦点，关闭后回到原入口。

“随机漫游”从当前语言的公开记录中选择目标；记录数允许时避开当前地址。移动端复用同一份结果与操作结构，仅改变为底部抽屉布局。

匿名统计只记录检索是否命中，不上传原始关键词。维护索引时保留同源地址、公开内容过滤、短时缓存和语言隔离，并通过构建与 `tests/command_palette_phase.py` 验证。

## Sitemap 与 robots

`/sitemap.xml` 在构建时生成，包含双语正式页面和公开详情页。以下内容不进入 sitemap：

- 根路径语言跳转页；
- 搜索页；
- 404；
- Draft、Controlled 与 Private 内容；
- RSS 文件。

`/robots.txt` 允许抓取公开页面，阻止 `/api/`、`/private/` 与 `/admin/`，并声明 sitemap 地址。

## 404

404 采用“未被收录的星图”概念，提供：

- 搜索；
- 返回档案；
- 随机漫游；
- 网站反馈。

页面优先读取访客保存的语言；没有记录时根据浏览器语言选择中文或英文目标。所有核心操作均为原生链接或按钮，装饰层不阻止立即离开页面。

## 发布检查

```bash
npm run check
npm run build
python3 tests/discovery_seo_phase.py
```

正式域名变化时同步修改 `astro.config.mjs` 中的 `site`，随后重新构建 sitemap、RSS、canonical 与 JSON-LD。
