---
language: en
translationKey: cursed-canvas
slug: cursed-canvas
title: The Cursed Canvas
subtitle: A lightweight AI-driven text adventure
summary: Players enter a cursed museum, explore three painted worlds, complete tasks, and converse with AI-driven artist characters. It is also my most complete experiment in narrative, aesthetics, and technical boundaries.
group: signature
status: complete
years: ["2026"]
roleTags: [design, development, ai]
period: 2026.06 – 2026.07
role: Two-person team; project design and full-stack development
stack: [Python, Flask, JavaScript, DeepSeek API, Local Model]
themes: [Narrative Design, AI Characters, State Systems, Experience Iteration]
topics: [game-design, ai-interaction, interaction-design]
evidence:
  - label: Public code
    value: Modular web game with complete run instructions
  - label: Experience structure
    value: Three painted worlds, quest tracking, character memory, and story export
process:
  - id: experience-continuity
    kind: decision
    title: Judging directions by continuity
    situation: Different interface and narrative directions were retained and compared during development.
    decision: Keep the direction in which dialogue, quests, and scenes advance the story together.
    reason: Choices were judged by atmospheric continuity, character credibility, and whether player actions changed the later experience.
    result: The current version places sessions, inventory, quest tracking, and character memory inside one persistent state.
links:
  - label: GitHub Repository
    url: https://github.com/Stefan-Antonio-Pao/CMP_the-cursed-canvas
featured: true
order: 1
disclosure: public
updatedAt: 2026-07-22
---

## Starting point

This project studies the role of generative AI inside a narrative system. The player enters a cursed museum and explores worlds formed by _The Starry Night_, _The Great Wave off Kanagawa_ and _Impression, Sunrise_, where dialogue, quests, and space advance the story together.

## Role and constraints

I led project design and full-stack development. Within a course schedule and a two-person team, the browser-based work combines an API, a local language model, and a lightweight classifier with one persistent game state.

## Completed work

The current version includes session persistence, inventory and quest tracking, NPC dialogue memory, and Markdown / PNG story export. The repository includes run instructions; later records will add demonstrations, tests, and a design retrospective.
