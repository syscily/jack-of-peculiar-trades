# Jack of Peculiar Trades

*Master of none. Assessed on all.*

A deadpan, earnest guild that offers exactly one trade: **laughing without smiling**. Press Start, laugh for
five seconds, and a panel grades you and issues a certificate. More trades coming never.

It does one simple thing (grade one laugh) in the most complicated way that works, for Inngest's
**12 Days of Workflows** build-a-thon.

**Privacy:** your microphone stays on your device. The browser measures the laugh and sends three numbers.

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
three numbers ───────────▶  /api/assessments/[id]/evidence ──▶  … evidence.submitted
                                                                 check-evidence
                                                                 measure-laugh
                                                                 score-deadpan
                                                                 write-verdict
                                                                 issue-certificate
polls every 700 ms ◀──────  /api/assessments/[id] ◀── store      announce-certificate ──▶ certificate.issued
```

- **Laugh strength** is half loudness, half time spent laughing. The countdown measures the room first, so a noisy
  fan doesn't count as a laugh.
- **Deadpan Score** is laugh strength × (1 − biggest smile). There is no camera yet, so the smile counts as 0.
- The page sends the laugh only once the panel is waiting for it. An event sent before a `waitForEvent` starts is
  missed.

## The primitives so far

| Primitive | What it does here | Where |
| --- | --- | --- |
| Durable steps | Each step's result is saved, so a retry never regrades finished work | `inngest/functions/grade-laugh.ts` |
| Wait for event | The run pauses until your laugh arrives, or 60 seconds pass and the panel goes home | `wait-for-evidence` in `grade-laugh.ts` |
| Fail fast | Silence throws `NonRetriableError`: it would still be silence on the fourth try. `onFailure` then tells you why | `check-evidence` in `grade-laugh.ts` |

Still to come: agent evals, invoke, throttling, debounce, concurrency keys, priority, fan-out, batching, and sleep
and cancel.

## Files

| Path | What it does |
| --- | --- |
| `inngest/` | The client, the events and the workflow |
| `app/api/` | Serves Inngest; starts an assessment, accepts evidence, reports progress |
| `components/Workshop.tsx` | The assessment, from Start to certificate |
| `lib/audio.ts`, `lib/microphone.ts` | Listening to the microphone and measuring the laugh |
| `lib/scoring.ts`, `lib/verdict.ts` | The marks and the panel chair's words |
| `lib/store.ts` | What the guild remembers, for 24 hours: Upstash Redis, or memory in local dev |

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

Don't set `INNGEST_DEV` on Vercel: it would point the live app at a local Dev Server.
