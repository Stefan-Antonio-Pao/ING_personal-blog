# Stefan Pao Personal Blog：腾讯云轻量服务器部署指南

本文用于把当前 Astro 静态网站部署到腾讯云轻量应用服务器。默认服务器系统为 Ubuntu 22.04/24.04，域名为 `stefanpao.com`。

## 1. 项目结构与部署原则

当前项目是 Astro 静态站点：

- 本地执行 `npm run build`；
- 静态文件输出到 `dist/`；
- 服务器只需要 Nginx，不需要 Node.js；
- `studio/` 是本地私有 Archive Studio，不部署到公网；
- 联系服务和匿名统计是独立的 Python 服务，只监听服务器本机地址。

部署结构：

```text
访客
  ↓ HTTPS 80/443
Nginx
  ├─ 网站页面 → /srv/stefanpao/site/dist
  ├─ /api/contact → 127.0.0.1:8787
  └─ /api/analytics → 127.0.0.1:8788
```

## 2. ICP 备案

如果轻量服务器位于中国大陆，必须先完成 ICP 备案，再通过域名公开提供网站服务。轻量服务器通常需要满足：

- 中国大陆地域；
- 包年包月；
- 购买累计不少于 3 个月；
- 备案期间剩余有效期不少于 1 个月。

网站开通后还需要按要求办理公安联网备案，并在网站底部展示 ICP/公安备案信息。

当前代码中尚未加入真实备案号。获得备案号后再加入网站底部，不能填写示例号码。

## 3. 腾讯云防火墙

在“轻量应用服务器 → 实例 → 防火墙”中开放：

| 端口 | 来源 | 用途 |
|---|---|---|
| TCP 22 | 最好限制为自己的公网 IP | SSH 管理 |
| TCP 80 | `0.0.0.0/0` | HTTP 和证书验证 |
| TCP 443 | `0.0.0.0/0` | HTTPS |

不要开放 `8787` 和 `8788`，联系/统计服务只允许 Nginx 在服务器内部访问。

## 4. 本地构建

在本地项目根目录执行：

```bash
cd ~/Workspace/git/CMP_personal-blog
npm ci
npm run build
```

构建成功后，网站文件位于：

```text
dist/
```

当前项目构建会自动执行链接、隐私、资源、敏感信息和性能检查。

## 5. 上传文件

### 5.1 使用 SCP（推荐）

命令必须在本地电脑执行。服务器 IP 后面必须保留冒号 `:`。

先在服务器创建临时目录：

```bash
ssh ubuntu@你的服务器公网IP \
'mkdir -p /tmp/stefanpao-dist /tmp/stefanpao-server'
```

上传网站：

```bash
scp -r dist/. ubuntu@你的服务器公网IP:/tmp/stefanpao-dist/
```

上传后端程序：

```bash
scp -r server/. ubuntu@你的服务器公网IP:/tmp/stefanpao-server/
```

例如服务器 IP 为 `124.221.186.161`：

```bash
scp -r dist/. ubuntu@124.221.186.161:/tmp/stefanpao-dist/
scp -r server/. ubuntu@124.221.186.161:/tmp/stefanpao-server/
```

如果使用 SSH 密钥：

```bash
scp -i ~/.ssh/你的密钥文件 -r dist/. ubuntu@你的服务器公网IP:/tmp/stefanpao-dist/
```

这里的 `:` 是 SCP 语法的一部分，不能删除。

### 5.2 使用压缩包和腾讯云文件管理

本地打包时关闭 macOS 扩展属性：

```bash
COPYFILE_DISABLE=1 tar -czf /tmp/stefanpao-dist.tar.gz -C dist .
COPYFILE_DISABLE=1 tar -czf /tmp/stefanpao-server.tar.gz -C server .
```

在腾讯云轻量应用服务器的“文件管理”中上传两个压缩包到 `/tmp/`，然后通过 WebShell 登录服务器并执行：

```bash
sudo mkdir -p /srv/stefanpao/site/dist
sudo mkdir -p /srv/stefanpao/site/server

sudo tar -xzf /tmp/stefanpao-dist.tar.gz -C /srv/stefanpao/site/dist
sudo tar -xzf /tmp/stefanpao-server.tar.gz -C /srv/stefanpao/site/server
```

如果出现：

```text
tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'
```

这通常只是 macOS 扩展属性警告，不是失败。只要没有 `tar: Error`，并且文件已经出现，就可以继续。

### 5.3 服务器端安装文件

登录服务器后执行：

```bash
sudo mkdir -p /srv/stefanpao/site/dist
sudo mkdir -p /srv/stefanpao/site/server

sudo cp -a /tmp/stefanpao-dist/. /srv/stefanpao/site/dist/
sudo cp -a /tmp/stefanpao-server/. /srv/stefanpao/site/server/

sudo chown -R root:root /srv/stefanpao/site
```

