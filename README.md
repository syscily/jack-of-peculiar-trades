# Jack of Peculiar Trades

*Master of none. Assessed on all.*

A deadpan, earnest guild that offers exactly one trade: **laughing without smiling**. Press Start, laugh for
five seconds while trying not to smile, and a panel grades you and issues a certificate. More trades coming never.

**Try it:** https://jack-of-peculiar-trades.vercel.app

It does one simple thing (grade one laugh) in the most complicated way that works, for Inngest's
**12 Days of Workflows** build-a-thon.

**Privacy:** your camera and microphone stay on your device. The browser measures the laugh and the smile, and sends
only measurements: numbers, and the name of the loudest sound that wasn't a laugh. (It does download two of Google's
models, one for faces and one for sounds, plus the code to run them.)

## Run it locally

You need Node 22+ and pnpm. No accounts or keys are needed.

```sh
pnpm install
pnpm dev        # the app: http://localhost:3000
pnpm inngest    # in a second terminal, the Inngest Dev Server: http://localhost:8288
```

Then open the app, press Start and laugh. The **Under the hood** panel shows each step as it runs, and the Dev
Server's Runs tab shows the same run from Inngest's side.

## How it works

```
Browser                     API route                          Inngest: grade-laugh
Start ───────────────────▶  /api/assessments ────────────────▶ assessment.started
3-2-1, laugh for 5 s                                             open-assessment
                                                                 wait-for-evidence  (paused)
numbers only ────────────▶  /api/assessments/[id]/evidence ──▶  … evidence.submitted
                                                                 check-evidence
                                                                 measure-laugh
                                                                 measure-smile
                                                                 score-deadpan → step.score
                                                                 write-verdict
                                                                 choose-coaching → choose-assignment
                                                                 issue-certificate
polls every 700 ms ◀──────  /api/assessments/[id] ◀── store      announce-certificate ──▶ certificate.issued
                                                                 defer(…)

                                                               Inngest: score-improvement
"Now laugh quieter." 5 s                                         wait-for-attempt   (paused)
numbers only ────────────▶  /api/assessments/[id]/attempt ──▶   … assignment.attempted
                                                                 grade-attempt → scores for take 1's run
```

- **Is it a laugh?** After the take, a sound classifier (YAMNet) scores each second against 521 everyday sounds. Its six
  kinds of laughter are added up into one confidence, and below 0.02 it isn't a laugh. That's low because it is shy
  about quiet, straight-faced laughs; in tests, music and speech never passed 0.004. Crying babies can fool it.
- **Benefit of the doubt.** Some real laughs sound like speech to it, so speech is graded instead of dismissed, for
  half marks at most. Then, or if the classifier can't load, the certificate says "Laughter unverified."
- **Laugh strength** is half how much it sounded like a laugh (loudness, if the classifier couldn't load) and half time
  spent laughing. The live meter only shows loudness; it's just for fun.
- **Deadpan Score** is laugh strength × (1 − biggest smile). MediaPipe's Face Landmarker scores the
  corners of your mouth about ten times a second, in the browser.
- Keep your face in view for at least half of the take.
- The page sends its numbers only once the panel is waiting for it. An event sent before a `waitForEvent` starts is
  missed.

### Take 2, the assignment

A master can laugh any way on command. So the guild finds the most extreme thing about take 1 (loudness, length or
pitch) and asks you to change it, still without smiling.

- Every assignment has a target: 10 dB louder or quieter, twice or half as long, half as high again or a third lower.
  A trait with no room to move both ways is skipped, so neither coaching strategy gets an impossible job.
- **Improvement** is the share of the way you got to the target, from 0 to 1. Smile, or move the wrong way, and it's 0.
- If a take can't be graded (silence, no face), you may try it again. If you never try, no score is written: the guild
  doesn't know whether its coaching worked, which isn't the same as knowing it failed.

## Agent evals, in full

The thing being evaluated is the guild's coaching. Which advice helps people improve: do the **opposite** of your most
extreme trait, or **more** of the same?

1. **Score now.** `step.score` records take 1's `real-laugh`, `laugh-strength`, `deadpan-score` and
   `no-smile-detected`.
2. **Experiment.** `group.experiment` gives each run one of the two strategies at random, and it keeps it on retries.
3. **Score later.** Nobody knows yet whether the coaching worked, so `grade-laugh` defers a scorer and ends. The scorer
   waits for take 2, then credits `improvement` (and its two parts) to take 1's run and to its strategy.

Inngest Cloud shows scores by strategy. The page's **Ongoing research** panel shows the same averages from our own
store. With few attempts, a lead is mostly luck.

## The primitives so far

| Primitive | What it does here | Where |
| --- | --- | --- |
| Durable steps | Each step's result is saved, so a retry never regrades finished work | `inngest/functions/grade-laugh.ts` |
| Wait for event | The run pauses until your laugh arrives, or 60 seconds pass and the panel goes home | `wait-for-evidence` in `grade-laugh.ts` |
| Fail fast | `NonRetriableError` stops a take that can never be graded: a sound that isn't laughter, silence, no face for most of it, or missing or broken data. Retrying would only hear the same music again. `onFailure` then tells you why | `check-evidence` in `grade-laugh.ts`; the rules are in `lib/scoring.ts` |
| Agent evals | Scores each take, and tests which of two coaching strategies improves take 2 | `step.score` and `choose-coaching` in `grade-laugh.ts`; the deferred scorer in `score-improvement.ts` |

Still to come: invoke, throttling, debounce, concurrency keys, priority, fan-out, batching, and sleep
and cancel.

## Files

| Path | What it does |
| --- | --- |
| `inngest/` | The client, the events and the two functions |
| `app/api/` | Serves Inngest; starts an assessment, accepts evidence, reports progress |
| `components/Workshop.tsx` | The assessment, from Start to certificate |
| `lib/senses.ts` | Opens the camera and microphone, and takes readings from both |
| `lib/audio.ts`, `lib/face.ts`, `lib/smile.ts` | Measuring the laugh and the smile |
| `lib/ears.ts`, `lib/laughter.ts` | Deciding whether it was a laugh at all |
| `public/models/yamnet.tflite` | The sound classifier, by Google (Apache 2.0) |
| `lib/scoring.ts`, `lib/verdict.ts` | What can be graded, take 1's marks and the panel's words |
| `lib/assignment.ts` | Choosing the assignment, and grading take 2 |
| `lib/store.ts` | What the guild remembers, for 24 hours (90 days for the research): Upstash Redis, or memory in local dev |

## Checks

```sh
pnpm test
pnpm typecheck
pnpm build
```

## Deploy

Vercel runs the app, Inngest Cloud runs the workflow, and Upstash Redis remembers things.

| Variable | Where it comes from |
| --- | --- |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Set by Inngest's Vercel integration |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Set when you connect Upstash Redis in Vercel (`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` also work) |
| `EVIDENCE_TIMEOUT` | Optional. How long the panel waits for a laugh; the default is `60s` |
| `ATTEMPT_TIMEOUT` | Optional. How long the scorer waits for take 2; the default is `2m`. The page stops watching after three minutes |

Don't set `INNGEST_DEV` on Vercel: it would point the live app at a local Dev Server.
