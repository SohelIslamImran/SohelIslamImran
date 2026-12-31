# Hiring and UX review (r7)

## 1. Scores

- **Design: 8.7**
- **Owner's material (evidence, screenshots, facts): 7.1**
- **Overall: 8.3**

| Page                | Score |
| ------------------- | ----- |
| Home                | 8.5   |
| Work                | 8.2   |
| Kuno                | 8.0   |
| Tilleli             | 7.9   |
| expo-in-app-updates | 8.9   |
| Other projects      | 7.9   |
| Story               | 8.8   |
| Résumé              | 9.0   |
| Links               | 8.4   |
| Field notes         | 6.8   |
| 404                 | 9.0   |

| Home section             | Score |
| ------------------------ | ----- |
| Hero                     | 8.9   |
| Work                     | 8.6   |
| Quote                    | 8.0   |
| Experience               | 8.0   |
| What a feature stands on | 8.6   |
| About                    | 8.7   |
| Contact and footer       | 9.0   |

**10 seconds:** excellent. Name, current title, availability, location and a clear claim are visible without scrolling.
**1 minute:** good. Kuno, Tilleli and a widely downloaded package are clear. What changed because of him is not.
**5 minutes:** he reads as careful and broad, but I can't judge the scale of what he led.

## 2. Findings

**1. Major (design). The site hides his best product pages. Home, Work, project pages and Links.**
`apps.sohelislamimran.com` has polished pages with playable demos for SDM, GPhotos, Rizq and Remac, and GPhotos has a "Download for Mac" button. I checked every link on Home, Work, the SDM and GPhotos projects, and Links: none goes there. Remac is missing from Work.
Fix: add "Try the demo" to those projects and one "My apps" link on Work (if leaving them unlinked was deliberate, reconsider it). First settle two conflicts: SDM is "Released" here but "Personal build" there, and Rizq is an iPhone zakat app here but an iPhone and web spending app there.

**2. Major (material). No shipped screen for either employer. Home, Work, Kuno and Tilleli, all viewports.**
Kuno is a drawing with grey bars; Tilleli is a ticket. Under "Work I've shipped", that raises doubt.
Fix: keep the drawings as covers and add two or three approved screens to each project. If they can't be shown, say so in one line.

**3. Major (material). The lead role has duties, not outcomes. Home, Kuno and Résumé.**
"Build features", "Help coordinate releases", "Contributed to the delivery side". There is no team size, decision owned, or result. Kuno's invite demo is excellent but simulated, and the list below it could fit many B2B platforms.
Fix: add about 120 words on one real decision: the risk, the options, his choice, the tradeoff and what happened. State the team size if it can be shared. Invent nothing.

**4. Minor (design). The current job comes last. Home experience, worst at 390px.**
The order is Bugfixers, Tilleli, Kuno. On a phone the section starts about 4,280px down and is about 1,730px tall, so the open Lead role follows a three-month 2021 job.
Fix: put the newest first, as the Résumé does.

**5. Minor (material). Tilleli says "Released on iOS and Android" with no store link.**
Fix: link the listing, or say it is no longer available.

**6. Minor (design). The six layers are over-explained. Hero, projects, Story and Résumé.**
Strong on Home and Kuno, a template by the third project. expo-import-cost and Android Mac Display each show five empty layers. SDM labels API as "API" and Data as "In the overview".
Fix: draw the full stack only when four or more layers apply. Otherwise use the one-line version already on expo-in-app-updates.

**7. Minor (design). Copy errors in projects.**
"One of the six layers show up in this project" appears on two projects; `src/routes/work_.$slug.tsx` has no singular form. Kuno's AI bullet is tagged only "Security".
Fix: use "shows" for one, and tag the AI work with API too.

**8. Minor (material). One short 2022 recommendation carries all the social proof. Home and Résumé.**
It is named and linked, but predates his full-stack and lead work.
Fix: ask one Kuno colleague for a specific sentence.

**9. Minor (material). Field notes is a polished empty page.**
It is rightly out of the navigation.
Fix: publish one note, perhaps on Android and iOS update differences.

**10. Taste. Wisp stands inside the résumé's text column on desktop.**
At rest it found a gap and covered no words, on desktop and phone. Its glow still tints the role being read.
Fix: prefer the empty page margin there, and dim the glow.

## 3. What to keep

- The hero's order of facts, its plain headline, and Wisp as the full stop.
- The invite trace, the ticket and the zakat example.
- "What a feature stands on": pulling out Security gives "One customer can read another customer's data."
- The printed résumé: one clean A4 page, selectable text, full link addresses.
- Dated package numbers, which are evidence, and the Story's specific facts.
- Search: "cv", "pdf", "postgres", "stripe" and "testing" all lead somewhere sensible.
- Honest labels: "Prototype", "In development", "Simulated example", and open credit to AI agents.

## 4. To reach 10

1. Link the apps site from Work and settle the SDM and Rizq conflicts.
2. Put the current role first on Home.
3. Show the full layer diagram only where it earns its space, and fix "One ... show".
4. Add approved Kuno and Tilleli screens, or say why there are none.
5. Add one real Kuno decision with its result, and the scope of the Lead role.
6. Link Tilleli's store listing or explain its absence.
7. Publish one field note and get one recent recommendation.

Items 1 to 3 are design work and would take the design to about 9.3. The rest needs the owner's facts.