确认网站文件存在：

```bash
ls -la /srv/stefanpao/site/dist
test -f /srv/stefanpao/site/dist/index.html \
&& echo "网站文件已存在" \
|| echo "网站文件不存在"
```

如果目录中只有 `.` 和 `..`，说明文件没有上传成功。最常见原因是 SCP 命令中服务器 IP 后面缺少 `:`。

## 6. 安装 Nginx

```bash
sudo apt update
sudo apt install -y nginx
```

创建配置文件：

```bash
sudo nano /etc/nginx/sites-available/stefanpao.com
```

粘贴：

```nginx
server {
    listen 80;
    listen [::]:80;

    server_name stefanpao.com www.stefanpao.com;

    root /srv/stefanpao/site/dist;
    index index.html;
    charset utf-8;

    location / {
        try_files $uri $uri/ =404;
    }

    location /_astro/ {
        try_files $uri =404;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location = /api/contact {
        access_log off;
        proxy_pass http://127.0.0.1:8787/api/contact;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        client_max_body_size 32k;
    }

    location = /api/analytics {
        access_log off;
        proxy_pass http://127.0.0.1:8788/api/analytics;
        proxy_set_header Host $host;
        proxy_set_header Origin $scheme://$host;
        client_max_body_size 4k;
    }

    error_page 404 /404.html;

    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
    add_header X-Frame-Options SAMEORIGIN always;
}
```

在 `nano` 中按 `Control + O` 保存，回车确认，再按 `Control + X` 退出。

启用配置：

```bash
sudo ln -sf /etc/nginx/sites-available/stefanpao.com \
/etc/nginx/sites-enabled/stefanpao.com
sudo unlink /etc/nginx/sites-enabled/default 2>/dev/null || true
```

检查并加载：

```bash
sudo nginx -t
sudo systemctl enable nginx
sudo systemctl reload nginx
```

看到 `syntax is ok` 和 `test is successful` 才算配置正确。

本机测试：

```bash
curl -I -H "Host: stefanpao.com" http://127.0.0.1/
```

正常应返回 `HTTP/1.1 200 OK`。

## 7. 配置 DNS

进入腾讯云控制台：

```text
产品与服务 → 网络 → 云解析 DNS → 权威解析 → 我的解析
```

