# 无障碍与兼容维护指南

## 跳至正文

所有使用 `BaseLayout.astro` 的公开页面都必须在正文之前输出同一个 Skip Link：

- 中文名称固定为“跳至正文”；
- 英文名称固定为“Skip to content”；
- 目标固定为 `#main-content`；
- 每页只有一个主内容锚点；
- 主内容使用 `tabindex="-1"`，使键盘激活后焦点能够离开重复导航；
- 无 JavaScript 时仍能使用。

Skip Link 常态使用 `sr-only` 隐藏，只在键盘聚焦时出现。显示状态复用首页与主展厅的 `archive-action` 光感按钮材质，不建立新的卡片或独立视觉语言。它使用固定定位覆盖页面，不应推动正文、触发首页片头或改变子展厅布局。

根路径 `/` 只负责立即选择语言并跳转，不包含重复导航，因此不输出 Skip Link。`404.html` 使用标准布局，仍必须提供。

## 共享浮层的焦点闭环

Control 与命令面板属于全站共享浮层。首页、主展厅和所有子展厅必须使用同一套键盘行为：

- 打开 Control 后，焦点进入带名称的 `dialog`；
- `Tab` 与 `Shift + Tab` 只在当前浮层内循环，不进入被遮挡的页面；
- `Escape` 关闭浮层，并把焦点返回触发按钮；
- 点击遮罩关闭 Control 后，焦点不被强制移动；
- 从 Control 内打开命令面板时，Control 先关闭；命令面板关闭后返回仍然可见的 Control 触发按钮，而不是已经隐藏的搜索链接；
- 焦点移动使用 `preventScroll`，不应改变主展厅当前栏目或子展厅阅读位置。

焦点闭环由 `src/scripts/focus-scope.ts` 提供。新建共享浮层时必须复用该行为，不在各组件内重新维护不同的可聚焦元素选择器。浮层视觉继续使用已经冻结的 Control、命令面板或对应展厅材质；焦点管理不得引入新的卡片式设计。

## 移动端一级导航

移动端一级导航沿用桌面端同一组五个真实链接，不复制第二份路由清单。一级导航与 Control 都使用覆盖整个视口的二级菜单，不把正文挤到半屏，也不跳转到新页面。全屏菜单打开后：

- 焦点直接进入第一项一级导航，不停留在被菜单遮挡的页面；
- `Tab` 与 `Shift + Tab` 在五个入口之间循环；
- `Escape` 关闭菜单并返回菜单按钮；
- 点击某个入口后正常导航，不额外抢回焦点；
- 打开 Control 或命令面板时先关闭一级导航；
- 视口切回桌面断点时解除菜单状态和页面滚动锁，不改变当前导航链接的桌面可达性。

菜单焦点同样复用 `focus-scope.ts`。脚本失效时五个入口仍是普通链接；移动端样式继续使用已经冻结的全屏玻璃菜单，不因键盘逻辑新增另一种导航外观。

移动端 Control 采用相同的整屏边界与安全区规则，并保留自身纵向滚动。它打开时必须隐藏下层页面和一级导航的辅助技术可达性，关闭后恢复触发按钮焦点；横竖屏与 320px 重排下都不得保留桌面侧栏的外边距、圆角或固定宽度。

## 路由变化播报

所有使用 `BaseLayout.astro` 的公开页面都包含一个初始为空的 `role="status"`。它只在浏览器实际执行跨文档 View Transition 时，于转场完成后播报当前页面标题：

- 中文格式固定为“当前页面：{title}”；
- 英文格式固定为“Current page: {title}”；
- 使用 `aria-live="polite"` 与 `aria-atomic="true"`，不打断当前操作；
- 不移动焦点，不把焦点强制送入页面标题或正文；
- 普通首次加载和不支持跨文档 View Transition 的浏览器继续使用原生文档标题播报，不再添加一条重复消息；
- 首页片头即使跳过共享转场，也应在相关 View Transition 结束后播报；
- 状态区必须在初始 HTML 中保持为空，再由现有 `route-transitions.js` 写入，不能把当前标题预填进直播区域。

路由播报属于语义层，不新增可见标签、提示条或展厅装饰。更新播报措辞时先同步 `docs/website-redesign-terminology-review.zh-CN.md`，再修改 `BaseLayout.astro`。

## 键盘焦点呈现

所有可操作元素使用 `src/styles/focus-visibility.css` 提供的同一套 `:focus-visible` 指示器：

