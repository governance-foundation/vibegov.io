---
slug: what-we-learned-building-vibegov-in-2026
title: "The morning after the agent finished"
authors: [VibeGov_team]
tags: [governance, ai-agents, delivery]
description: "What we learned building VibeGov in 2026, why those lessons shaped V2 and how to try the working draft in one prompt."
image: /img/heroes/docs/intro-hero.jpg
---

Imagine opening your project tomorrow morning. The agent you worked with yesterday is gone. Its last message says the problem is fixed. Your customer says it’s still happening.

Where do you look first?

That question has changed the way we think about VibeGov. We spent much of 2026 working out how to help an AI assistant pick up a project and do useful work. As the year closes, we’re just as interested in what the next person can establish after the assistant leaves.

<!-- truncate -->

## March was about getting started

Our first website commit on 10 March set up the documentation site and its publishing pipeline. An early challenge was surprisingly ordinary. You could have a good set of engineering practices and still spend the beginning of every conversation teaching an assistant how your project worked.

So we gave the assistant a place to start. A single prompt could point it at the project’s intent, the specifications and the rules that mattered to the people maintaining it.

By May we were writing about [death by a thousand prompts](/blog/how-to-avoid-death-by-1000-prompts). Each reminder looked reasonable on its own. Check the existing decision. Find the issue. Run the test. Explain what remains open. Add up those reminders across a week and the human was quietly carrying the project’s operating instructions from one conversation to the next.

We still want the first prompt to be short. We’ve learned that the real test comes when you open the second conversation.

## What did “saved” actually mean?

Take a small example from our validation work. Someone turns off notifications, clicks Save and sees a success message. The switch stays off. An agent takes a screenshot and reports a pass.

Then the customer signs in again. Notifications are back on.

The screenshot is useful. It shows what the interface displayed. To establish that the preference survived, someone needs to read it back from a fresh session. That small difference changes the test you write, the evidence you keep and the answer you give the customer.

It also changes the handover. Leave the next person a screenshot and they have to rediscover the question. Leave them the build, the setting, the fresh-session result and the unresolved discrepancy, and they can start investigating the failure.

That example now has a place in our test fixtures. A simulated save can succeed on screen while the stored value stays unchanged. It gives us a way to check whether our assessment catches a misleading success report.

## October taught us what needs to survive

In October we published [Stop Keeping Your AI Agents Alive](/blog/stop-keeping-your-ai-agents-alive). We were thinking about work that spans many short assignments. When one worker finishes and another takes over, who knows which decisions still apply? Who checks what the first worker delivered? Who has permission to continue?

A long conversation can contain answers to all three questions and still leave them inaccessible to the next person. We started treating the handover itself as part of the work. Someone owns the outcome. A worker has a bounded assignment. The evidence stays where an authorised successor can inspect it.

In December, [First Glance Canvas](/blog/first-glance-canvas-trail-guide) gave us another way to see this. Before rebuilding a site, a team can look at the actual pages, identify the patterns worth keeping and discuss what belongs in the new design system. A familiar block on an old page might represent years of decisions about what customers need. Generating its replacement is easy compared with discovering why it was there.

## A mistake in our own rulebook

While preparing V2, we found two rules called GOV-11. One covered durable project knowledge. The other covered delegated work. The second existed in the repository but was missing from the published rule list.

Imagine telling a new assistant to follow GOV-11. Both assistants could faithfully follow the reference and come away with different responsibilities.

In the draft, knowledge keeps GOV-11 and delegation becomes GOV-15. We also added a check that compares the rule files with the index, navigation and published pages. That’s the kind of improvement we want a year of experience to leave behind. The next person shouldn’t need to remember our mistake.

## What if the next model already knows how to do the work?

That’s the question behind the [VibeGov V2 working draft](/docs/standard).

Suppose tomorrow’s model can plan a migration, write the change, test it and repair a failure without asking for help. It still needs to know who can authorise the migration, which customer promises must survive and what evidence the organisation will accept before switching over.

Those questions travel well. A researcher taking over an analysis needs the permitted dataset and the method behind a published count. An operations team reconciling stock needs to know whether both locations recorded the same movement. Neither team needs our preferred Git branches.

V2 puts those shared responsibilities in a small core and keeps the engineering details in a profile. We’ve included examples from all three kinds of work so people can challenge that separation. A passing example tells us something about the record. We still have to observe a real system before making claims about its behaviour.

## One thing to try before the year ends

Choose a piece of work you know well. Give your assistant this prompt.

```text
Adopt VibeGov V2 from https://vibegov.io/agent.txt for this project. Inspect existing work and authority, preserve local decisions, apply the appropriate profile within my permissions, verify adoption and report gaps. Ask only about material decisions you cannot resolve from records.
```

Then open a fresh conversation and ask, “What did we agree to do, what can you prove, and what still needs my decision?”

Check the answer against the project. If it misses something important, look for the first place where a decision existed only in somebody’s head or in a chat the next person couldn’t see.

That’s where we’d start in 2027.

Thank you to everyone who tried VibeGov this year, challenged an assumption or asked what “done” really meant. If you try the draft, [tell us where the handover broke](/docs/feedback-intake). A concrete example of what the next person couldn’t recover is especially useful.
