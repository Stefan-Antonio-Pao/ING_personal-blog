# 隐私页与无 Cookie 匿名统计维护指南

## 实施边界

本阶段遵循 `docs/website-redesign-design-brief-v2.zh-CN.md` 第 14 节：不使用广告、跨站追踪、指纹识别或第三方营销脚本。统计默认关闭，联系信息与统计数据库均位于公开目录之外。

工程选择参考以下官方材料：

- [《中华人民共和国个人信息保护法》](https://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm)：第六条要求目的明确并采取影响最小的方式，第七条要求公开透明，第十七条要求说明目的、方式、种类和保存期限；
- [欧盟电子隐私指令 2002/58/EC 第 5(3) 条](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A02002L0058-20091219)：终端设备中的信息存取通常需要清晰告知与同意，通信传输或用户明确请求服务所严格必需的存取除外；
- [EDPB Guidelines 2/2023 final version](https://www.edpb.europa.eu/documents/guideline/guidelines-22023-on-technical-scope-of-art-53-of-eprivacy-directive_en)：追踪技术范围不限于传统 Cookie。
- [web.dev：Core Web Vitals 阈值](https://web.dev/articles/defining-core-web-vitals-thresholds)：LCP、INP 与 CLS 的分级依据；
- [W3C Performance Timeline Entry Types Registry](https://www.w3.org/TR/timing-entrytypes-registry/)：浏览器性能条目的标准登记与支持范围。

本指南记录工程实现，不替代针对实际部署地区、服务器日志、邮件供应商和运营方式的专业法律审查。

与静态站、联系服务、Nginx、systemd、原子发布和回滚合并部署时，以 `docs/production-deployment.zh-CN.md` 为总清单；本文件继续负责聚合字段、浏览器尊重信号和保留期限。

## 前端状态

构建变量见 `.env.example`：

```dotenv
PUBLIC_ANALYTICS_ENABLED=false
PUBLIC_ANALYTICS_ENDPOINT=/api/analytics
PUBLIC_SITE_VERSION=0.1.0
```

- 默认 `false`：页面仍显示隐私说明，但不发送统计请求；
- 只有确认后端、反向代理和保留策略都已部署后才改为 `true` 并重新构建；
- 接口必须同源。前端发现跨域地址时直接停止发送；
- Do Not Track 为 `1` 或 Global Privacy Control 为 `true` 时停止发送；
- 前端不会为统计写入 Cookie、`localStorage`、`sessionStorage`、访客 ID 或会话 ID。

网站功能使用的本地偏好只有：

| 键 | 用途 |
|---|---|
| `archive-language` | 中文或英文界面 |
| `archive-theme` | 深夜、晨曦或跟随系统 |
| `archive-effects` | 自动、丰富或宁静效果 |

## 聚合数据模型

`server/analytics_service.py` 只创建一张表：

```text
analytics_daily(day, metric, value, count)
```

一次页面访问会分别增加 `page`、`language`、`theme`、`effects`、`device`、`browser` 和 `version` 的独立计数。数据库中没有单次事件行，不能把这些维度重新拼回一位访客或一次浏览过程。

允许的事件只有：页面访问、首页进入、导航、音乐按钮、搜索结果有无、偏好切换、资源类别错误，以及页面加载与 Core Web Vitals 的区间分级。浏览器只发送指标名和 `good / needs-improvement / poor`，不会发送毫秒、布局偏移原值或交互持续时间。搜索词、表单内容、资源 URL、完整 User-Agent、原始 IP、精确位置、精确性能值和任意自由文本会被服务端字段白名单拒绝。

性能分级如下：

| 指标 | 良好 | 需改进 | 较差 | 说明 |
|---|---:|---:|---:|---|
| 页面加载 | ≤ 2,000 ms | ≤ 4,000 ms | > 4,000 ms | 本站内部观察区间 |
| LCP | ≤ 2,500 ms | ≤ 4,000 ms | > 4,000 ms | Core Web Vitals |
| INP | ≤ 200 ms | ≤ 500 ms | > 500 ms | Core Web Vitals |
| CLS | ≤ 0.1 | ≤ 0.25 | > 0.25 | Core Web Vitals |

页面加载的精确时间与 LCP、INP、CLS 原值只在当前页面内用于分桶，页面离开后即丢弃。浏览器不支持相应 Performance Observer 条目时跳过该项，不用替代字段推断。

## 私有服务部署

环境变量示例位于 `server/analytics-service.example.env`。服务只使用 Python 标准库：

```dotenv
ANALYTICS_DB_PATH=/srv/stefanpao/private/analytics.sqlite3
ANALYTICS_ALLOWED_ORIGINS=https://stefanpao.com
ANALYTICS_RETENTION_DAYS=180
```

```bash
python3 /srv/stefanpao/site/server/analytics_service.py
```

默认绑定 `127.0.0.1:8788`，健康检查为 `GET /healthz`。SQLite 应放在 `/srv/stefanpao/private/` 等 Web 根目录之外。

Nginx 同源代理示例：

```nginx
location = /api/analytics {
    access_log off;
    proxy_pass http://127.0.0.1:8788/api/analytics;
    proxy_set_header Host $host;
    proxy_set_header Origin $scheme://$host;
    client_max_body_size 4k;
}
```

分析接口的位置必须关闭访问日志，避免代理层另行保存 IP、完整请求时间和 User-Agent。站点其他访问日志也需要按实际用途单独审计与设置保留期。

## 查看与清理

```bash
python3 server/analytics_admin.py summary --days 30
python3 server/analytics_admin.py summary --days 30 --metric page
python3 server/analytics_admin.py overview --days 30
python3 server/analytics_admin.py export /srv/stefanpao/private/analytics-export.csv
python3 server/analytics_admin.py purge-expired
```

默认保留 180 天，每次写入与 `purge-expired` 都会删除过期日聚合。导出文件仍属于私有运维资料，不进入 Git 或公开目录。

本地 Archive Studio 的“统计观察”复用相同管理边界，提供 7 / 30 / 90 / 180 天趋势、页面与事件汇总、语言 / 主题 / 效果 / 设备 / 浏览器比例、版本分布、资源错误类别，以及页面加载、LCP、INP、CLS 的三级分布。观察台只读取 `analytics_daily` 的独立聚合项，不显示精确性能值，也不能把不同维度还原为一位访客或一次浏览。CSV 导出写入 `private/exports/`；保留期清理要求二次确认。Studio 不会因此开启公开端统计，是否收集仍只由 `PUBLIC_ANALYTICS_ENABLED` 控制。

## 联系记录

联系服务默认 `CONTACT_RETENTION_DAYS=365`。每次新提交以及管理端读取、列表和导出历史前都会清理数据库中过期记录，管理端也提供 `purge-expired`。邮件账户与备份应配置相同或更短的保留策略；若实际配置不同，必须先修订隐私页，再上线表单。

## 上线前检查

1. 保持 `PUBLIC_ANALYTICS_ENABLED=false` 完成首次静态构建，确认没有 `/api/analytics` 请求；
2. 部署私有服务，验证数据库只有 `day / metric / value / count` 四列；
3. 检查 Nginx、进程管理器和外围防护没有记录分析接口的 IP 或 User-Agent；
4. 用允许与未允许的 Origin 分别请求接口；
5. 验证带任意额外字段、搜索词、URL 查询参数或超大请求会被拒绝；
6. 验证 DNT 与 GPC 阻止前端发送；
7. 确认中英文隐私页显示的启用状态与构建变量一致；
8. 启用统计并重新构建，完成一次页面访问、搜索有无结果和资源错误测试；
9. 验证性能请求只含 `metric` 与 `bucket`，并确认数据库没有精确性能值；
10. 验证 180 天聚合与 365 天联系记录清理；
11. 重新核对邮件、备份、CDN、服务器和域名服务商实际保留的数据。
