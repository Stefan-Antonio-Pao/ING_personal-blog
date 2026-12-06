---
language: zh
translationKey: cursed-canvas
slug: cursed-canvas
title: 被诅咒的画布
subtitle: AI 驱动的轻量化文字冒险游戏
summary: 玩家进入被诅咒的博物馆，在三幅名画世界中探索、完成任务并与 AI 驱动的艺术家角色对话；它也是我对叙事、审美与技术边界最完整的一次实验。
group: signature
status: complete
years: ["2026"]
roleTags: [design, development, ai]
period: 2026.06 – 2026.07
role: 2 人团队；负责项目设计与全栈开发
stack: [Python, Flask, JavaScript, DeepSeek API, Local Model]
themes: [叙事设计, AI 角色, 状态系统, 体验迭代]
topics: [game-design, ai-interaction, interaction-design]
evidence:
  - label: 公开代码
    value: 模块化网页游戏与完整运行说明
  - label: 体验结构
    value: 三个画作世界、任务追踪、角色记忆与故事导出
process:
  - id: experience-continuity
    kind: decision
    title: 用体验连续性判断方案
    situation: 开发中保留并比较了不同的界面与叙事方向。
    decision: 保留能让对话、任务和场景共同推进故事的方向。
    reason: 取舍以氛围是否连贯、人物是否可信，以及玩家行动能否改变后续体验为标准。
    result: 当前版本把会话、背包、任务追踪与角色记忆放进同一套持续状态。
links:
  - label: GitHub Repository
    url: https://github.com/Stefan-Antonio-Pao/CMP_the-cursed-canvas
featured: true
order: 1
disclosure: public
updatedAt: 2026-07-22
---

## 创作起点

这个项目研究生成式 AI 在叙事系统中的位置。玩家进入一座被诅咒的博物馆，探索由《星月夜》《神奈川冲浪里》与《日出·印象》形成的世界；对话、任务和场景共同推动故事。

## 角色与约束

我负责项目设计与全栈开发。作品采用网页形态，在课程周期和两人协作条件下，将 API、本地语言模型与简单分类器组合进同一套游戏状态中。

## 完成情况

当前版本包含会话持久化、背包与任务追踪、NPC 对话记忆，以及 Markdown / PNG 故事导出。项目仓库提供运行说明，后续档案将继续补充演示、测试记录与设计复盘。
