# 复制操作与反馈维护指南

复制系统用于页面链接、公开邮箱与 Markdown 代码块。它属于全站共享的即时反馈，不建立分享追踪、不记录剪贴板内容，也不改变原有链接的跳转能力。

## 已接入位置

- Control：复制当前页面的完整地址；
- Contact：复制公开联系邮箱，同时保留原有邮件链接；
- Writing 与项目正文：为渲染后的代码块自动增加复制按钮。

## 标记规则

- `data-copy-page`：复制当前 `window.location.href`；
- `data-copy-text`：复制元素声明的公开文本；
- `data-copy-kind`：只使用 `page`、`email` 或 `code`，用于选择反馈文案；
- 代码块由共享组件自动增强，不在 Markdown 中手写按钮。

## 交互规则

1. 复制成功后显示当前语言的短反馈，并让触发控件短暂进入完成状态。
2. 反馈使用 `aria-live="polite"`，不抢占键盘焦点。
3. 首选 Clipboard API；不可用时回退到临时文本域，不要求访客授予额外权限。
4. 失败时保留原内容和原链接，并显示明确失败反馈。
5. 复制控件必须是原生 `button`；不能把复制行为隐含在普通链接点击中。
6. 代码按钮只复制代码本身，不包含按钮文字。

## 隐私与统计

- 不读取访客剪贴板；
- 不把复制内容发送到分析或联系服务；
- 不写入 Cookie、Local Storage 或 Session Storage；
- 可以统计匿名的“复制操作发生”事件，但不得包含被复制的字符串。本阶段不启用该统计。

## 检查

修改复制行为后执行：

```bash
npm run check
npm run build
.venv/bin/python tests/clipboard_feedback_phase.py
```
