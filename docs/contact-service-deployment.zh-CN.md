# 私密联系服务部署指南

## 组成

- 公开表单：`src/components/ContactRoom.astro`；
- 同源接口：`POST /api/contact`；
- 私有服务：`server/contact_service.py`；
- 历史管理：`server/contact_admin.py`；
- 环境变量示例：`server/contact-service.example.env`。

服务只使用 Python 标准库，记录保存在 SQLite。公开站保持 Astro 静态部署，反向代理只把 `/api/contact` 转发到本机 `127.0.0.1:8787`。

与静态站、统计服务、Nginx、systemd、原子发布和回滚合并部署时，以 `docs/production-deployment.zh-CN.md` 为总清单；本文件继续负责联系数据与邮件的专项边界。

Contact 的“私密短笺”是 `personal-message` 的前端轻量模式，不新增接口或数据库字段。界面将正文限制为 20–360 字符；服务端仍执行统一的 20–4000 字符边界、蜜罐、每小时五次速率限制、邮件同步与最长 365 天保留。短笺不会进入公开内容、Git 或页面预览，管理和删除仍在 Archive Studio 私密来信箱完成。

## 前端就绪与失败关闭

- 表单保留 `POST /api/contact` 的原生声明，禁止浏览器在脚本失效时把邮箱与正文写入当前页面的查询参数；
- 提交按钮默认不可用，只有主题、模式、反馈和请求逻辑全部初始化成功后才开放；
- 初始化失败时表单保持关闭，页面右侧的直接邮件入口继续可用；
- 脚本提交使用 JSON，并在 15 秒后中止未完成请求，恢复按钮并显示既有失败提示；
- 超时、断网、非 JSON 响应或服务端错误不得清空访客已经填写的内容；
- 只有服务确认接收后才重置表单。

## 安全约束

- `CONTACT_DB_PATH` 指向站点公开目录之外，例如 `/srv/stefanpao/private/contact.sqlite3`。
- `CONTACT_RATE_SECRET` 使用独立高熵随机值，不提交到 Git。
- SMTP 密码只保存在服务器环境文件中。
- 服务默认不信任 `X-Forwarded-For`。只有确认服务仅能通过受控反向代理访问后，才设置 `CONTACT_TRUST_PROXY=true`。
- 数据库不保存完整 IP、User-Agent 或 Cookie；限流只保存按小时生成的 HMAC 桶，并自动过期。
- `CONTACT_RETENTION_DAYS` 默认是 365。每次写入会清理超过期限的联系记录，也可以通过管理命令主动清理。
- 表单限制 32 KiB 请求体、20–4000 字符正文，并验证语言、主题、邮箱和回复同意。
- 公开站不提供管理入口。

## 反向代理

在 `stefanpao.com` 的 HTTPS 站点配置中加入：

```nginx
location /api/contact {
    access_log off;
    proxy_pass http://127.0.0.1:8787/api/contact;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 32k;
}
```

联系服务自身绑定 `127.0.0.1`，不要直接开放公网端口。

联系服务自身关闭 WSGI 请求日志；反向代理同样关闭该路径的访问日志，避免另外保存访客 IP 和 User-Agent。若外围 CDN 或安全服务仍记录这些字段，需要单独设置用途、权限与保留期限，并同步更新隐私说明。

## 服务进程

将 `server/contact-service.example.env` 复制到仅服务器管理员可读的位置并填写真实值。进程管理器运行：

```bash
python3 /srv/stefanpao/site/server/contact_service.py
```

健康检查使用 `GET http://127.0.0.1:8787/healthz`。正式部署需由 systemd 或其他进程管理器负责自动启动和重启。

## 历史与邮件状态

```bash
python3 server/contact_admin.py list --status received
python3 server/contact_admin.py status <message-id> replied
python3 server/contact_admin.py retry-email <message-id>
python3 server/contact_admin.py export /srv/stefanpao/private/contact-export.csv
python3 server/contact_admin.py delete <message-id>
python3 server/contact_admin.py purge-expired
```

每次提交先写入历史，再尝试 SMTP 通知。邮件失败时历史仍保留，`retry-email` 可以重新同步。

本地 Archive Studio 的“来信”入口封装了相同的固定管理命令，可以筛选、刷新、更新状态、重试邮件、导出和删除记录。Studio 与联系服务必须使用同一个 `CONTACT_DB_PATH`；不要复制数据库到 Studio、公开目录或浏览器存储。Studio 只显示私有历史，不把来信写入 Markdown、Git 或正式站点预览。

`overview`、`list` 与 `export` 会先执行保留期清理。CSV 仍只应在私有环境中打开；导出过程会为以 `=`、`+`、`-` 或 `@` 开头的访客字段加前缀，避免表格软件把内容当作公式执行。

## 前端接口地址

同源部署不需要额外配置，表单默认提交 `/api/contact`。若预览环境使用独立接口，在构建时设置 `PUBLIC_CONTACT_ENDPOINT`，并把预览站 Origin 加入 `CONTACT_ALLOWED_ORIGINS`。

## 上线前检查

1. 使用真实 SMTP 账号发送一封中英文测试来信；
2. 确认数据库产生一条历史且 `email_status=sent`；
3. 确认邮件 Reply-To 指向访客邮箱；
4. 验证第六次同小时提交返回 429；
5. 验证未授权 Origin、超长正文、未同意回复和蜜罐提交；
6. 验证导出、状态更新、邮件重试与删除；
7. 确认服务器备份不进入 Web 根目录。
8. 验证超过 `CONTACT_RETENTION_DAYS` 的测试记录会被清理，并为邮件账户配置相同或更短的保留策略。
9. 在 Archive Studio 中验证筛选、并发状态校验、邮件重试、私有 CSV 导出和二次确认删除。
