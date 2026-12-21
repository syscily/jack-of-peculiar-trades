# Jack of Peculiar Trades

*Master of none. Assessed on all.*

A deadpan, earnest coaching guild for useless skills, measured by microphone only. Pick a trade (the
single clap, the villain cackle, holding one steady note…), perform it once, and the guild will:

1. measure it in your browser (no audio ever leaves your device, only numbers),
2. compare it with your baseline on the note you were given last time,
3. give you one improvement note for next time ("higher", "softer", "steadier"…),
4. update your rank: **Apprentice → Journeyman → Craftsman → Master of None** (the highest rank possible).

The simple thing, done in a complicated way: *find out whether you got better at something pointless.*
Built for Inngest's **12 Days of Workflows** build-a-thon.

## Run it locally

Needs Node 22+ (`nvm use` reads `.nvmrc`) and pnpm. `pnpm-workspace.yaml` denies `protobufjs`'s
postinstall script (it only prints a version warning), which newer pnpm requires you to decide on.

```sh
pnpm install
pnpm dev        # the app, on http://localhost:3000
pnpm inngest    # in a second terminal: the Inngest Dev Server, on http://localhost:8288
```

`.env.development` sets `INNGEST_DEV=1` for `next dev`, which points the SDK at the local Dev
Server. Nothing in the code hardcodes dev mode.

Open http://localhost:3000, choose a trade, press **Record**, allow the microphone, perform, **Stop**,
then **Submit for assessment**.

## See durable steps working: the flaky coach

The assessment is one Inngest function, `assess-attempt`, made of seven steps. To prove a retry
doesn't redo finished work, make the coach unreliable:

- **On the page:** tick **Flaky coach (demo)** on any trade page before submitting. The toggle shows in
  dev, or anywhere `NEXT_PUBLIC_DEMO_MODE=1` is set.
- **For every attempt:** start the app with `FLAKY_COACH=1 pnpm dev`.

`write-coach-note` then throws on its first two tries. Watch the **Under the hood** panel:

| Step | Times run |
| --- | --- |
| `inspect-attempt` | 1 |
| `save-attempt` | 1 |
| `load-baseline` | 1 |
| `compare-to-baseline` | 1 |
| `choose-next-note` | 1 |
| `write-coach-note` | **3** |
| `update-rank` | 1 |

The **Times run** column comes from a small ledger in the store that each step's body writes to
when it really executes. A step Inngest has already saved is never executed again, so its count stays
at 1. The panel also shows:

- **Function replays**: code *outside* steps runs again on every retry, so this number climbs.
  That's the contrast: the function replays, the finished steps don't.
- **Attempts on record**: goes up by exactly one per submission, however many retries happened.

