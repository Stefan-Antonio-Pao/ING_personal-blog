---
language: zh
translationKey: lumiread
slug: lumiread
title: 光语伴读
subtitle: 隐私优先的离线儿童绘本伴读应用
summary: 在 Android 端侧完成 OCR 矫正、苏格拉底式问答与多轮互动，让网络不稳定地区的儿童也能使用可理解、可陪伴的阅读工具。
group: impact
status: complete
years: ["2026"]
roleTags: [design, ai, testing]
period: 2026.05 – 2026.06
role: 3 人团队；负责项目设计、提示词工程与测试
stack: [Kotlin, Gradle, Gemma, Android]
themes: [AI 教育, 离线优先, 隐私, 阅读陪伴]
topics: [ai-in-education, ai-interaction, local-first, privacy-first]
evidence:
  - label: 端侧能力
    value: 本地 OCR 矫正、苏格拉底式问答与多轮交互
  - label: 比赛阶段
    value: Google Gemma Developer Hackathon 2026 半决赛路演
links:
  - label: GitHub Repository
    url: https://github.com/Stefan-Antonio-Pao/ARC_luminosity-reader
featured: false
order: 4
disclosure: public
updatedAt: 2026-07-22
---

## 情境与真实问题

许多 AI 阅读工具依赖持续联网，并默认儿童能够理解统一难度的解释。LumiRead 关注边远地区、无网络场景与儿童隐私，把核心能力尽量留在设备本地。

## 设计判断

应用区分 Kid / Parent 两种模式，支持三个年龄段、中英双语输出与离线词典。OCR 结果先在本地完成识别矫正，再进入对话与阅读环节。

## 我的角色与验证

我负责项目设计、提示词工程与测试。项目完成 Google Gemma Developer Hackathon 2026 半决赛路演，并形成了可离线演示的 Android 原型。
