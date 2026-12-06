# 生产部署与回滚指南

## 适用范围

本指南把当前静态站、私密联系服务和无 Cookie 聚合统计整理为可部署单元。它只准备公开模板，不包含服务器地址、登录账号、TLS 私钥、SMTP 密码、联系限流密钥或数据库。

首发边界沿用设计简报：`stefanpao.com` 先部署到腾讯云轻量服务器；静态页面不依赖私有服务才能打开；海外镜像、CDN 与 GeoDNS 等待国内外实测后再决定。

## 文件与目录

| 文件 | 用途 |
|---|---|
| `deploy/nginx/stefanpao-site.conf.example` | 加入现有 HTTPS `server` 块的站点、缓存与同源 API 规则 |
| `deploy/systemd/stefanpao-contact.service` | 私密联系服务进程 |
| `deploy/systemd/stefanpao-analytics.service` | 日聚合统计服务进程 |
| `server/contact-service.example.env` | 联系服务环境变量字段示例 |
| `server/analytics-service.example.env` | 统计服务环境变量字段示例 |

建议生产目录：

```text
/srv/stefanpao/
  current -> releases/20260824T190000Z/
  releases/
    20260824T190000Z/
      public/
        index.html
        zh/
        en/
        _astro/
      app/
        server/
  private/
    contact.sqlite3
    analytics.sqlite3
/etc/stefanpao/
  contact.env
  analytics.env
```

`current` 是发布指针。Nginx 的根目录固定为 `current/public`，systemd 只从 `current/app/server` 启动，私有服务源码不会落进公开根目录。`private` 和 `/etc/stefanpao` 永远不放进 Web 根目录、构建产物或 Git。

## 服务器前置确认

实际部署前先只读确认以下信息，不根据模板猜测：

1. 操作系统与 systemd 版本；
2. Nginx 版本、当前 HTTPS `server` 块和证书管理方式；
3. 当前 Web 根目录、运行用户和磁盘余量；
4. `stefanpao.com` 与 `www.stefanpao.com` 的 DNS、TLS 和跳转关系；
5. 外围安全产品、访问日志与错误日志的字段和保留期限；
6. 当前版本如何备份、切换与回滚。

不要用本仓库模板覆盖证书管理器生成的完整站点配置。Nginx 示例刻意不包含 `listen`、TLS 证书和 ACME 规则；它应被审阅后加入现有 HTTPS `server` 块。Nginx 官方文档说明 `try_files` 会按顺序检查文件并在均不存在时返回指定状态；`expires` 负责生成缓存期限；`proxy_pass` 与 `proxy_set_header` 负责同源服务转发：

- <https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files>
- <https://nginx.org/en/docs/http/ngx_http_headers_module.html#expires>
- <https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass>

## 构建与发布单元

默认保持聚合统计关闭：

```dotenv
PUBLIC_ANALYTICS_ENABLED=false
PUBLIC_ANALYTICS_ENDPOINT=/api/analytics
PUBLIC_CONTACT_ENDPOINT=/api/contact
PUBLIC_SITE_VERSION=0.1.0
```

本地发布前执行：

```bash
npm ci
npm run check
npm run check:release
python3 tests/production_deployment_readiness.py
```

`npm run check:release` 先执行完整 `npm run build`，再从最终 `dist/` 枚举全部中英文公开路由，运行 axe/WCAG 与 320px 重排门槛。构建阶段会执行 `scripts/finalize-built-csp.mjs`：它以最终 HTML 为准，逐页计算所有内联 `<script>` 与 `<style>` 的 SHA-256，并把 CSP `<meta>` 移到任何脚本、样式表或内联样式之前；随后 `scripts/check-built-csp.mjs` 检查 72 个 HTML 的策略顺序、精确哈希、禁止项和必需资源范围。不要绕过 `check:release` 发布只运行过 `astro build` 的目录。

只把刚刚通过检查的 `dist/` 放进 release 的 `public/`，把与之同版的 `server/` 放进 `app/`。每次写入新的只读 release 目录，完成文件校验后再把 `current` 原子切到新目录；不要在访客正在读取的 `current` 目录内逐文件覆盖，也不要让 `app/` 进入 Nginx `root`。

## 私有服务

1. 建立无登录权限的专用用户 `stefanpao-web`；
2. 让该用户只能写 `/srv/stefanpao/private`；
3. 从两个 `server/*.example.env` 复制字段到 `/etc/stefanpao/*.env`，填写真实值并设为仅管理员可读；
4. 联系服务的 `CONTACT_RATE_SECRET` 使用独立高熵随机值；SMTP 密码不进入 shell 历史、仓库或发布目录；
5. 安装两个 systemd 单元，先验证再启动：

```bash
systemd-analyze verify deploy/systemd/stefanpao-contact.service
systemd-analyze verify deploy/systemd/stefanpao-analytics.service
systemctl daemon-reload
systemctl enable --now stefanpao-contact.service stefanpao-analytics.service
```

单元使用 `ProtectSystem=strict`、`ProtectHome=true`、`NoNewPrivileges=true` 和 `UMask=0077`，只对 `/srv/stefanpao/private` 开放写权限。若生产系统版本不支持某项限制，应先查明系统版本并记录最小必要调整，不能直接删除全部保护。

健康检查只从服务器本机访问：

```bash
curl --fail http://127.0.0.1:8787/healthz
curl --fail http://127.0.0.1:8788/healthz
```

