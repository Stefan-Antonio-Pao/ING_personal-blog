# 深夜档案馆 · The Nocturnal Archive

这是从 v4 审阅稿实现的双语 Astro 静态站。首页、项目、笔记和关于页在构建时生成 HTML。主题、玻璃和筛选交互各自独立，关闭 JavaScript 后仍可阅读和导航。

## 在本机运行

本机候选使用 Node 25.8.2、Astro 7.1.1 与项目的依赖锁文件。在 `site-next/` 中运行：

```sh
npm ci
npm run check
npm run build
npm run preview -- --host 127.0.0.1 --port 8796
```

[中文首页](http://127.0.0.1:8796/zh/) · [英文首页](http://127.0.0.1:8796/en/) · [项目](http://127.0.0.1:8796/zh/projects/) · [关于](http://127.0.0.1:8796/zh/profile/)

首次访问跟随系统深浅主题，默认使用液态玻璃。右上角菜单显示当前主题与玻璃样式，也可以在这里切换至磨砂玻璃或更换语言。主题与玻璃选择保存在当前浏览器。地址可用 `?theme=light&glass=liquid` 固定审阅样式。

## 编辑与发布

- 在 `site-next/` 运行 `npm run studio`，打开[新版内容工作台](http://127.0.0.1:8798/)。日常维护在这里完成。 [工作台使用说明](studio/README.md)
- 项目、Markdown 和公开素材的文件结构见[内容说明](src/content/README.md)。
- `npm run check:release` 核对已构建产物。`npm run release` 可独立检查代码树的静态构建。使用工作台确认和发布其中的本机草稿。 [部署与回滚说明](deploy/README.md)

[设计审阅稿与计划书](../docs/redesign-2026-11-28/index.html)
