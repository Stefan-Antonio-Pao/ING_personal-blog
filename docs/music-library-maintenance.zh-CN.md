# 全局音乐曲库维护指南

## 当前范围

全局播放器位于共享 Control 内，首页、主展厅与所有子展厅使用同一套组件。当前仓库没有获得公开传播许可的背景音乐，因此 `src/data/music.json` 保持空曲库，访客界面显示“曲库仍在准备中”。

播放器已经支持：

- 访客操作后播放或暂停；
- 上一首、下一首和队列选曲；
- 音量；
- 页面切换后的曲目与时间恢复；
- 浏览器媒体控制；
- 声音加载失败提示；
- 减少动态偏好。

页面切换后不会自动发声。上一页正在播放时，新页面恢复曲目和时间，并显示“可继续播放”；访客再次选择播放后继续。

## 渐进增强与兼容

- 曲目资料由服务端输出，但播放、切歌、队列和音量控件只在脚本完成初始化后显示；
- 脚本未启用、必需控件缺失或初始化中断时，播放器保持不可用状态，不留下看似可操作的按钮；
- 空曲库只显示“曲库仍在准备中”，不显示播放控件，也不建立虚构曲目；
- Media Session 是可选增强：播放器分别判断 Media Session 与 Media Metadata 能力；
- `play`、`pause`、`previoustrack` 和 `nexttrack` 分别注册，单个浏览器动作不支持时只跳过该动作，不中断站内播放器；
- 任何元数据或系统媒体控制异常都不能阻止网页内的播放按钮、队列和音量继续工作；
- 浏览器不支持 Media Session 时，站内播放器仍保留全部核心能力。

## 曲库数据

曲库位于 `src/data/music.json`。`schemaVersion` 固定为 `1`，每首曲目包含：

- `id`：小写英文与连字符组成的稳定标识；
- `src`：`/music/` 下的 MP3、M4A、OGG 或 WAV；
- `title.zh / title.en`：双语曲名；
- `artist.zh / artist.en`：双语作者或演奏者；
- `rights`：`self-created` 或 `licensed`；
- `rightsNote.zh / rightsNote.en`：本地维护的双语权利依据；
- `suggestedRooms`：可以推荐该曲目的展厅 slug；空数组表示不指定。

示例结构：

```json
{
  "id": "example-track",
  "src": "/music/example-track.mp3",
  "title": {
    "zh": "曲目名称",
    "en": "Track title"
  },
  "artist": {
    "zh": "作者名称",
    "en": "Artist name"
  },
  "rights": "self-created",
  "rightsNote": {
    "zh": "本人创作并确认可在个人网站公开播放。",
    "en": "Created by Stefan Pao and cleared for public playback on this site."
  },
  "suggestedRooms": []
}
```

示例只说明字段结构，不进入公开曲库。

## 使用 Archive Studio 维护

启动本地 Studio 后，点击顶栏“曲库”进入全局音乐管理：

1. 确认音频由本人创作，或许可明确允许网站公开传播。
2. 选择“导入曲目”，上传不超过 20 MiB 的 MP3、M4A、OGG 或 WAV 公开压缩版本。不要上传无损母带、工程文件或只有个人收听权的音乐。
3. 填写稳定 ID、创作者、双语曲名、作者、公开用途、权利依据与可选推荐展厅。
4. 勾选公开播放权确认后登记。Studio 会以一个事务写入 `public/music/`、`src/data/music.json` 和 `src/data/rights-register.json`，并在覆盖前写入 `private/studio-history/`。
5. 已登记曲目可以修改双语资料、权利状态和推荐展厅；修改不会替换声音文件或改变公开路径。
6. 移出曲库需要连续确认。曲库记录、公开音频和权利台账会同步删除，删除前版本保留在私有历史。

音乐文件与曲库记录必须同时存在。只有台账没有曲库引用，或只有曲库引用没有台账，都会阻止构建。

如果其他窗口已修改曲库，Studio 会拒绝用旧修订覆盖新内容。重新读取曲库后再继续，不要绕过冲突检查。

## IDE 手工维护

Studio 不可用时，仍可直接维护可读文件：

1. 将公开压缩版本放入 `public/music/`。
2. 在 `src/data/rights-register.json` 登记路径、SHA-256、创作者、双语名称与用途。
3. 在 `src/data/music.json` 增加曲目记录，并保证路径、曲目 ID 与双语字段完整。
4. 执行下方专项检查和正式构建。

手工维护必须保持音频、曲库记录与权利台账同步；不要只修改其中一处。

## 本地状态

- `sessionStorage` 保存当前曲目、播放时间与上一页是否正在播放；
- `localStorage` 只保存音量；
- 不使用 Cookie；
- 不保存收听历史、自由文本或访客身份；
- 这些状态不上传到分析服务。

## 检查

```bash
npm run check:assets
npm run check
npm run build
python3 tests/archive_studio_phase.py
python3 tests/music_system_phase.py
python3 tests/music_player_capabilities.py
```
