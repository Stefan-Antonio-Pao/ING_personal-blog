from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


nginx = (ROOT / "deploy/nginx/stefanpao-site.conf.example").read_text(encoding="utf-8")
contact = (ROOT / "deploy/systemd/stefanpao-contact.service").read_text(encoding="utf-8")
analytics = (ROOT / "deploy/systemd/stefanpao-analytics.service").read_text(encoding="utf-8")
guide = (ROOT / "docs/production-deployment.zh-CN.md").read_text(encoding="utf-8")
secret_check = (ROOT / "scripts/check-public-secrets.mjs").read_text(encoding="utf-8")

for marker in (
    "root /srv/stefanpao/current/public;",
    "try_files $uri $uri/ $uri/index.html =404;",
    "access_log off;",
    "location = /api/contact",
    "proxy_pass http://127.0.0.1:8787/api/contact;",
    "client_max_body_size 32k;",
    "location = /api/analytics",
    "proxy_pass http://127.0.0.1:8788/api/analytics;",
    "client_max_body_size 4k;",
    "proxy_hide_header Set-Cookie;",
    "expires 1y;",
    "add_header Content-Security-Policy \"frame-ancestors 'none'\" always;",
    "add_header X-Frame-Options \"DENY\" always;",
):
    require(marker in nginx, f"Nginx deployment template is missing: {marker}")

require("stefanpao.com www.stefanpao.com" in nginx, "Nginx template must name both public hosts")
require("ssl_certificate" not in nginx, "TLS certificate paths must stay owned by the production host")
require("${" not in nginx, "Nginx include must not contain unresolved shell-style placeholders")
require("root /srv/stefanpao/current;" not in nginx, "Nginx must not expose the release app directory")
require("(?!well-known" in nginx, "Nginx hidden-file protection must preserve ACME challenges")

for name, unit, env_file, script in (
    ("contact", contact, "/etc/stefanpao/contact.env", "server/contact_service.py"),
    ("analytics", analytics, "/etc/stefanpao/analytics.env", "server/analytics_service.py"),
):
    for marker in (
        "User=stefanpao-web",
        "Group=stefanpao-web",
        f"EnvironmentFile={env_file}",
        "WorkingDirectory=/srv/stefanpao/current/app",
        f"ExecStart=/usr/bin/python3 /srv/stefanpao/current/app/{script}",
        "Restart=on-failure",
        "UMask=0077",
        "NoNewPrivileges=true",
        "ProtectSystem=strict",
        "ProtectHome=true",
        "ReadWritePaths=/srv/stefanpao/private",
    ):
        require(marker in unit, f"{name} unit is missing: {marker}")
    require("Environment=" not in unit, f"{name} unit must not embed production environment values")

for marker in (
    "deploy/nginx/stefanpao-site.conf.example",
    "deploy/systemd/stefanpao-contact.service",
    "deploy/systemd/stefanpao-analytics.service",
    "nginx -t",
    "systemd-analyze verify",
    "PUBLIC_ANALYTICS_ENABLED=false",
    "沪ICP备2026034980号-1",
    "回滚",
):
    require(marker in guide, f"Production deployment guide is missing: {marker}")

require(re.search(r"roots\s*=\s*\[[^\]]*['\"]deploy['\"]", secret_check, re.S), "Secret scan must include deploy/")

for path in (ROOT / "deploy").rglob("*"):
    if not path.is_file():
        continue
    value = path.read_text(encoding="utf-8")
    require("124.221." not in value, f"Deployment template exposes a server address: {path.relative_to(ROOT)}")
    require("CONTACT_RATE_SECRET=" not in value, f"Deployment template embeds a contact secret field: {path.relative_to(ROOT)}")

print("Production deployment readiness checks passed.")
