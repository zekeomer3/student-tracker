# Challenger: suggest challenges that fit each Trainee

Status: implemented (v1, branch feature/challenger)

**Source:** requirements interview with the Commander (Omer), 30/11/2026, and a read-only look at challenger.bsmch.net.

## Problem Statement

The course runs a bank of optional challenges in the Challenger (challenger.bsmch.net): about 20 challenges, each tagged with skills, a "fits from week N" start, a topic, a description and notes ("לחזקים", "מוגבל ל3 שעות"). The Commander assigns them by hand and follows each Trainee's status there. The tracker already knows each Trainee's Ratings, Test scores, Weboneh reviews and what they asked for in Talks. But it doesn't know the Challenger exists. So picking the right challenge for the right Trainee happens in the Commander's head. Assigned challenges that never start go unnoticed, and finished challenges never reach the Trainee's record.

## Solution

The tracker reads the Challenger, read-only, through the Commander's logged-in browser, the same way the Weboneh integration reads Weboneh. It never writes to the Challenger: no assigning, no status changes.

1. **Read.** It reads the challenge bank of the Commander's course and each challenge's per-Trainee progress: טרם שויך (not assigned) → טרם הותחל (assigned, not started) → a stage in progress, like "(1) 01 - סביבת עבודה ✔️" → הושלם (done).
2. **Match.** For each Trainee it suggests 2–3 challenges, best first, each with a one-line reason. It also says what's open now.
3. **Show** the suggestions in the Talk brief and as proactive alerts.
4. **Record.** It records what happens as ordinary Evidence: an assignment the Commander reports, each finished stage, and the finished challenge. It closes the matching Follow-up and adds a line to the Mind page.

## What the Challenger has (observed 30/11/2026)

- **Header:** the Commander, a major ("מגמת תכנות"), a Cycle ("26B") and a course selector (ש"מ, של"ח, של"ט, שמ"א).
- **מאגר החניכים (trainee bank):** the Commander's team ("הצוות שלי", 401–407) and every course Trainee, by number and full name.
- **מאגר האתגרים (challenge bank):** cards with a name, an icon, skills and sometimes a size (CTF לינוקס comes as S / M / L). "3+" / "4+" means fits from week 3/4. An eye-slash icon means hidden.
  - **Filters:** by skill, and a recommended week range.
- **Challenge page:**
  - name, topic (e.g. קלפים: "תכנות בסיסי ואלגוריתמיקה, מערכים, מיונים וחיפושים"), description
  - skills, "מתאים משבוע N+"
  - "הערות נוספות" (free-text notes: "לחזקים", "מוגבל ל3 שעות")
  - a link to "תיק מפק"ץ" (the commander's guide)
  - a table of every course Trainee with a status and an assign toggle ("שיוך", "שייך לכולם"). The tracker never touches the toggle.
- **A Trainee's progress on a challenge** (`/challenges/<challenge id>/students/<student id>`): a timeline with the assignment date (שיוך), then per stage the submission date (הגשה, with the submitted file) and the debrief date (תחקור), each as day and time.
- **The Challenger's skill list (10):**
  - קריאת תיק
  - דיבאג וטיפול בתקלות
  - ביקורתיות
  - איכות קוד וארכיטקטורה
  - שיתופי פעולה
  - תפקוד תחת לחץ ואי ודאות
  - פתרון בעיות וחשיבה אלגוריתמית
  - עצמאות ולמידה עצמית
  - עמידה ביעדים - התנהלות עם משימות
  - (+1 not fully seen)
- **Backend:** the page loads from `challenger-backend.bsmch.net`, for example `GET /challenges/majors/<major id>`. The progress endpoint is still to be found.

## Decisions (from the interview)

