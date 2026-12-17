---
purpose: copy-ready portfolio and profile material
last_verified: 2026-09-03
---

# Portfolio content

Use these as starting points. Keep the source links in nearby case studies, and refresh dated metrics before publishing.

## Location rule

Location is a fact, not a selling point. Do not introduce or position Sohel with "based in Dhaka", "Dhaka-based", "an engineer in Dhaka", or similar. Keep the city and country out of headlines, taglines, role lines, bio openings, summaries, and meta descriptions. Mention Dhaka or Bangladesh only where the passage is about his origin or where he lives, such as the story of how he started or a sentence like "I live in Dhaka and work remotely", or as plain logistics: a résumé location field, a time zone, or a local-time clock. The verified location itself is recorded in [identity.md](identity.md).

## One-line position

Lead full-stack engineer who builds B2B platforms and mobile apps end to end, from interface to release: frontend, API and backend, data, infrastructure, and the security that runs through all of them.

## Positioning rule

Lead with what Sohel delivers and why it matters to a business, not with the libraries he used. Name a technology only where a reader needs it: a résumé tool line, a project's tags, or a technical case study. Prefer broadly recognized names (TypeScript, React, React Native, PostgreSQL, AWS, Terraform) over implementation choices such as Bun, Elysia, TanStack, or Drizzle, which belong in [technical-skills.md](technical-skills.md), not in headlines, bios, or summaries.

## Short bio

Sohel Islam Imran is a Lead Full Stack Engineer at Kuno, a B2B professional-development platform. He carries product problems from the first screen to a production release, with the permissions, data, and tests that let a business depend on them. His path began with web development in late 2020, moved through nearly three years of mobile product work, and now covers full-stack architecture, security, and delivery.

## Medium bio

Sohel Islam Imran is a Lead Full Stack Engineer at Kuno. He follows product problems through interface behavior, backend services, data, authorization, infrastructure, and release. His Kuno work spans B2B learning workflows, application security, testing, cloud deployment, and operational tooling. Before Kuno, he spent nearly three years building a React Native events product at Tilleli. He also created `expo-in-app-updates`, an open-source Expo module distributed through npm.

## Personal introduction

I started learning web development in late 2020 after my family used its savings to buy my first computer. My first professional opportunity was an unpaid React Native internship in 2021. Since then, the work has expanded from mobile interfaces into full-stack product systems, security, infrastructure, and releases. Today I work as a Lead Full Stack Engineer at Kuno and maintain open-source tools for Expo and the terminal.

## LinkedIn About draft

I work as a Lead Full Stack Engineer at Kuno, a B2B professional-development platform. I build the features companies rely on and the parts that make them safe to run: enterprise sign-in, per-company permissions, data that survives schema changes, automated tests, and releases that can be rolled back.

I tend to follow one product problem through the whole system. Recent work spans learner and company workflows, identity and access, application security, automated testing, cloud deployment, and release coordination.

I began in 2021 with React and React Native. Before Kuno, I spent nearly three years on a Firebase-backed mobile events product and its app-store delivery. I also created `expo-in-app-updates`, a Kotlin, Swift, and TypeScript Expo module.

I live in Dhaka and work remotely.

## Underrepresented strengths

Each of these is grounded in the evidence base and was missing or buried in earlier copy. Use them where they fit the reader.

- **Enterprise readiness.** Single sign-on, account linking, per-company roles, and data isolation on a shared platform: the features that let a B2B product sell to companies. Evidence: [kuno.md](project-details/kuno.md), identity and application security.
- **AI integration without ML claims.** AI services integrated into assessment and content workflows with privacy-aware error reporting. Always pair with "integrates, does not train models". Evidence: [kuno.md](project-details/kuno.md), AI, analytics, and observability; [technical-skills.md](technical-skills.md), evidence limits.
- **AI-assisted engineering with review.** Much of the recent Kuno work was Cursor-agent assisted and team-reviewed, and Android Mac Display was built with an AI agent. Frame it as directing agents while keeping review discipline, not as autonomous output. Evidence: [engineering-impact.md](engineering-impact.md).
- **Long remote collaboration.** Remote since 2021, with Tilleli's team in New Jersey and Kuno's team in Paris. Evidence: [tilleli.md](project-details/tilleli.md), [kuno.md](project-details/kuno.md).
- **Staying power.** Nearly three years with Tilleli and three years with Kuno, growing from intern to lead in under five years. Evidence: [career-history.md](career-history.md).
- **Markets beyond English.** English and French product, generated documents, and errors. Evidence: [technical-skills.md](technical-skills.md), localization.
- **Developer-facing API design.** `expo-in-app-updates` hides two different platform mechanisms behind one small API that other teams install. Evidence: [expo-in-app-updates.md](project-details/expo-in-app-updates.md), [achievements.md](achievements.md).
- **Team feedback loops.** Faster repository checks and broader automated coverage. Evidence: [engineering-impact.md](engineering-impact.md).

## Case-study angles

### Kuno: safer product lifecycles

With employer approval, frame the case study around one generalized end-to-end workflow. Show the user state, server rule, data boundary, test coverage, rollout, and operational check without naming private systems or findings.

### Kuno: delivery as a system

With employer approval, connect deployment identity, release coordination, rollback, secret handling, and operational safeguards. Describe implemented behavior, not incident reduction or reliability gains without measurements.

### Tilleli: growing with one product

Show the move from internship to sustained React Native responsibility, Firebase integrations, payments/search/maps, and app-store delivery. Avoid unverified user or revenue numbers.

### expo-in-app-updates: platform differences behind one API

Explain why Android and iOS need different update mechanics, how the module exposes those differences safely, and what adoption signals show. Use a dated npm download period instead of a floating "weekly downloads" number.

## Claims to avoid

- "Built Kuno alone" or "defined every technical decision."
- "Machine-learning engineer" or "built the AI models."
- Kuno customer, revenue, retention, or adoption metrics.
- Formal engineering-management or direct-report claims.
- A college degree or a permanent "no college" label.
- Treating closed but unmerged external pull requests as shipped contributions.
