# 性能维护与验收

最后更新：2026-09-05

## 页面资源边界

网站继续由 Astro 生成静态 HTML，不增加全站 SPA 水合层。内容、直链与无 JavaScript 阅读是底座；粒子、光标、漩涡和玻璃光感属于增强层。

- `src/styles/global.css` 保留主题令牌、重置、通用操作、共享装饰和兼容规则。
- `home-experience.css` 由 `ArchiveExperience.astro` 引入，负责首页与主展厅。
- `projects.css`、`writing.css` 分别由列表组件与对应详情模板引入；`profile.css` 由个人档案组件引入。包括各自的响应式和打印规则，不再经 `BaseLayout` 全站加载。
- 其余展厅继续持有自己的样式文件，`room-system.css` 继续负责统一可读性和空间尺度。新增专属规则时不要重新塞回全局文件。
- 标题字体保留原有 400 正体、400 斜体、500 正体三个字面，只分发 WOFF2。仅首页预加载首屏确实使用的 500 正体；普通展厅不预加载未使用的标题字面。
- 画廊的响应式图片、明确尺寸、首图优先级、其余图片懒加载与音频非自动播放策略继续有效。社交分享图片不属于页面首屏请求，不为它增加 preload。
- 搜索命令面板与内容链接预览通过 `content-index.ts` 共享同一语言索引的请求、解析和校验结果。首次实际使用才下载，原生链接与完整搜索页仍可直接访问。

## 加载与失败恢复

子展厅的加载层在页面结构与阻塞样式就绪后退出。`critical-ready.ts` 最多给标题字体 250ms 额外等待，不再依赖整页 `window.load`、所有非懒加载图片或 720ms 最短展示时间。页面正文不会为了展示装饰性进度而延迟。

首页也使用同样的字体等待上限，然后保留原有开场和“进入档案”交互。子展厅还有头部内联 1500ms 兜底：即使加载增强模块下载受阻，静态正文仍会解除遮挡。正常模块完成时清理兜底计时器。无 JavaScript 时继续直接显示正文。

250ms 是模块执行后的字体等待上限，1500ms 是头部兜底脚本执行后的等待上限，都不包含 DNS、服务器响应和阻塞 CSS 下载时间，不能解读为所有网络环境下的整页加载承诺。

## 动画运行边界

- `render-scheduler.ts` 为装饰渲染器维护一个 `requestAnimationFrame` 队列。只有失效或仍在运动的场景继续请求帧。
- 首页和子展厅复用 `cursor-renderer.ts`。拖尾、点击波纹消退且视差收敛后休眠，静止圆环保留最后一帧；移动、悬停、主题改变、调整窗口时重新绘制。
- Canvas 的 CSS 显示尺寸与视口保持 1:1，位图单独按原有 DPR 上限缩放。不能恢复使用 Canvas 固有尺寸充当 CSS 显示尺寸。
- 宁静模式及系统减少动态下的粒子绘制静态帧；主题与窗口变化会刷新静态帧。移动端 Auto 的动态粒子最多约 30 帧/秒，位移按经过的时间计算，Rich 保留更高的数量与清晰度。
- 粒子光晕缓存为小型离屏画布；漩涡每条路径只计算一次，再复用于光晕和细线两次描边。
- 漩涡只有在主展厅已进入、且其 Canvas 与视口相交时运行。离开视口后暂停，再进入时恢复；可见时继续保留各档原有的缓慢旋转。
- 页面进入后台或触发 `pagehide` 时停止渲染调度；`pageshow` 时恢复，兼容浏览器前进后退缓存。隐藏文档、离屏装饰和未进入的首页场景也暂停 CSS 动画。
- 玻璃光感使用委托事件，把同一帧内的多个指针事件合并，先完成全部几何读取，再写入样式，避免嵌套按钮与顶栏交替读写布局。
- 光标光晕通过 `transform` 移动，避免每次移动都更新 `left/top` 布局属性。

新增持久动画应使用已有调度器，并明确“何时停止、何时恢复”。用户主动触发的翻页、焦点管理和有限实验动画继续由各自交互负责，不能为了休眠丢失事件或键盘操作。

## 构建预算

`npm run build` 自动运行 `check:budget`。除全站产物总量外，还逐页计算 CSS、内联样式、初始脚本及其静态 import 依赖闭包；动态 import 不计入初始脚本预算。gzip 数字是每个资源单独压缩后求和的估算值，服务器必须启用压缩才能得到相应传输收益。

| 项目 | 上限 |
| --- | ---: |
| 单页 HTML | 64 KiB |
| 单个 CSS / 全站 CSS | 96 / 281 KiB |
| 单个 JS / 全站 JS | 64 / 110 KiB |
| 全站字体 | 72 KiB |
| 单页全部 CSS / gzip | 128 / 28 KiB |
| 单页初始 JS 依赖闭包 / gzip | 72 / 24 KiB |

```bash
npm run check:all
npm run build
node scripts/check-performance-budget.mjs --json > /tmp/archive-page-budgets.json
npm run check:performance
```

性能命令使用现有 `.venv` 中的 Python Playwright、已安装的 Chromium/Firefox/WebKit；自动在随机本机端口启动 `dist/` 静态服务器，结束后关闭。先运行三种内核的动画生命周期、慢字体、加载模块受阻、索引复用及焦点恢复检查，再在 Chromium 中独立采样三轮，输出 `tests/artifacts/performance-after.json`。采样期间不要并行运行其他浏览器测试。

```bash
# 只对性能数据做复测，默认仍为三轮
npm run check:performance -- --bench-only
# 调试时缩小生命周期内核范围与采样轮次
ARCHIVE_TEST_BROWSERS=chromium npm run check:performance -- --runs 1
```

浏览器几何与无障碍回归仍需分别执行：

```bash
npm run check:ui-system
npm run check:cursor-alignment
npm run check:a11y
ARCHIVE_TEST_DIST=1 .venv/bin/python tests/visual_v03.py
```

需要跨内核时用 `ARCHIVE_TEST_BROWSER=firefox` 或 `webkit` 重跑可读性与光标检查。具体到本次重构的结果与原始数据位置见 `log/2026-09-05-performance-refactor.md`。

## 部署与恢复

`deploy/nginx/stefanpao-site.conf.example` 增加文本 gzip 配置，保留 `_astro/` 哈希资源一年缓存、普通媒体七天缓存以及 HTML 重新验证策略。只更新了模板，服务器配置需要按部署文档应用并执行 `nginx -t`，之后检查响应中的 `Content-Encoding: gzip`、`Vary: Accept-Encoding` 与缓存头。不要压缩已压缩的图片、音频或 WOFF2，也不要因为增加局部缓存头而丢失 Nginx 的安全响应头继承。

重构前备份位于 `backup/pre-performance-20260905-105606/`，恢复说明、归档 SHA-256 和逐文件清单均在该目录。`backup/` 已被 Git 和 TypeScript 检查排除，不能作为公开部署目录。优先解压至新的空目录核对，不直接覆盖当前工作。

## 参考依据

- [Astro 样式组织与构建](https://docs.astro.build/en/guides/styling/)
- [web.dev：避免布局抖动与重复几何读取](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing)
- [MDN：页面可见性与后台任务](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)
- [Nginx gzip 模块](https://nginx.org/en/docs/http/ngx_http_gzip_module.html)