The Dev Server (http://localhost:8288 → Runs) shows the same story: `write-coach-note` failing twice,
then succeeding.

**Why picking the note at random is safe:** `choose-next-note` calls `Math.random()` *inside* a step.
Its result is memoized, so when `write-coach-note` retries, the function replays with the same note
it already chose. Rolled outside a step, the note would change on every retry, and the coach would
write about a different note than the one saved.

The flaky coach throws a `RetryAfterError` with a 1 s delay (see Day 2 below), so the demo finishes
in a few seconds. With a plain `Error`, Inngest's default backoff takes about a minute and a half.

## Fail fast: silence is not a trade

Some failures will never succeed, however often you retry. A silent recording is one: try it ten
times and you get ten silences. So the first step, `inspect-attempt`, checks that there's something
to assess. If the guild heard nothing (no sound bursts, or never louder than −50 dB), it throws a
`NonRetriableError`, and Inngest stops at once instead of retrying.

**Try it:** press **Record** on any trade, say nothing, then **Stop** and **Submit**. Within about
a second:

- the page shows a **Notice of Non-Assessment**: "The guild heard only silence. Silence is not yet a
  trade."
- **Under the hood** shows `inspect-attempt` *failed, stopped* after **1** run, and every other step
  *skipped*,
- **Attempts on record** doesn't change: the silent attempt was never counted.

An `onFailure` handler runs once after the function fails for good, from any cause. Its one step,
`record-failure`, files the notice, so the page can stop waiting and say what happened. In the Dev
Server it appears as a separate run.

The three errors side by side:

| Throw | Means | Used for |
| --- | --- | --- |
| `Error` | "Something went wrong; try again later." Inngest retries with backoff. | Anything unexpected. |
| `RetryAfterError` | "This will work, try again at this time." | The flaky coach (retry in 1 s). |
| `NonRetriableError` | "This will never work; stop now." | Silent recordings, unknown trades. |

## How it works

```
browser                         Next.js                        Inngest
───────                         ───────                        ───────
record → lib/audio.ts  ──POST──▶ /api/attempts ──send──▶ attempt.submitted
(numbers only)                                                     │
                                                                   ▼
poll every 700 ms ◀──GET── /api/attempts/[id] ◀── lib/store ◀── assess-attempt
                                                                 inspect-attempt
                                                                 save-attempt
                                                                 load-baseline
                                                                 compare-to-baseline
                                                                 choose-next-note
                                                                 write-coach-note
                                                                 update-rank
                                                                 └ onFailure: record-failure
```

Each step writes its piece of the result to the attempt as it finishes, so the certificate fills in
while you watch.

### Files

| Path | What it does |
| --- | --- |
| `inngest/client.ts` | The Inngest client. |
| `inngest/events.ts` | The `attempt.submitted` event type. |
| `inngest/functions/assess-attempt.ts` | The workflow: seven durable steps and a failure handler. |
| `app/api/inngest/route.ts` | Serves the functions to Inngest. |
| `app/api/attempts/` | Submit an attempt (sends the event); poll its progress. |
| `app/api/ranks/route.ts` | Ranks per trade, for the Guild Hall. |
| `lib/audio.ts` | Feature extraction: loudness, pitch (autocorrelation), bursts, onsets. Pure math, tested. |
| `lib/recorder.ts` | Browser only: microphone, MediaRecorder, live level meter. |
| `lib/inspect.ts` | Is there anything to assess? (Fail fast on silence.) |
| `lib/compare.ts` | Did the attempt improve on the assigned note? |
| `lib/rank.ts` | Improvements → rank. |
| `lib/coach.ts` | The coach's note (templates for now). |
| `lib/store.ts` | All persistence, in memory for now. |
| `lib/ledger.ts` | Records how many times each step's work ran. |

### What the guild measures

| Measurement | How |
| --- | --- |
| Duration | Time from the first to the last frame clearly above the room's background noise. |
| Average loudness | RMS of the active frames, in dBFS. |
| Peak loudness | Loudest single sample, in dBFS. |
| Median pitch | Autocorrelation on 40 ms windows, 70–1000 Hz; the median of the voiced windows. |
| Pitch wobble | Standard deviation of the pitch around its median, in semitones. Lower is steadier. |
| Sound bursts | Separate loud stretches with at least 60 ms of quiet between them. |
| Onset sharpness | The biggest rise in loudness within 50 ms. |

## Tests

```sh
pnpm test        # vitest: comparison, ranks, silence check, audio feature helpers
pnpm typecheck
pnpm build
```

## Primitives

The twelve from Inngest's 12 Days of Workflows, one per day:

- [x] **Day 1 · Durable steps** (`step.run`): `assess-attempt` is seven steps; a failure in one retries only that step (`inngest/functions/assess-attempt.ts`).
- [x] **Day 2 · Fail fast** (`NonRetriableError`, `onFailure`, plus `RetryAfterError`): `inspect-attempt` stops at once on a silent recording, and `onFailure` files a kind notice (`inngest/functions/assess-attempt.ts`, `lib/inspect.ts`).
- [ ] **Day 3 · Invoke** (`step.invoke`)
- [ ] **Day 4 · Wait for event** (`step.waitForEvent`)
- [ ] **Day 5 · Sleep and cancel** (`step.sleep` / `step.sleepUntil`, `cancelOn`)
- [ ] **Day 6 · Concurrency keys** (`concurrency` with a `key`)
- [ ] **Day 7 · Throttling** (`throttle`)
- [ ] **Day 8 · Debounce** (`debounce`)
- [ ] **Day 9 · Fan-out** (one event per item, one run per event)
- [ ] **Day 10 · Priority** (`priority`)
- [ ] **Day 11 · Batching** (`batchEvents`)
- [ ] **Day 12 · Agent Evals** (experiments and scoring, `scoreMiddleware`)

## Before deploying

- `lib/store.ts` is in memory. On Vercel each function instance has its own memory, so it **must** be
  swapped for a hosted store first (provider not chosen yet).
- Set `INNGEST_SIGNING_KEY` and `INNGEST_EVENT_KEY` from Inngest Cloud. Don't set `INNGEST_DEV`.