- 焦点环为 2 CSS px，使用当前展厅已有的 `--accent`；
- 焦点环与控件保留 3 CSS px 间距，不改变控件尺寸和页面排版；
- 只在键盘或等价输入产生 `:focus-visible` 时出现，不复制鼠标悬浮状态；
- `outline` 使用强制优先级覆盖各展厅历史样式中的 `outline: none`，各组件可以继续保留自己的颜色、位移与光感反馈；
- 高对比度模式将颜色交给系统 `Highlight`；
- 文档使用 `scroll-padding-top` 为粘性顶栏预留空间，锚点和焦点目标不会被顶栏完全覆盖；
- `tabindex="-1"` 的正文、对话框容器和点击遮罩不是 Tab 停靠点，不显示交互焦点环；
- Control 与命令面板的整屏点击遮罩必须移出 Tab 顺序，键盘关闭入口使用浮层内可见的关闭按钮或 Escape。

新展厅不得单独清除共享焦点环。若组件确实需要自定义形状，仍必须满足 2 CSS px 周长和至少 3:1 的焦点前后变化对比，并在专项测试中登记例外。

## 共享展厅视觉与可读性

首页与主展厅是全站视觉基准；其余中英文公开展厅不得各自重新实现页面外框、首屏层级或正文尺度。现行组件边界如下：

- `RoomFrame.astro` 统一粒子底层、`RoomHeader`、页面外框和唯一的 `main-content`；
- `RoomHero.astro` 统一序号轨道、眉题、路由主标题、导语和可选侧栏；
- `RoomSectionHeader.astro` 统一主要章节的眉题、标题、导语与操作区；
- `RoomSurface.astro` 统一需要明确材质语义的玻璃、静默与纸面容器；
- `room-system.css` 只负责跨展厅的空间、字体层级、可读颜色、表面材质与断点规则；项目、写作、画廊等专属 CSS 只负责该展厅独有的构图和内容形态。

所有子展厅必须直接复用这些边界，不得复制 `RoomHeader`、另建第二个页面粒子场，或用局部 CSS 缩小共享正文。可读性下限固定为：正文与导语不小于 16 CSS px，正文行高不低于 1.55；说明性标签不小于 14 CSS px；可操作文字不小于 11 CSS px。微型编号可以保留档案感，但一旦承担筛选、链接、按钮或状态说明，就必须服从可操作文字下限。

主题只改变颜色和材质参数，不改变布局、字号与信息层级。中文标题和正文使用严格换行与均衡排版，但不得依赖裁切、缩放整页或固定桌面宽度来制造构图。390px 与 320px 视口均不允许页面级横向溢出。

首页与主展厅的交互 Canvas 必须把“CSS 显示尺寸”和“高 DPI 位图尺寸”分开：CSS 盒始终与视口一一对应，`canvas.width` / `canvas.height` 才按 DPR 放大，并由二维上下文变换补偿。不得让 Canvas 以高 DPI 位图固有尺寸参与 CSS 排版，否则原生鼠标、光标圆环、拖尾与光晕会使用不同坐标比例。

## 维护约束

1. 新增页面时必须复用 `BaseLayout.astro`；新增子展厅还必须复用 `RoomFrame.astro` 与 `RoomHero.astro`。
2. 子展厅的语义化 `<main id="main-content" tabindex="-1">` 由 `RoomFrame.astro` 唯一输出。
3. 不得在组件内建立第二个 `main-content`。
4. 不得依赖脚本临时补写锚点。
5. `sr-only` 只隐藏未聚焦元素；不要用无条件 `.sr-only` 规则再次遮住可聚焦入口。
6. 页面加载层、Control、命令面板与其他浮层不得永久盖住 Skip Link。
7. 共享对话框必须拥有可见标题、`aria-labelledby`、`aria-modal="true"` 与稳定的焦点返回目标。
8. 不得把焦点返回已经被关闭浮层隐藏的元素。
9. 移动端菜单不得复制、删减或重新排序桌面端五个一级入口。
10. 响应式断点变化必须清理仅属于移动端的打开状态与滚动锁。
11. 路由播报状态区必须初始为空，只在跨文档转场完成后更新。
12. 路由播报不得移动焦点，也不得在普通首次加载时重复页面标题。
13. 可操作元素不得以 `outline: none` 或局部样式覆盖共享键盘焦点环。
14. 仅用于指针关闭浮层的整屏遮罩必须使用 `tabindex="-1"`。

## 发布构建运行时回归

浏览器验收必须针对刚生成的 `dist/`，不能只依赖开发服务器或静态源码断言：

