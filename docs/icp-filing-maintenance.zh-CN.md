# ICP 备案号悬挂维护指南

## 当前登记

- 网站域名：`stefanpao.com`；
- 服务备案号：`沪ICP备2026034980号-1`；
- 查询地址：`https://beian.miit.gov.cn/`；
- 公开位置：首页标题场景底部中央、首页末屏底部中央，以及所有中英文子页面的页面底部。

备案号保持通信管理局下发的原始中文格式，中英文页面显示同一个编号。中文页面使用 `ICP 备案号：沪ICP备2026034980号-1`，英文页面使用 `ICP Filing: 沪ICP备2026034980号-1`。备案号链接在新标签页打开工信部备案管理系统首页。

## 实现位置

- `src/components/IcpFiling.astro` 保存唯一的备案号、查询地址与双语无障碍名称；
- `src/components/ArchiveExperience.astro` 将共享组件放入首页标题场景底部中央和末屏中央法律信息列；
- `src/layouts/BaseLayout.astro` 为全部双语子页面追加共享备案页脚；
- `src/styles/site-legal.css` 维护独立页脚与备案链接的主题、移动端、键盘焦点和打印样式；
- `tests/icp_filing_display.py` 检查源码接入与正式构建结果。

修改备案号时只更新 `IcpFiling.astro` 中的 `filingNumber`。不得在页面组件、翻译文件或内容文件中另存一份编号。

## 腾讯云要求

腾讯云《备案号悬挂说明》要求，非广东备案的网站在网页底部展示服务备案号，并链接至工信部备案官网首页。主域名与 `www` 域名均应能够访问，并在网站底部显示备案号。

- 备案号悬挂说明：`https://cloud.tencent.com/document/product/243/61412`
- 工信部备案管理系统：`https://beian.miit.gov.cn/`

## 公安联网备案

公安联网备案是 ICP 备案后的独立流程。审核通过后，应使用全国互联网安全管理平台提供的备案号、HTML 代码与图标，将公安联网备案信息加入同一底部法律信息区。当前仓库没有登记公安备案号，因此公开页面只显示已经取得的 ICP 服务备案号。

## 发布检查

```bash
npm run check
npm run build
python3 tests/icp_filing_display.py
python3 /Users/stefan_pao/.codex/skills/webapp-testing/scripts/with_server.py --server "python3 -m http.server 4173 --directory dist" --port 4173 -- .venv/bin/python tests/icp_filing_runtime.py
```

检查范围包括：

1. 备案号只在共享组件中维护；
2. 链接准确指向工信部备案管理系统首页；
3. 中英文首页各显示两次备案号，标题场景和末屏各一次；
4. 所有中英文子页面各显示一次备案号；
5. 首页标题场景和末屏备案信息均水平居中，且不遮挡标题场景按钮与底部状态；
6. 中文与英文页面分别显示对应前缀，字号和对比度足以辨认；
7. 移动端、键盘焦点、减少动态和打印样式保持可用。
