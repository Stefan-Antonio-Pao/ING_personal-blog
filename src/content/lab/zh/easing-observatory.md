---
language: zh
translationKey: easing-observatory
slug: easing-observatory
title: 缓动观测台
summary: 在同一条轨道上比较三组非线性缓动，调整持续时间并重播运动过程。
status: live
recordedAt: 2026-07-23
updatedAt: 2026-07-23
controls:
  - 选择缓动曲线
  - 调整动画时长
  - 重播轨道
sourceHref: '#easing-source'
componentKey: easing-observatory
staticCover: easing-curve-track
loadPolicy: inline
performance: low
compatibility:
  - Chromium 96+
  - Safari 15.4+
  - Firefox 98+
topics: [interaction-design, web-development]
publicationStatus: published
disclosure: public
order: 1
---

这个实验记录主站动效使用的三种节奏。观测点沿固定轨道移动，便于比较起步、加速、制动与抵达时的差异。

系统开启“减少动态”后，观测点会直接抵达终点，曲线参数和持续时间仍可调整。
