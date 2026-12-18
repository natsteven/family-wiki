# Welcome flow, change log and feedback

## Welcome flow (first login)

After an invite is claimed (`app/claim/[token]/claim-form.tsx`), the new
member is sent to `/welcome`, which redirects to `/welcome/hello`. The
screens live in one route, `app/welcome/[step]/page.tsx`, in the order of
`WELCOME_STEPS` in `lib/onboarding.ts`:

1. `hello`: why the site exists, and that anyone with a login can edit any
   page.
2. `you`: a preview of their own Person (photo, dates, family), with a
   "Something's not right?" link that opens the feedback dialog prefilled.
3. Five questions, one per screen (`QUESTION_STEPS`): `nickname`, `born`
   (birthplace; the birthday is optional), `home` (reuses
   `Person.residence`), `memory` (`Person.ownWords`), `photo`
   (`Person.photoMediaId`).
4. `tour`: four tips, a note that anyone can edit, and two ways out: "Show
   me how to edit my page" (the walkthrough below) or "Skip, go to the home
   page".

The progress line counts the questions as one step ("Step 3 of 4"). An
earlier `example` screen showing a "finished" page (Helen Steven, picked on
`/admin/settings`) was removed on 2026-12-17: no page was really finished,
and it was the only setting, so the Settings admin page went with it.

**Already-answered questions:** many people's birthplace, birthday and home
come in with the family tree. When a question already counts as answered
(`isAnswered`), the screen shows the current value and asks "Does this look
right?" with "Yes, that's right" (moves on, saves nothing) and "Change it"
(shows the form, prefilled). The photo screen has its own "change your
photo?" wording.

**Edit walkthrough:** `?tour=edit` on a person page darkens the page except
the "Edit details" link (`app/spotlight.tsx`, a reusable coach mark: four
shaded panels around the target so it stays clickable, a pulsing ring, and a
card with an arrow). The link carries `?tour=edit` on to the edit page, which
shows a "Now try changing something" note and highlights Save; saving goes
back to the page with `?tour=done`, which shows a closing note and a button
to the home page. It's offered at the end of the welcome flow and on the home
page ("Show me how to edit my page", for accounts linked to a Person).

Only accounts linked to a Person see the flow; anyone else is sent home.
Every screen has "Skip for now" (sets `User.onboardingDismissedAt` and goes
to the home page), and every question has "Skip this one".

**Saving:** `POST /api/welcome/answer` writes to the signed-in user's own
Person, looked up from the session (`Person.userId`), never from the request
body, so it can't touch anyone else's record. Answers go live immediately.
The photo is uploaded through the normal `/api/media/upload` (type sniffing,
thumbnail, tagged with the person), then set as the page photo; only a PHOTO
already tagged with that person is accepted.

**Done:** a question counts as answered when its field is non-empty
(`isAnswered`; `born` needs the birthplace). `User.onboardingFinishedAt` is
set when all five are answered (`finishIfComplete`) or when "I'm finished"
is pressed. Fields prefilled by an admin count as answered.

**Reminder banner:** `app/onboarding-banner.tsx`, rendered in the root
layout under the nav on every page except `/welcome/*` and `/claim/*`, while
the user has a Person, isn't finished, and
`onboardingBannerHiddenUntil` hasn't passed. "Continue" resumes at the first
unanswered question; "×" hides it for 30 days. Sign-in doesn't force anyone
back into the flow. Their own page also shows an "Answer the welcome
questions" link until they finish.

## Change log (PersonEdit) and undo

Every change to a Person's details or page body goes through
`applyPersonChanges()` in `lib/person-edits.ts`, from both the welcome flow
(`source: "welcome"`) and the person edit form (`PUT /api/people/[id]`,
`source: "edit"`). It writes one `PersonEdit` row per field that actually
changed (old and new value as strings, dates as `YYYY-MM-DD`). Fields not in
the request are left alone; an empty string clears a field (except `name`).

`/admin/changes` lists the latest 200 changes. Undo
(`POST /api/admin/person-edits/[id]/undo`, admin only) puts that one field
back to its old value and is itself logged (`source: "undo"`).

Not logged: Person creation, relationships, tags, albums, media, and
non-person story pages.

## Feedback ("Ask a question / report a concern")

`app/feedback-button.tsx` is a fixed button on every page for signed-in
users. It opens a dialog with three categories (`FeedbackCategory`:
`BUG`, `FEATURE_REQUEST`, `GENERAL`) and a message, and posts to
`POST /api/feedback` with the current path. Rows start as `status: NEW`.
Limited to 10 per user per hour, 5000 characters.

Delivery and routing are undecided: a future router should pick up `NEW`
rows and set `ROUTED` (+ `routedAt`). Until then, an admin reads and closes
them on `/admin/feedback`. Other code can open the dialog with
`window.dispatchEvent(new CustomEvent(OPEN_FEEDBACK_EVENT, { detail: { category, message } }))`.

## Admin pages

`/admin/accounts` (invites, last sign-in, finished welcome),
`/admin/feedback`, `/admin/changes`. Each page and its
API checks `getAdminSession()`; members get 404 on the pages and 403 on the
APIs.
