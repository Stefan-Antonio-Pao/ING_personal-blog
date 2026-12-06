# Changelog 内容维护指南

## 目录与用途

网站演化记录位于：

```text
src/content/changelog/
├── zh/
└── en/
```

同一条记录的中英文文件共享 `translationKey`。公开页面只读取 `publicationStatus: published`、`disclosure: public` 且拥有另一语言版本的记录。

Changelog 面向想了解最近变化的回访者。它记录已经完成、可以在当前站点核对的结构、内容、体验和服务变化，不代替 `log/` 中面向开发维护的详细记录。

## 字段

- `slug`：页面锚点，公开后保持稳定；
- `milestone`：简短记录编号，例如 `M05`；
- `title` 与 `summary`：具体说明完成了什么；
- `stage`：`foundation / experience / content / services / release`；
- `recordedAt`：完成日期；
- `highlights`：一到数条可以核对的主要变化；
- `related`：相关公开页面，使用带语言前缀的站内绝对路径；
- `order`：同一天内的显示顺序，数值较大者优先；
- `publicationStatus` 与 `disclosure`：发布与公开状态。

Markdown 正文用于补充一段简短背景。长篇实现过程、调试输出、服务器配置与内部判断继续保存在 `log/` 或私有运维文档。

## 发布规则

1. 只记录已经完成的变化，不写预计上线时间或尚未实现的承诺。
2. 中英文共享日期、阶段、事实、链接与条目数量。
3. 不从 `log/` 自动发布原文；每条公开记录都需要人工整理，删除密钥、服务器路径、未公开研究与第三方隐私。
4. 遵守 `docs/public-copy-style-guide.zh-CN.md`，使用页面、功能、数量、日期与结果等事实锚点。
5. 公开记录会进入 Changelog、总览、搜索与 RSS；摘要应能够脱离页面单独阅读。
6. 修改已公开条目的 `slug` 时需要同时处理旧链接，不直接制造失效锚点。

## 页面与交互

- 页面支持按底座、体验、内容、服务与发布阶段筛选；筛选状态写入 `?stage=`。
- 每条记录拥有稳定锚点；从搜索、总览或 RSS 进入时可直接定位并展开正文。
- 页面使用全站光标、粒子、Room Header 与光感玻璃，同时保留“时间显影带”的琥珀、蓝灰和胶片刻度基调。
- 手机端使用单列时间轴和两列筛选；减少动态环境取消局部过渡，不删除层级、材质和颜色。

## 检查

```bash
npm run check
npm run build
python3 tests/changelog_phase.py
```

构建检查同时覆盖双语内容 Schema、内部链接、公开文案、RSS、sitemap 与发布体积。
