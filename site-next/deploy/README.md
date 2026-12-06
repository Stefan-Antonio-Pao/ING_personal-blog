# 静态站验收与发布

先在本机完成内容和界面验收。候选包只包含静态站点。腾讯云继续使用现有 Nginx、域名和 TLS 配置，切换与回滚沿用原站发布方式。 [旧发布记录](../../log/2026-11-28-release-preparation.md) · [备份记录](../../backup/pre-redesign-20261128-210020/README.md)

## 生成候选包

在本目录上一级的 `site-next/` 执行 `npm ci` 安装锁定依赖，再执行 `npm run release`。`npm run check:release` 可对已构建的 `dist/` 单独检查。首次重做的验收口径为中英文 24 个内容页，其中包含 16 个项目详情，另有 16 个兼容入口、首页入口和 404。两份已公开简历沿用原下载地址。笔记列表目前为空，三份 RSS 也按空列表生成。

构建检查覆盖有效路由、站内链接和锚点、同源资源、规范网址、双语对应、站点地图、RSS、页面 CSP 和静态体积。CSS 和 JavaScript 按每页静态依赖的 gzip 体积核算。图片检查将首屏可能用到的 CSS 图片、普通非延迟图片和脚本引用的玻璃纹理一并计算。后续发布笔记时，检查器从双语 RSS 读取公开条目，并核对对应页面和站点地图。项目清单目前按已确认的 8 项核查。

候选包位于 `output/candidate-*/`，目录名由源码摘要和静态产物摘要生成。

| 文件 | 用途 |
| --- | --- |
| `release.tar.gz` | 静态 Web 根目录的文件 |
| `release.tar.gz.sha256` | 发布包摘要 |
| `release-files.sha256` | 解包后逐个静态文件的校验清单 |
| `release-manifest.json` | 源码和产物摘要、旧基线、项目与兼容路由清单、各页体积 |
| `legacy-nginx.conf` | 在 HTTPS 虚拟主机内启用永久重定向的可选配置 |

## 旧入口映射

`{lang}` 为 `zh` 或 `en`。兼容页继续提供一个可点的新入口，启用 HTTP 301 后由服务端直接转发。旧域名与正式内容路径照常使用。

| 旧路径 | 新路径 |
| --- | --- |
| `/{lang}/archive/` | `/{lang}/projects/#archive-overview` |
| `/{lang}/writing/` | `/{lang}/posts/?filter=writing` |
| `/{lang}/gallery/` | `/{lang}/posts/?filter=media` |
| `/{lang}/contact/` | `/{lang}/profile/#contact` |
| `/{lang}/timeline/` | `/{lang}/profile/#timeline` |
| `/{lang}/now/` | `/{lang}/profile/#now` |
| `/{lang}/privacy/` | `/{lang}/profile/#privacy` |
| `/{lang}/colophon/` | `/{lang}/profile/#colophon` |

原首页 `?view=archive#archive-overview` 和原简介 `#profile-contact-title`、`#profile-timeline-title` 仍有对应锚点。旧笔记直达链接的 `?type=article` 与 `?type=multimedia` 分别进入文章和媒体筛选。生成的 Nginx 配置兼容带尾部斜杠、不带斜杠及以 `index.html` 结尾的相同入口，原查询参数随跳转保留。

通过发布前的站点地图与现网备份比对，已撤下的 30 条 URL 均继续返回 404。每种语言各有 `changelog/`、`lab/`、`library/`、`research/`、`topics/` 和以下十个 `topics/{slug}/`。

- `ai-in-education`、`ai-interaction`、`game-design`、`interaction-design`、`local-first`
- `privacy-first`、`social-good`、`software-systems`、`special-education`、`web-development`

## 切换与回滚

包在独立目录预验收，生产切换按已确认的候选包执行。先核对指纹、线上路径和当前回滚版本。候选包和校验清单同传至服务器，在其文件所在目录依次执行以下命令。安装目录和旧版保留目录应与线上根目录处于同一文件系统，以便原子交换。

```sh
sha256sum --check release.tar.gz.sha256
staging_dir=$(mktemp -d /srv/stefanpao/site/.candidate-XXXXXX)
tar -xzf release.tar.gz -C "$staging_dir"
release_manifest="$PWD/release-files.sha256"
(cd "$staging_dir" && sha256sum --check "$release_manifest")
chmod 0755 "$staging_dir"
```

使用现有虚拟主机的 `try_files $uri $uri/ =404` 和 `error_page 404 /404.html`。若启用 HTTP 301，把 `legacy-nginx.conf` 放在独立的配置位置，并从 HTTPS 的 `server` 块引入。随后用 `nginx -t` 校验配置。核对生产目录所有者、权限和 Nginx 读取能力后，依照上次发布方式原子交换候选目录与 `/srv/stefanpao/site/dist`，并记录旧版目录。配置发生变化时，在检查通过后重载 Nginx。

切换后从公网核对 HTTP 到 HTTPS、两种语言的首页和导航、16 个详情、简历、RSS、兼容入口及下线路径的 HTTP 状态。若需要回滚，交换回旧目录，停用新版的兼容配置并重新检查 Nginx。恢复后按上一份清单复核首页和关键路径。

## 性能复测

把旧站备份和新版候选分别解包到两个独立目录，在 `site-next/` 运行 `../.venv/bin/python scripts/compare-performance.py <旧版解包目录> <新版解包目录>`。脚本为两份产物启动同样的本机静态服务器。默认用 Chromium 的 390 × 844 视口各做五次冷访问，CPU 减速 4 倍，网络延迟 150 ms，下行 1.6 Mbit/s。报告保存在 `output/performance.json`，列出每次样本、资源与中位数。测试包含首屏 LCP 与 CLS，实际访客的 INP 需在线上样本中观察。