| # | Question | Decision |
|---|---|---|
| D1 | How the bank is read | From the site, read-only, through the Commander's logged-in browser, each time. Never written to. |
| D2 | Where suggestions show | In the Talk brief ("תכין לי שיחה עם…") and as proactive alerts. Not on the dashboard and not as a separate chat command for now. |
| D3 | Who gets suggestions | Every active Trainee, by need: a strong one gets a stretch, a weaker one a focused challenge on a weak skill. |
| D4 | Progress | Read from the Challenger's per-Trainee status. |
| D5 | Main matching rule | Weak skill first: the challenge that trains the Trainee's lowest-rated skills. A stronger Trainee gets a harder challenge in it. |
| D6 | How hard | From the skill Ratings and recent Test scores (and Weboneh reviews). |
| D7 | The Trainee's own wishes | Count strongly. A wish said in a Talk ("משהו יותר אלגוריתמי") outweighs the skill gap. |
| D8 | How many | 2–3 per suggestion, best first, each with a one-line reason. |
| D9 | Linking the skills | A fixed table from the Challenger's skills to tracker skills (below), drafted here, fixed once by the Commander, shipped with the plugin. |
| D10 | Recommended weeks | Ignored for matching. |
| D11 | Hidden challenges | Hidden means the Trainees don't see it in the bank, so the Commander can assign it quietly. For example, one Trainee does CTF לינוקס M while another does L, and neither knows. Hidden challenges and sizes are suggested like any other. The suggestion is marked "מוסתר" so the Commander knows not to name it to the group. |
| D12 | Alert triggers | Any of: a high recent Test score; no challenge open (all done or none assigned); asked for more in a Talk; a weak skill stuck low for weeks. |
| D13 | Assigning | "נתתי לזוהר את קלפים" is recorded as Evidence with an open Follow-up to check on it. The Challenger itself is assigned by the Commander, by hand. |
| D14 | When it's finished | An Evidence entry, the assignment Follow-up closed, and a Mind page line. No automatic Rating change. |
| D15 | Scope | Any course and major: the course comes from the Commander's settings, so other commanders using the plugin can use it too. |
| D16 | Assigned, not started | Flagged after ~7 days in the brief and in "מה המצב". No new suggestion for that Trainee until it moves. |
| D17 | Notes field | Affects matching: "לחזקים" goes only to strong Trainees, and a time limit shows as a warning next to the suggestion. |
| D18 | Stages | Followed: each finished stage is recorded, and a Trainee stuck on one stage for a long time is flagged. |
| D19 | Commander's guide (תיק מפק"ץ) | Not read. At most the link is shown. Out of scope for v1. |
| D20 | Sizes (S / M / L) | One challenge in hidden levels. The level is chosen by D6, and only one size of it is ever suggested to a Trainee. |
| D21 | "תפקוד תחת לחץ ואי ודאות" | No tracker skill and no new skill in v1, because a new framework skill changes every Commander's Ratings. A challenge tagged with it is matched by its other skills; its time limit (D17) is the only thing that skill adds. |
| D22 | Alert thresholds | High score: 10+ points above the Trainee's own Test average. Stuck skill: Rating ≤ 2 for 3+ weeks. Stuck stage: 7 days since the stage's last date (assigned or last submission) with no new submission. |
| D23 | Dates | Every recorded Evidence (assigned, stage submitted, stage debriefed, finished) takes the Challenger's own date, not the day it was read. |
| D24 | No separate command | No `challenger-fetch` skill. The brief ("תכין לי שיחה עם…") reads the Trainee in the Challenger, records the new steps and suggests; "מה המצב" reads the team and flags. Challenger not signed in → one line, and the brief goes on without it. |
| D25 | Ready at all? | Before any suggestion the brief checks the Trainee is in a state for a challenge. Not when: Status דורש טיפול, in an evaluation process, a Test under 60 in the last 3 weeks, catching up or extra practice in the last 2 weeks (השלמות, תרגול נוסף, תגבור… in the record or an open Follow-up), most Ratings 2 or less, or a challenge already open (D16). The brief then says why, in one line. |
| D26 | Using the Challenger's own recommendation | The site's "המלצה לאתגר" (in the assign window) takes a level (חלש / ממוצע / חזק) and strong / weak skills typed by hand. The tracker fills that form itself from the Ratings and Test scores and asks the Challenger, then filters: never one already given, "לחזקים" only for strong, one size, hidden marked, wishes from Talks first. |
| D27 | First read | A challenge already finished the first time it is read is one Evidence ("הושלם (שויך DD/MM)"), not one per step: some are assigned to the whole course. |

## Skill mapping (draft for the Commander to fix)

| Challenger skill | Tracker skills |
|---|---|
| קריאת תיק | problem.reading-comprehension, problem.requirement, problem.deep-reading |
| דיבאג וטיפול בתקלות | impl.debugging, plan.debug-before-coding |
| ביקורתיות | impl.code-criticism |
| איכות קוד וארכיטקטורה | impl.functions, impl.readability, impl.organization, plan.organization |
| שיתופי פעולה | inter.teamwork, inter.communication, inter.helping-others |
| תפקוד תחת לחץ ואי ודאות | none (D21) |
| פתרון בעיות וחשיבה אלגוריתמית | plan.many-ideas, plan.creative-thinking, problem.edge-case-identification |
| עצמאות ולמידה עצמית | learn.independence, impl.web-search, impl.environment |
| עמידה ביעדים - התנהלות עם משימות | learn.organization, learn.diligence, inter.responsibility |

## User Stories

1. As a Commander, I want my Talk brief to suggest 2–3 challenges that fit the Trainee, with why, so that I can offer one in the Talk.
2. As a Commander, I want a weaker Trainee to get a challenge that trains their weakest skill, so that challenges help everyone, not only the top Trainees.
3. As a Commander, I want what the Trainee asked for in a Talk to weigh heavily, so that the challenge keeps them motivated.
4. As a Commander, I want to be alerted when a Trainee is ready for a challenge (a high score, nothing open, asked for more, a stuck skill), so that I don't miss the moment.
5. As a Commander, I want to see who has a challenge assigned but not started for a week, so that I follow up instead of piling on more.
6. As a Commander, I want finished stages and challenges recorded in the Trainee's record and Mind page, so that their file shows what they did beyond the course.
7. As a Commander, I want the tracker never to change anything in the Challenger, so that assigning stays my decision.
8. As a Commander of another course, I want the feature to work for my course, so that the plugin stays shared.

## Out of scope (v1)

- Writing to the Challenger (assigning, statuses).
- Reading the commander's guide (תיק מפק"ץ) and challenge solutions.
- A dashboard view of challenges.
- Rating changes from finishing a challenge.
- Using the recommended week range.

## Resolved during implementation

1. Linking: `challenger-students.json` in the plugin data dir, `{student id: tracker id}`, matched by first name within the Commander's own team (`users/me` → its unit), asking when unsure.
2. Backend (all read-only, `Bearer` token from the tab): `students/<user id>` holds every assignment (`unlocks`) and step (`studentProgresses`, REVIEWING / COMPLETED with `trackedAt`); `challenges/majors/<major>` the bank (36); `challenges/<id>` its parts; `POST challenges/majors/<m>/students/<sid>/assignment` the recommendation (checked: assigns nothing). Details in `skills/tracker/references/challenger.md`.