联系服务的 SMTP、历史、速率限制与删除检查继续执行 `docs/contact-service-deployment.zh-CN.md`；统计字段、DNT/GPC、保留期与默认关闭边界继续执行 `docs/privacy-analytics-deployment.zh-CN.md`。

## Nginx 与缓存

将 `deploy/nginx/stefanpao-site.conf.example` 的内容放进 `stefanpao.com www.stefanpao.com` 共用的 HTTPS `server` 块或通过 `include` 引入，然后执行：

```bash
nginx -t
systemctl reload nginx
```

模板做出以下选择：

- HTML 与路由入口不缓存，避免版本切换后保留旧文档；
- `/_astro/` 内容哈希资源缓存一年；
- 未必带内容哈希的公开媒体只缓存七天；
- `/api/contact` 与 `/api/analytics` 只转发到本机端口并关闭访问日志；
- 代理层主动移除私有服务意外返回的 `Set-Cookie`；
- Astro 在每页输出资源加载 CSP，构建收口器按最终 HTML 重算准确哈希；脚本不允许 `unsafe-inline` 或 `unsafe-eval`，内联 `<style>` 也必须逐项匹配哈希；同一组样式哈希同步写入 `style-src` 回退指令，供尚未完整实现 `style-src-elem` 的旧版 WebKit 使用；
- 光感玻璃、粒子画布、阅读进度和图谱定位依赖运行时 CSS 变量，因此仅 `style-src-attr` 保留 `unsafe-inline`；这个例外不得扩展到 `script-src` 或 `style-src-elem`；
- Nginx 另以响应头发送 `frame-ancestors 'none'`，并保留 `X-Frame-Options: DENY` 兼容旧客户端；
- 全站访问日志默认关闭，基础设施若另行记录 IP 或 User-Agent，必须先定义用途、权限与保留期限并同步隐私说明。

### 内容安全策略的维护边界

当前页面资源只允许同源脚本、样式、字体、媒体、表单与网络请求；图片额外允许 `data:`。联系与匿名统计必须继续通过同源 `/api/contact`、`/api/analytics` 反向代理访问。未来若接入外部分析端点、CDN、图床、音频源、iframe 或第三方脚本，不能用通配符或扩大 `unsafe-inline` 绕过报错，必须同时完成：

1. 在 `astro.config.mjs` 对具体资源类型加入最小来源；
2. 更新隐私、版权或服务部署说明；
3. 重跑构建期 CSP 检查和三引擎 `tests/csp_runtime.py`；
4. 在真实生产响应中确认 Nginx 的 `frame-ancestors` 头没有被上游覆盖。

Astro 官方说明静态构建会通过 CSP `<meta>` 管理脚本与样式来源，并在生产构建中验证；W3C 明确响应头是首选交付机制，而 MDN 说明 `frame-ancestors` 不支持 `<meta>`，因此本站采用“逐页资源策略 + Nginx 防嵌入头”的组合：

- <https://docs.astro.build/en/reference/configuration-reference/#securitycsp>
- <https://www.w3.org/TR/CSP3/#policy-delivery>
- <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors>

备案号 `沪ICP备2026034980号-1` 已进入首页与全部中英文子页面。发布后仍需按 `docs/icp-filing-maintenance.zh-CN.md` 检查底部可见性、工信部链接和主域名/`www` 双入口。

## 上线验收

1. 对根路径、`/zh/`、`/en/`、项目详情、写作详情、404 和带查询参数的主展厅分别请求一次；
2. 确认 HTML 为 `no-cache`，`/_astro/` 为长期缓存，旧 release 的内容哈希文件仍可在回滚窗口内访问；
3. 在 Chromium、Safari、Firefox、iOS Safari 与 Android Chrome 完成核心浏览、主题、Control、音频与联系表单验收；
4. 从公网确认 8787/8788 不可访问，从本机确认两个 `/healthz` 正常；
5. 用中英文各提交一封测试来信，核对 SQLite、邮件、Reply-To、删除与保留期；
6. 统计保持关闭完成首发；需要启用时先验证数据库与隐私页，再以新版本重新构建；
7. 检查响应头、逐页 CSP `<meta>`、证书链、HTTP 到 HTTPS、主域名与 `www` 规范化；确认脚本控制台没有 CSP 违规，且响应头包含 `frame-ancestors 'none'`；
8. 在国内外网络各完成一次首屏和静态资源加载测试；
9. 记录 release 名称、构建版本、发布时间、操作者、检查结果与上一版指针。

## 回滚

回滚不重新构建：

1. 把 `current` 指回上一份已验证 release；
2. 若服务代码随版本变化，重启两个私有服务；
3. `nginx -t` 通过后再 reload；
4. 重跑根路径、核心详情页、404、备案号与两个健康检查；
5. 保留失败 release 和日志用于复盘，不把私有数据库一起回滚；
6. 只有确认新版本稳定且回滚窗口结束后，才清理更旧 release。

## 当前未自动执行的事项

- 没有连接腾讯云服务器；
- 没有修改 DNS、证书、Nginx 或 systemd；
- 没有写入真实环境变量和密钥；
- 没有开启公开匿名统计；
- 本地 Playwright Firefox 与 WebKit 引擎矩阵已经通过，但没有把 WebKit 写成 Safari 实机，也没有宣称 Safari、iOS Safari、Android Chrome 或目标设备上的完整发布矩阵已经通过。

这些操作需要生产主机当前状态与发布权限，必须在执行前单独确认。
