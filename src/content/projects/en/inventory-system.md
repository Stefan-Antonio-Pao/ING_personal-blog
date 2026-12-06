---
language: en
translationKey: inventory-system
slug: inventory-system
title: Inventory Management System
subtitle: A dependency-free multi-entity Java domain model
summary: Suppliers, warehouses, and products form a bidirectional domain model with capacity calculation and object-graph persistence—a compact test of modeling and end-to-end verification.
group: engineering
status: complete
years: ["2025"]
roleTags: [design, development, testing]
period: "2025.01"
role: Two-person course project; project design and complete development
stack: [Java, OOP, Flat-file Persistence, Testing]
themes: [Domain Modeling, Persistence, Referential Consistency, End-to-end Validation]
topics: [software-systems]
evidence:
  - label: Domain behavior
    value: Multi-entity bidirectional relationships and live warehouse capacity calculation
  - label: Persistence
    value: Flat-file serialization and full object-graph reconstruction
links: []
featured: false
order: 5
disclosure: public
updatedAt: 2026-07-22
---

## Problem and structure

The system maintains relationships among suppliers, warehouses, products, and an aggregate manager while keeping serial numbers, capacity, and occupancy consistent after every operation.

## Engineering judgment

I designed the multi-entity Java domain model and a flat-file persistence flow. Saving serializes the complete object graph; loading reconstructs the bidirectional relationships among its entities.

## Validation

Simulation tests cover creation, association, saving, loading, and statistics. This course engineering project verifies domain modeling, referential consistency, and complete object-graph recovery.