- `ARCHIVE_TEST_DIST=1 .venv/bin/python tests/visual_v03.py` 覆盖首页、主展厅翻页、三档视觉效果、主题、Control、章节指示器、光标、画作漩涡、打字循环与移动端自然滚动；
- `npm run check:cursor-alignment` 在首页开场和进入主展厅后的两种状态，分别以自动、丰富、宁静三档特效及 DPR 1 / 1.5 / 2 验证 Canvas CSS 盒、位图变换、圆环/拖尾端点与光晕中心使用同一鼠标坐标；
- `tests/control_header_runtime_parity.py` 比较主展厅与子展厅的共享顶栏和 Control 几何；
- `tests/control_sidebar_visibility.py` 检查完整二级入口、首屏可达性与移动端滚动；
- `tests/mobile_effects_overlay_runtime.py` 在 390px 与 320px 触控视口检查 `宁静 <= 自动 <= 丰富`、保守的首次自动判定、已移除的放射光线、静止底层纹理、整屏导航/Control 以及时间轴横向溢出；
- `tests/project_faceted_browse_runtime.py` 检查项目组合筛选、URL 历史、直接链接恢复与移动端溢出；
- `tests/progressive_enhancement_runtime.py` 在禁用 JavaScript 后检查中英文首页、移动端导航、完整项目列表和联系邮箱回退；
- `tests/capability_fallback_runtime.py` 在无 Canvas、Performance Observer、Idle Callback 与 Media Session，并启用减少动态时检查核心内容和 Control；
- `tests/csp_runtime.py` 在六条中英文代表路由监听 CSP 违规，并主动操作 Control、主题图谱与运行时样式变量；
- `npm run check:ui-system` 从最终 `dist/` 枚举 70 条中英文公开路由，在桌面与 390px 视口验证共享外框、唯一主内容、首屏与路由标题契约，同时检查正文、说明标签、可操作文字、行高和页面级横向溢出；
- `npm run check:a11y` 从最终 `dist/` 枚举全部中英文公开路由，在 Chromium 的 1440px 与 320px 视口运行 axe-core WCAG 2 A/AA、2.1 AA、2.2 AA 规则，并检查 320 CSS px 下的页面级横向溢出；
- 同一无障碍门槛另行打开主展厅与子展厅 Control，以及 320px 移动端一级导航，避免只检查默认静态状态；
- `tests/cross_browser_runtime_suite.py` 通过 `ARCHIVE_TEST_BROWSERS` 对 Chromium、Firefox 与 WebKit 依次执行上述核心矩阵；
- Control 是带遮罩和退场动画的共享边栏。测试在继续操作正文或章节指示器前必须等待边栏真正隐藏，不能只读取已经更新的 `aria-hidden`；
- 980px 以下的一级导航和 Control 必须与动态视口四边对齐；内容在覆盖层内部遵守安全区内边距，不得以外部留白暴露或挤压下层页面，也不得增加横向滚动。

当前自动化状态（2026-08-26）：同一份生产构建已在 Chromium、Playwright Firefox 151 与 Playwright WebKit 26.5 通过共享顶栏、Control、项目筛选、无 JavaScript、可选能力降级和 CSP 运行时矩阵；六条代表路由及 Control、主题图谱动态样式操作均没有安全策略违规。新增移动端专项矩阵已在 Chromium 与 WebKit 的 390px / 320px 触控视口验证三档动效单调关系、保守 Auto、静止纹理、整屏菜单和时间轴重排。全站 axe 与 320px 重排门槛覆盖 70 条中英文公开路由及三种共享交互状态。自动化规则不能替代屏幕阅读器、语义判断、触控与真实设备检查；WebKit 自动化也不是 Safari 实机结果。Safari 18.6、iOS Safari 与 Android Chrome 仍按设计简报进行真实浏览器或真机验收，未执行前不得写成“全浏览器通过”。

共享展厅系统状态（2026-09-05）：70 条中英文公开路由已在 Chromium、Playwright Firefox 与 Playwright WebKit 的 1440px / 390px 视口通过共享结构和可读性门槛；同一份 `dist/` 的三内核核心交互矩阵也已通过。该结果证明自动化内核中的几何、字号和交互契约成立，不代替 Safari、iOS Safari、Android Chrome 或微信 WebView 的实机视觉检查。

