# Stefan Pao · Personal Archive

`stefanpao.com` 新版个人网站。当前版本已经完成“深夜时空档案馆”的首页与主档案厅视觉原型，并开始接入可长期维护的双语内容系统；项目馆藏已从占位页升级为 Markdown 驱动的公开展厅与详情页。

## 本地运行

需要 Node.js 22.12 或更高版本。

```bash
npm install
npm run dev
```

默认访问 `http://localhost:4321/`。根路径会依据浏览器语言或本地语言偏好跳转到 `/zh/` 或 `/en/`，不使用 Cookie。

## 检查与构建

```bash
npm run check
npm run check:release
npm run check:performance
npm run preview
```

`check:release` 会先生成生产构建，再对全部中英文公开路由执行 axe/WCAG 与 320px 重排检查；静态构建产物位于 `dist/`。腾讯云单节点首发、私有服务、Nginx、systemd、回滚与上线验收见 [`docs/production-deployment.zh-CN.md`](docs/production-deployment.zh-CN.md)。仓库只提供不含密钥的部署模板，不会自动连接或修改生产服务器。

性能架构、页面资源预算、动画休眠与复测方式见 [`docs/performance-maintenance.zh-CN.md`](docs/performance-maintenance.zh-CN.md)。`check:performance` 自动启动临时本机静态服务器，执行三内核生命周期回归和三轮性能采样；需要现有 `.venv` 的 Playwright 与浏览器运行时。

## 当前范围

- Astro 静态站点与完整中英路由；
- 每次进入首页出现的真实加载与标题场景；
- 深夜 / 晨曦 / 跟随系统主题；
- 桌面端逐屏吸附、移动端自然滚动；
- 本地打包的艺术标题字体与 OriginOS 风格光感玻璃实验；
- 黑洞式“被诅咒的画布”抽象图饰；
- 自动 / 丰富 / 静谧动效质量及本地性能自适应；
- 全站动态粒子、程序化黑洞涡流、光标轨迹、触控反馈和移动端导航；
- 项目、公益、人本、写作、诗与“此刻”的首页展陈；
- 音乐播放器接口与无曲库空状态；
- 8 个真实项目的中英文 Markdown 档案、分类筛选、公开披露字段与独立直链；
- 搜索、总览、研究、此刻、时轴、书架、实验、联系、隐私与制作说明等双语二级空间；
- 公开资产权利台账与构建期文件校验。
- Markdown 驱动的双语 Changelog，并接入总览、搜索与 RSS。

## 内容维护

项目内容位于 `src/content/projects/<lang>/`，新增内容前请阅读 `docs/content-authoring-guide.zh-CN.md`。可复制的中英文模板位于 `docs/templates/`。

## 内容与版权边界

当前视觉全部由 HTML、CSS 和 Canvas 原生生成，没有加入访谈中的未授权参考图，也没有加载第三方艺术作品。未来资产应只进入拥有发布权的原创或授权素材。

公开文件登记、依赖许可证与 Colophon 维护方式见 `docs/colophon-rights-maintenance.zh-CN.md`。

## 新版内容工作台

在项目根目录执行 `npm run studio`，然后打开[内容工作台](http://127.0.0.1:8798/)。首次安装新版依赖用 `npm ci --prefix site-next`。编辑、预览和服务器同步的步骤见[新版工作台说明](site-next/studio/README.md)。

## 旧版 Archive Studio

`studio/` 提供与公开站分离的 React 双语编辑工具。它只监听本机地址，继续把内容保存为 Markdown/YAML，并在私有目录保留自动草稿与历史版本。

当前 Studio 已支持结构化字段、字段级双语完整度、Now 专用双语编辑与自动草稿、只读 Git 版本差异、真实 Astro 构建预览，以及 Gallery 图片的本地裁切、响应式 WebP 衍生、双语替代文本和版权台账事务写入。

```bash
npm install --prefix studio
npm run studio:dev
```

详细边界、工作流与检查方式见 [`docs/archive-studio-local-guide.zh-CN.md`](docs/archive-studio-local-guide.zh-CN.md)。

术语基线见 `docs/website-redesign-terminology-review.zh-CN.md`，完整设计规格见 `docs/website-redesign-design-brief-v2.zh-CN.md`。
