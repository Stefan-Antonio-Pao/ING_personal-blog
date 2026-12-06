---
language: zh
translationKey: local-editorial-workflow
slug: local-editorial-workflow
milestone: M06
title: 本地双语编辑流程建立
summary: 项目、写作等 Markdown 内容现在可以在本地工具中并排编辑中英文，并在写回前预览与检查。
stage: services
recordedAt: 2026-07-23
highlights:
  - 中英文内容按 translationKey 成组呈现，并支持模板新建与搜索。
  - 工作草稿与旧版本保存在本机私有目录，正式内容继续写回 Markdown。
  - 双语保存统一检查版本冲突，保存后仍可运行全站内容与构建检查。
topics: [software-systems, web-development]
related:
  - label: 浏览全部项目
    href: /zh/projects/
  - label: 进入写作空间
    href: /zh/writing/
publicationStatus: published
disclosure: public
order: 6
---

这次更新建立了本地双语内容编辑流程。项目、写作、画廊、书架与实验记录都从现有 Markdown 读取；保存后仍由同一套内容 Schema 和发布检查处理。

编辑界面提供 Markdown 预览、自动草稿、版本冲突检测与历史备份。中文和英文在一次保存中共同接受修订检查，避免只更新其中一份。