首页的服务端 HTML 必须把正文作为默认可读状态。只有检测到 JavaScript 后，才允许锁定滚动并进入完整 Loading / Opening 流程；无 JavaScript 时直接隐藏加载层、片头和惰性 Control，显示顶栏与完整正文。980px 以下不保留无法触发的菜单按钮，而是把五个一级入口展开为普通链接。子展厅继续默认显示正文，只有 `html.js.subhall-pending` 才启用整页加载门。

## Safari 审计与自动化条件

2026-08-24 使用本机 Safari 18.6 配套的 `/usr/bin/safaridriver` 检查自动化入口：驱动状态正常，但 Safari 设置中的“允许远程自动化”尚未开启，因此浏览器拒绝创建测试会话。本轮没有代替使用者修改系统设置，也没有把静态审计写成 Safari 实机通过。

Apple 的官方流程要求先在 Safari 设置的“开发者”区域开启 WebDriver，再由 `safaridriver` 建立隔离的自动化窗口：

- <https://developer.apple.com/documentation/webkit/testing-with-webdriver-in-safari?changes=_8_9>
- <https://developer.apple.com/documentation/safari-developer-tools/macos-enabling-webdriver>

开启后应针对刚生成的 `dist/` 重跑核心矩阵，而不是复用普通浏览窗口或开发服务器状态。至少检查首页加载与进入、主展厅键盘和触控板翻页、Control、深夜/晨曦、三档动效、项目筛选、音乐空状态和联系表单失败关闭。

开启 Safari 自动化前已完成的代码审计与跨引擎运行时验证：

- 禁用 JavaScript 后，中英文首页直接显示完整档案，移动端一级导航展开，项目页保留八项记录且隐藏惰性筛选，联系页保留邮箱并禁用依赖脚本的提交；
- Canvas、Performance Observer、`requestIdleCallback` 与 Media Session 缺失时，首页、Control、项目馆藏与主题列表仍可工作；
- 跨文档 View Transition 只在浏览器提供 `pageswap` / `pagereveal` 的真实 transition 时接管，否则保留原生页面跳转；
- Media Session 写入先检查能力并捕获不支持的 action；
- Performance Observer 按浏览器公开的 entry type 逐项启用；
- `requestIdleCallback` 缺失时回退到延时任务，`document.fonts` 缺失时回退为已完成 Promise；
- Safari 当前版本支持本项目使用的 `ResizeObserver`、`IntersectionObserver`、`color-mix()`、动态视口单位和带前缀毛玻璃。旧版 Safari 不作为首发基线，但仍应保留可读的语义内容。

## 检查

```bash
npm run check
npm run check:release
npm run check:ui-system
npm run check:cursor-alignment
# 另开一个终端保持生产预览运行：
npm run preview -- --host 127.0.0.1 --port 4322
ARCHIVE_TEST_URL=http://127.0.0.1:4322 ARCHIVE_TEST_BROWSERS=chromium,firefox,webkit .venv/bin/python tests/cross_browser_runtime_suite.py
ARCHIVE_TEST_DIST=1 .venv/bin/python tests/visual_v03.py
python3 tests/production_deployment_readiness.py
.venv/bin/python tests/skip_link_accessibility.py
.venv/bin/python tests/overlay_focus_management.py
.venv/bin/python tests/mobile_navigation_focus_management.py
.venv/bin/python tests/route_announcement_accessibility.py
.venv/bin/python tests/focus_visibility_accessibility.py
.venv/bin/python tests/release_quality_gates.py
```

局部调试时可以用 `ARCHIVE_A11Y_ROUTES` 指定逗号分隔的路由，用 `ARCHIVE_A11Y_VIEWPORTS=desktop` 或 `reflow-320` 缩小视口范围，并用 `ARCHIVE_A11Y_STATES=0` 暂停共享浮层状态检查；发布记录必须使用不带这些过滤条件的完整命令。axe 只报告可自动判断的问题，人工仍需核对 VoiceOver 顺序、中文朗读、200% 缩放、触控目标与动态内容语义。

## 性能重构后的可访问性边界（2026-09-05）

加载完成后立即显示正文；慢字体最多额外等待 250ms，子展厅增强脚本缺失时在 1500ms 后释放静态内容。无 JavaScript 的完整列表、原生链接和正文继续可用。三档特效均保留光标圆环、拖尾和交互反馈，静止后停止重绘；切换主题、调整窗口和页面返回时恢复必要绘制。

`npm run check:performance` 覆盖离屏暂停、页面返回恢复、慢字体、加载脚本受阻、索引复用和焦点恢复；它不能代替全路由字号、320px 重排、axe 或三内核导航回归。完整约束见 [性能维护与验收](performance-maintenance.zh-CN.md)。
