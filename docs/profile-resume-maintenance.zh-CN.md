# Profile 与公开简历维护指南

Profile 页面和中英文通用简历共享同一组已核对事实，但采用不同的展示密度：网页用于快速浏览与继续探索，PDF 用于下载、转发和打印。

本页记录旧站双页 PDF 的生成流程。新版站点的单页简历、中英文对照编辑和肖像选择，请见[内容工作台使用说明](../site-next/studio/README.md)。

## 文件位置

```text
src/i18n/profile.ts                     Profile 中英文界面文字
src/data/public-resume.json             双语公开简历结构化内容
scripts/generate_public_resumes.py       PDF 生成器
output/pdf/                              可独立检查的最终 PDF
public/downloads/resume/                 网站下载文件
```

## 更新步骤

1. 在 `src/data/public-resume.json` 中同步更新中文与英文事实。
2. 同时检查 `src/i18n/profile.ts` 中的概要、时间线与能力证据，避免网页和简历互相矛盾。
3. “AI in Education”当前以“儿童购物教学”为项目证据，链接到 `/projects/children-shopping-instruction/`；调整方向说明时必须同时核对该项目中已经公开的学习路径与功能。
3. 首次使用时安装 `scripts/requirements.txt` 中的依赖。
4. 执行 `npm run generate:resumes`，生成器会同时更新 `output/pdf/` 与网站下载目录。
5. 将两份 PDF 的每一页渲染成图片，检查文字、分页、页眉、页脚与中文字体。
6. 执行 `npm run check`、`npm run build`，再运行 `tests/profile_phase_c.py`。

## 公开信息边界

- 只使用 Stefan Pao、公开邮箱、GitHub 与网站域名。
- 不加入电话、详细住址、身份证明、家庭成员信息或未公开研究材料。
- GPA、竞赛、项目状态和时间必须能由现有记录核对。
- 针对岗位或院校的定制版本不放入公开下载目录。
- 页面不解释后台的信息筛选规则；需要省略的内容直接不进入公开数据源。

## 版式要求

- 中英文均为 A4、两页，页码固定为 `01 / 02` 与 `02 / 02`。
- 第一页使用深色档案页眉；姓名、身份与公开联系信息必须全部位于深色区域内并保持可读。
- 第二页延续相同页脚与细线系统，不使用游戏化等级、战力或稀有度表达。
- 每次修改 PDF 生成器后必须重新渲染并目视检查，不能只依赖文本提取。