也可以打开：[云解析 DNS 控制台](https://console.cloud.tencent.com/cns)。

点击域名名称，进入“记录管理”，点击“添加记录”。添加：

| 主机记录 | 类型 | 线路类型 | 记录值 |
|---|---|---|---|
| `@` | A | 默认 | 服务器公网 IPv4 |
| `www` | A | 默认 | 服务器公网 IPv4 |

如果域名不在列表中，检查是否登录了购买域名的腾讯云账号。如果域名不是在腾讯云注册，需要在当前注册商的 DNS 控制台配置记录，或将 DNS 服务器切换到腾讯云 DNSPod。

本地检查：

```bash
nslookup stefanpao.com
```

返回服务器公网 IP 后，访问：

```text
http://stefanpao.com
```

## 8. 配置 HTTPS

确认 HTTP 已经可以打开，并且 DNS 已生效后，在服务器执行：

```bash
sudo apt install -y snapd
sudo snap install core
sudo snap refresh core
sudo snap install --classic certbot
sudo ln -sf /snap/bin/certbot /usr/local/bin/certbot
```

申请证书并自动修改 Nginx：

```bash
sudo certbot --nginx \
-d stefanpao.com \
-d www.stefanpao.com \
--redirect
```

测试自动续期：

```bash
sudo certbot renew --dry-run
```

访问：

```text
https://stefanpao.com
```

## 9. 联系服务

如果暂时只需要静态网站，可以先不启用联系服务和匿名统计。此时页面可以访问，但联系表单接口不可用。

如果需要联系表单，创建环境文件：

```bash
sudo mkdir -p /etc/stefanpao
sudo cp /srv/stefanpao/site/server/contact-service.example.env \
/etc/stefanpao/contact.env
sudo chmod 600 /etc/stefanpao/contact.env
sudo nano /etc/stefanpao/contact.env
```

填写真实 SMTP 配置，并用以下命令生成限流密钥：

```bash
openssl rand -hex 32
```

创建 `/etc/systemd/system/stefanpao-contact.service`：

```ini
[Unit]
Description=Stefan Pao Contact Service
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/srv/stefanpao/site
EnvironmentFile=/etc/stefanpao/contact.env
Environment=PYTHONDONTWRITEBYTECODE=1
ExecStart=/usr/bin/python3 /srv/stefanpao/site/server/contact_service.py
Restart=on-failure
RestartSec=5
UMask=0077
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true

[Install]
WantedBy=multi-user.target
```

启动：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now stefanpao-contact
sudo systemctl status stefanpao-contact
curl http://127.0.0.1:8787/healthz
```

如果出现：

```text
Unit stefanpao-contact.service not found.
```

说明服务单元尚未创建，不是网站上传失败。静态网站更新时不需要重启它；只有修改了 `server/contact_service.py` 并且已经创建该服务后，才执行：

```bash
sudo systemctl restart stefanpao-contact
```

匿名统计默认关闭，除非明确启用 `PUBLIC_ANALYTICS_ENABLED=true`，否则不要启动 `stefanpao-analytics`。

## 10. 后续更新网站

### 10.1 更新网页、样式、内容或前端脚本

本地执行：

```bash
npm run build
COPYFILE_DISABLE=1 tar -czf /tmp/stefanpao-dist-new.tar.gz -C dist .
scp /tmp/stefanpao-dist-new.tar.gz \
ubuntu@你的服务器公网IP:/tmp/
```

登录服务器：

```bash
ssh ubuntu@你的服务器公网IP
```

备份旧版本：

```bash
sudo mv /srv/stefanpao/site/dist \
/srv/stefanpao/site/dist.backup-YYYYMMDD
```

解压新版本：

```bash
sudo mkdir -p /srv/stefanpao/site/dist
sudo tar -xzf /tmp/stefanpao-dist-new.tar.gz \
-C /srv/stefanpao/site/dist

sudo chown -R root:root /srv/stefanpao/site
sudo find /srv/stefanpao/site/dist -type d -exec chmod 755 {} \;
sudo find /srv/stefanpao/site/dist -type f -exec chmod 644 {} \;

sudo nginx -t
sudo systemctl reload nginx
```

不要覆盖：

```text
/etc/stefanpao/contact.env
/srv/stefanpao/private/
```

### 10.2 更新 Python 后端

本地打包并上传：

```bash
COPYFILE_DISABLE=1 tar -czf /tmp/stefanpao-server-new.tar.gz -C server .
scp /tmp/stefanpao-server-new.tar.gz \
ubuntu@你的服务器公网IP:/tmp/
```

服务器上执行：

```bash
sudo tar -xzf /tmp/stefanpao-server-new.tar.gz \
-C /srv/stefanpao/site/server
sudo systemctl restart stefanpao-contact
```

只有在统计服务已经创建并启用时，才重启统计服务。

## 11. 回滚

如果新版本有问题：

```bash
sudo rm -rf /srv/stefanpao/site/dist
sudo mv /srv/stefanpao/site/dist.backup-YYYYMMDD \
/srv/stefanpao/site/dist
sudo systemctl reload nginx
```

确认新版本稳定后，再删除旧备份。

## 12. 最终检查

```bash
sudo nginx -t
sudo systemctl status nginx
curl -I https://stefanpao.com
curl https://stefanpao.com/robots.txt
```

浏览器检查：

1. `https://stefanpao.com/` 能打开并进入中文或英文页面；
2. `/zh/`、`/en/`、项目详情、搜索、RSS 正常；
3. 不存在的地址返回自定义 404；
4. `www.stefanpao.com` 自动跳转到 HTTPS；
5. 手机端、桌面端、无痕窗口都能访问；
6. 联系表单服务已部署时，能够成功提交；
7. ICP/公安备案完成后，底部显示准确备案信息。

## 13. 常见故障

| 现象 | 可能原因 |
|---|---|
| `scp: command not found` | 改用 `scp` 或安装本地传输工具；此前命令最容易是 IP 后缺少 `:` |
| `Permission denied (publickey)` | SSH 用户名、密码、密钥或密钥权限不正确 |
| `Connection timed out` | 腾讯云防火墙未开放 TCP 22，或公网 IP 错误 |
| `/srv/.../dist` 只有 `.` 和 `..` | 临时目录没有上传成功，重新检查 SCP 命令 |
| `nginx -t` 失败 | 配置文件语法或域名路径错误，不要 reload，先修复错误 |
| 浏览器 403 | 检查 `/srv/stefanpao/site/dist` 目录和文件权限 |
| 浏览器 502 | Nginx 代理的 Python 服务没有启动；静态页面不受影响 |
| Certbot 失败 | DNS 尚未生效，或 80/443 端口未开放 |
| `Unit ...service not found` | 尚未创建对应 systemd 服务单元 |

查看 Nginx 错误：

```bash
sudo tail -n 50 /var/log/nginx/error.log
```

查看联系服务日志：

```bash
sudo journalctl -u stefanpao-contact -n 50 --no-pager
```
