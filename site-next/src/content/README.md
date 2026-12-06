# 网站内容

## 网站文案

`page-copy.json` 保存站名、导航、页面文案和无障碍文字，`page-copy-groups.json` 决定在制作器中的分组。中英文使用相同的字段。编辑结果计数时请保留 `{count}`，编辑首页链接的无障碍名称时请保留 `{name}`。

## 项目

`projects-data.json` 按 `zh`、`en` 保存双语项目。制作器可以在候选构建里用同样格式写入 `studio-projects.json`。更新时在两份记录里保留相同的 `translationKey`、`slug`、分类、进度与排序。项目卡片显示 `teaser`，详情页用 `summary` 和各小节展开。小节 ID 沿用旧站，已有的深链接可以直接定位。需要公开的项目使用 `publicationStatus: 'published'` 和 `disclosure: 'public'`。

现有项目图标沿用重绘图。新项目可上传 `icon`，也可使用从标题生成的字标。儿童购物教学详情保留实际课程截图。首页的精选项目和精选内容由工作台页面布局指定，按所选顺序展示已公开的条目。

## 发布笔记

把审阅完成的中英文 Markdown 分别放入 `notes/zh/` 与 `notes/en/`。两份文件使用相同的英文链式文件名和扩展名 `.md`。例如 `reading-notes.md` 的 `slug` 为 `reading-notes`。以这段 frontmatter 为起点，替换成实际文章的信息。

```yaml
---
language: zh
translationKey: reading-notes
slug: reading-notes
title: 填写文章标题
summary: 填写列表和分享页使用的摘要
kind: article
publicationStatus: published
disclosure: public
publishedAt: "2026-11-28"
---
```

英文文件使用 `language: en`。文章正文跟在 frontmatter 后，用二级标题分节，页面会自动生成目录。更新已有笔记时可以补充 `updatedAt`。日期使用带引号的 `YYYY-MM-DD`。

诗歌或歌词可以在 frontmatter 中设置 `preserveLineBreaks: true`。段落中的单次换行会显示成换行，空行继续分段。中英文可分别设置。

媒体笔记使用 `kind: media`。图片填在 `image`，包含 `src`、`alt`、`width` 和 `height`。音频和视频填在 `media`，包含 `src` 与 MIME 类型 `type`，例如 `audio/mpeg`。公开的图片和媒体放入网站的 `public/images/` 或 `public/media/`，页面地址从 `/images/` 或 `/media/` 开始。

待审阅的文件和原始素材保存在本地编辑目录。构建时会检查已发布记录的双语配对与素材路径格式。当前两种语言的公开笔记列表均为空。
