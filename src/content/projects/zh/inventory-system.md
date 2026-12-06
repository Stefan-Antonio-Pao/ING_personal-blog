---
language: zh
translationKey: inventory-system
slug: inventory-system
title: 库存管理系统
subtitle: 无外部依赖的多实体 Java 领域模型
summary: 围绕供应商、仓库与商品建立双向关联、容量计算和对象图持久化，用一个紧凑项目验证面向对象建模与端到端测试。
group: engineering
status: complete
years: ["2025"]
roleTags: [design, development, testing]
period: "2025.01"
role: 2 人课程项目；负责项目设计与全部开发
stack: [Java, OOP, Flat-file Persistence, Testing]
themes: [领域建模, 数据持久化, 关系一致性, 端到端验证]
topics: [software-systems]
evidence:
  - label: 领域能力
    value: 多实体双向关联与仓库容量实时计算
  - label: 持久化
    value: 平面文件序列化与完整对象图重建
links: []
featured: false
order: 5
disclosure: public
updatedAt: 2026-07-22
---

## 问题与结构

项目需要同时维护供应商、仓库、商品和管理聚合器之间的关系，并保证容量、占用率和序列号在操作后保持一致。

## 工程判断

我使用 Java 建立多实体领域模型，并自建基于平面文件的持久化流程。保存时序列化完整对象图，加载时重新建立实体之间的双向关联。

## 验证

模拟测试覆盖了创建、关联、保存、加载与统计流程。它是一项课程工程项目，用于验证领域建模、关系一致性与完整对象图恢复。
