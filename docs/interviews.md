# Interview pipeline

Turns family interview recordings into a per-person dialogue script and a
draft wiki biography. Scripts live in `scripts/interviews/`; recordings and
everything generated from them live in `interviews/`, which is **gitignored**:
the audio is hundreds of MB, and the transcripts are private family content
that must never land in the (public) GitHub repo.

The scripts do the mechanical parts locally. The judgement parts (who is
speaking, writing the summary) are done by hand in a Claude Code session, on
the user's subscription: **the scripts make no API calls.** To run the
pipeline, start a session and ask it to process a given interview folder,
pointing it at this doc.

Nothing here writes to the wiki database yet. Outputs are markdown files for a
person to review; publishing them as Pages/Person content is a later step.

## Why Apple's transcript, not Whisper

Recordings come from iPhone Voice Memos, which (iOS 18+ / macOS 15+)
transcribes on-device and stores the result *inside the audio file* as JSON
under the `com.apple.VoiceMemos.tsrp` metadata key, with a start/end time for
each word. `lib.ts` `readAppleTranscript()` reads it straight out of the
`.qta`/`.m4a`, so extraction needs no model, no network and no extra installs.
The JSON object starts with either `{"locale"` or `{"attributedString"`
depending on the recording; both are searched for.

Limits: Apple's transcript has **no speaker labels** and mishears names and
places ("Midlodeon" for Midlothian). If a recording has no transcript, open it
in Voice Memos and choose View Transcript, then re-run. If labelling speakers
from the text proves too unreliable, the upgrade path is WhisperX + pyannote
run locally on the Mac (labels speakers from the voices); that needs Python
packages and a Hugging Face token, so it isn't set up yet.

## Steps

### 1. Extract (script)

```bash
npm run interviews:extract -- --out interviews/Alison/transcripts \
  p1="interviews/Alison/Alision interview p1.qta" \
  p2a="interviews/Alison/Alison interview p2.1 (phone).qta" \
  p2b="interviews/Alison/Alision interview p2.2 (phone).qta"
```

Writes `transcripts/<id>.json` and `<id>.md`. The text is split into
numbered segments, about one sentence each (a new segment at each `.?!` or
pause of 1.2s or more). The ids (`p1`, `p2a`, …) are what references like
`[p1 12:34]` point to: interview p1 at 12 minutes 34 seconds.

### 2. Label speakers (session, then script)

Read `transcripts/<id>.md` (or the segments in the `.json`) in order and
decide who said each segment. Cues for a two-person oral-history interview:

- The interviewer mostly asks questions, prompts, or reacts briefly
  ("Right.", "Cool."); the interviewee tells the stories.
- Short back-channel replies usually belong to whoever is *not* telling the
  story at that moment.
- One segment can occasionally hold both speakers when the transcription ran
  them together; give it to whoever says most of it.
- Use an `Unclear` key only when a segment genuinely can't be attributed.

Write the result as ranges in `transcripts/<id>.speakers.txt`, then apply:

```text
# p1.speakers.txt: N = interviewer, A = Alison
0-3 N
4 A
5-12 A
```

```bash
npm run interviews:speakers -- --map N="Nathanael Steven" --map A="Alison Steven" \
  --map U=Unclear \
  interviews/Alison/transcripts/p1.json interviews/Alison/transcripts/p1.speakers.txt
```

It reports the count per speaker and any segments left unlabelled, and
rewrites the `.md` with speaker names. Later lines override earlier ones, so
fix a mistake by appending a corrected range and re-running. Keep the
`.speakers.txt`: it's the record of the labelling.

### 3. Dialogue script (script)

```bash
npm run interviews:script -- --person "Alison Steven" \
  --out interviews/Alison/alison-steven.dialogue.md interviews/Alison/transcripts/*.json
```

Everything the person says across their interviews, each answer under the
question that prompted it, with `[id time]` references.

### 4. Draft summary (session)

From the labelled transcripts, write
`interviews/<Person>/<person-slug>.summary.draft.md`:

- Start with an HTML comment saying it's a draft, written by Claude in a
  session on what date, from which transcripts, to be checked against the
  recordings before publishing.
- A short opening paragraph (who they are, born when and where), then `##`
  sections in chronological order (childhood, school, work, family…),
  third person, past tense for the past, warm but plain. Keep a few of the
  person's own memorable phrases as short quotes.
- Only state what the transcripts support. No invented dates, places or
  events, and no filling gaps with plausible history.
- End each sentence or short paragraph with its reference(s), e.g. `[p1 12:34]`.
- Where a name or fact looks misheard, give the best reading and mark it `(?)`
  rather than silently correcting it.
- `## People mentioned`: each relative or friend named, their relation if
  stated, and the reference.
- `## To check`: misheard-looking names, uncertain dates, contradictions, and
  topics that came up but weren't finished (questions for the next interview).

## Files per interview

- `transcripts/<id>.json`: `{ source, id, locale, durationSeconds, segments: [{ i, start, end, text, speaker }] }`
- `transcripts/<id>.md`: readable transcript, consecutive segments by one speaker merged into a turn
- `transcripts/<id>.speakers.txt`: the speaker ranges applied in step 2
