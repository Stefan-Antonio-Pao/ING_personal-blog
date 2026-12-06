# Colophon 与公开资产台账维护指南

## 作用

双语页面位于 `/zh/colophon/` 与 `/en/colophon/`，用于呈现站点构成、字体、开源依赖、公开资产和引用方式。页面只陈述当前版本可以核对的事实，不加入开发承诺、内部审批过程或内容删减说明。

权利事实来源是 `src/data/rights-register.json`。页面与发布检查读取同一份数据，避免说明文字和公开文件长期分离。

## 公开资产登记

`publicAssets` 必须覆盖 `public/` 中的每一个文件。每条记录包含：

- `path`：以 `/` 开头的公开地址；
- `sha256`：当前文件的 SHA-256；
- `kind`：资产类别；
- `rights`：`self-created`、`generated-for-site` 或 `licensed`；
- 中英文 `title` 与 `use`；
- `creator`。

新增、替换或重新生成文件后：

1. 确认文件适合公开，原始高分辨率素材、无损音频与未公开研究材料不得放入 `public/`；
2. 计算新文件的 SHA-256；
3. 新增或更新 `rights-register.json`；
4. 检查页面中的名称、用途和权利状态；
5. 执行发布检查。

校验值用于发现未登记的替换，不是 DRM，也不妨碍访客正常访问公开文件。

## 第三方依赖

`thirdParty` 记录公开页面直接使用并适合向访客说明的构建工具与字体。每条记录包含名称、当前版本、许可证、HTTPS 官方地址和中英文用途。

升级 Astro、TypeScript 或字体包时，同步更新版本与许可证。系统备用字体由访客操作系统提供，不随网站分发，因此不登记为公开文件。

## Gallery 与后续素材

Gallery 的内容记录仍以 `rights` 字段控制公开资格。`reference-only` 不得以 `public` 发布，也不得把参考图复制到 `public/`。未来加入摄影、手稿、绘画或声音时，需要同时满足：

- 内容集合中的权利字段、替代文本和公开状态有效；
- 文件出现在公开资产台账；
- 中英文页面使用相同的权利事实；
- 页面没有把“素材保护”描述成无法下载或无法保存。

## 公开文案

Colophon 可以说明版权、许可证与引用方法，但仍遵守 `docs/public-copy-style-guide.zh-CN.md`：

- 使用具体文件、版本、作者、用途与许可证；
- 不向访客解释后台如何筛选或隐藏内容；
- 不使用生成式宣传句、品质承诺或占位文字；
- 不声明无法从技术上实现的资产保护。

## 检查

```bash
npm run check:assets
npm run check
npm run build
python3 tests/colophon_rights_phase.py
```

`npm run check`、构建前和构建后都会执行公开资产检查。未登记文件、缺失文件、校验值变化、不完整的双语字段或不受支持的权利状态都会阻止发布。
