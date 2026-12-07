---
slug: first-glance-canvas-trail-guide
title: "First Glance Canvas: review a site before you rebuild it"
authors: [VibeGov_team]
tags: [first-glance, design-systems, migration, ai-agents]
description: "Walk through a synthetic site migration, from responsive evidence and target components to dependencies and human feedback."
---

When two pages use different versions of the same component, a migration review needs to answer one practical question. Can one change cover both pages, and what does each page still need before it can ship?

Trail Guide is a synthetic site that makes that question easy to explore. Its directory and safety pages both use linked tiles with secondary labels. The target tile list can cover both if it gains one optional field. Difficulty filtering is separate work, and the directory still has an open question about its trail feed.

<!-- truncate -->

## Follow the evidence

1. In the **First Glance Canvas**, open **Find a trail** and inspect the **Trail results** section across the available viewports.
2. Open **Linked tiles** in the **Component Catalog** to compare where it appears and how it maps to the target. The **Design System** gives you the colour, type and component reference.
3. In the **Build Plan**, open **Support secondary labels in tile lists**. The Gantt chart shows what depends on the change. The work item links back to both occurrences and includes acceptance criteria.
4. Use **Give Feedback** on a page, section, component or work item. The **Feedback Console** keeps the evidence link with each review and lets you export the reviews as JSON.

[Open the hosted Trail Guide example](https://vibegov.io/examples/trail-guide/dashboard.html).

## Run your own review

The versioned bundle includes two agent skills. **Design System Discovery** catalogs what the target system offers. **Site Import Analysis** inventories the source site and maps its pages and components to that catalog. Their shared workflow produces the evidence and dependencies that First Glance displays. The bundle includes the same Trail Guide inputs as the hosted walkthrough and runs locally after Python dependencies are installed.

[Download the First Glance bundle](https://github.com/governance-foundation/vibegov.io/releases/latest/download/vibegov-first-glance.zip) · [Copy the prompt for your agent](/docs/release-artifact-and-test-prep/#copy-a-prompt-for-your-agent) · [Find both skills in the agent index](/skills/index.json).
