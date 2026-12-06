# Gallery 与 Library 维护指南

## Gallery

画廊内容位于 `src/content/gallery/{zh,en}/`，素材文件放在 `public/gallery/<slug>/`。同一作品的双语记录共享 `translationKey`。

### 发布要求

1. 从 `docs/templates/gallery.zh.md` 与 `gallery.en.md` 建立双语记录。
2. `kind` 使用 `photography`、`manuscript`、`drawing`、`sound` 之一。
3. `locationVisibility` 决定地点精度；公开页面只渲染已经填写的 `locationLabel`。
4. `rights` 只能使用 `self-created`、`licensed` 或 `reference-only`。`reference-only` 记录无法以 `public` 发布。
5. 发布记录必须包含 `publishedAt` 和至少一个媒体文件。
6. 图像提供准确 `alt`、原始宽高与响应式衍生版本；声音不自动播放。
7. 多媒体详情支持键盘方向键、触摸横向手势和明确的前后按钮。

公开列表按系列形成非等高策展序列，不改成无限瀑布流或整齐同构卡片墙。

Gallery 详情采用渐进增强：

- 服务端输出完整媒体序列；无 JavaScript 时不隐藏第二件及后续媒体；
- 脚本就绪后才收敛为单件浏览，并显示上一件、下一件与当前位置；
- 展示区域可获得键盘焦点，左右方向键切换媒体；
- 触控切换同时比较水平与垂直位移，避免把纵向滚动误判为翻页；
- 从声音切换到其他媒体时暂停已经离开的音频；
- 第一张图优先载入，后续图延迟载入；
- 打印时恢复完整媒体序列，不只输出当前一件。

方向键不会接管音频、输入框、下拉框或文本框自身的键盘行为。前后按钮始终是可见、可聚焦的等价入口，手势和快捷键都不能成为唯一操作方式。

Gallery 列表筛选同样采用渐进增强：

- 服务端始终输出全部公开作品，筛选不会成为查看作品的前置条件；
- 类型筛选只在脚本完成行为绑定、且确有公开作品后显示；
- 画廊没有公开作品时使用“目前没有公开作品”，已有作品但筛选无匹配时使用独立文案；
- 筛选按钮使用原生按钮、`aria-pressed` 与 `aria-controls`；
- 结果数量通过独立状态区域播报，非等高作品序列本身不设置 `aria-live`；
- 筛选不改变 Gallery 按系列形成的非等高策展顺序，也不写入浏览器持久存储。

### 使用 Archive Studio 导入图片

1. 先建立并保存完整的中英文 Gallery 记录。
2. 在 Studio 打开该记录，选择顶栏“素材”。存在未保存的 Markdown 修改时不能开始导入。
3. 拖入 JPEG、PNG 或 WebP 原图；原图上限 40 MiB，只在本地浏览器内解码，不写入仓库。
4. 选择原比例、1:1、4:3、3:2 或 16:9，并用水平、垂直焦点确定裁切区域。
5. 分别填写中英文替代文本、台账名称、公开用途和可选说明；权利状态仅接受 `self-created` 或 `licensed`。
6. Studio 生成不放大的 640、1280 与最高 1920px WebP 衍生图；小于目标宽度的原图不会被放大。
7. 一次事务同时写入 `public/gallery/<slug>/`、中英文 `media`、`srcset` 来源和 `rights-register.json`。任一步失败都会撤销已经写入的文件与 Markdown。

页面列表与详情页使用同一组响应式来源。浏览器按视口选择适合的文件，最大的衍生图同时作为不支持 `srcset` 时的回退图。

## Library

书架内容位于 `src/content/library/{zh,en}/`。首期以书籍为主，模型也支持电影、音乐、游戏和工具。

- `kind`：`book / film / music / game / tool`；
- `status`：`want / reading / finished / paused`；
- `rating`：可选，范围为 0–5；
- `note`：简短个人记录；
- `quote`：可选，使用前确认引用长度与版权；
- `related`：可关联站内文章，也可使用外部链接。

Library 数据完全在本地维护。后续可以用外部 API 补充封面或书目信息，但页面渲染不能依赖 API 在线可用。

### 筛选与渐进增强

- 服务端始终输出全部公开记录，不按默认筛选隐藏内容；
- 媒介与状态筛选只在脚本成功绑定后显示，避免无 JavaScript 时留下无法操作的按钮；
- 书架没有任何公开记录时不显示筛选控件，并使用“目前没有公开书架记录”；
- 已有公开记录、但组合筛选没有结果时使用独立的“当前筛选没有匹配的公开记录”，不能把它误写成馆藏为空；
- 每次筛选通过独立状态区域播报结果数量，不把整个书架列表设为实时播报区域；
- 筛选按钮使用原生按钮、`aria-pressed` 与 `aria-controls`，鼠标、触摸和键盘使用同一条操作路径；
- 筛选状态不写入 Cookie、`localStorage` 或 `sessionStorage`；重新进入书架时从完整记录开始。

## 内容真实性

当前仓库只有私有 Schema 检查记录，公开页面如实显示零条馆藏。不要为了填满版面虚构摄影、书目、评分、摘录或创作时间。正式内容经本人整理确认后再改为 `publicationStatus: published` 与 `disclosure: public`。

## 检查

```bash
npm run check
npm run build
python3 tests/gallery_library_phase_b.py
python3 tests/gallery_viewer_accessibility.py
python3 tests/gallery_filter_accessibility.py
python3 tests/library_filter_accessibility.py
python3 tests/archive_studio_phase.py
```
