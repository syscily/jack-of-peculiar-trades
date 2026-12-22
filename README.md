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

The assessment is one Inngest function, `assess-attempt`, made of eleven steps. To prove a retry
doesn't redo finished work, make the coach unreliable:

- **On the page:** tick **Flaky coach (demo)** on any trade page before submitting. The toggle shows in
  dev, or anywhere `NEXT_PUBLIC_DEMO_MODE=1` is set.
- **For every attempt:** start the app with `FLAKY_COACH=1 pnpm dev`.

The coach (`draft-note`, inside the coach's own function since Day 3) then throws on its first two
tries. Watch the **Under the hood** panel:

| Step | Times run |
| --- | --- |
| `inspect-attempt` | 1 |
| `save-attempt` | 1 |
| `load-baseline` | 1 |
| `compare-to-baseline` | 1 |
| `choose-next-note` | 1 |
| `write-coach-note` → `draft-note` | **3** |
| `update-rank` | 1 |
| `record-response` | 1 |
| `file-summons` | 1, once the practice period ends |

The **Times run** column comes from a small ledger in the store that each step's body writes to
when it really executes. A step Inngest has already saved is never executed again, so its count stays
at 1. The panel also shows:

- **Assessment replays**: code *outside* steps runs again on every retry or resume. The function
  replays; the finished steps don't. (Since Day 3 the coach retries in its own run, so this is
  the same whether the coach is calm or flaky: 3, as of Day 5.)
- **Attempts on record**: goes up by exactly one per submission, however many retries happened.

The Dev Server (http://localhost:8288 → Runs) shows the same story: `draft-note` failing twice,
then succeeding.

**Why picking the note at random is safe:** `choose-next-note` calls `Math.random()` *inside* a step.
Its result is memoized, so when anything later retries, the function replays with the same note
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

## Invoke: the coach is a separate department

The coach is the flakiest member of the guild, and it was setting the retry policy for the whole
assessment. Since Day 3 the coach is its own function, `coach-apprentice`, with its own patience
(`retries: 5`). The assessment's `write-coach-note` step calls it with `step.invoke()` and waits for
the note as if it were any other step.

```ts
const coachNote = await step.invoke("write-coach-note", {
  function: coachApprentice,
  data: { attemptId, trade: trade.slug, dimension: nextDimension, comparison, flakyCoach },
});
```

`coachInvoked`, in `events.ts`, is an invoke-only trigger: nothing can start the coach except another
function, and it types the coach's `event.data`.

**Try it:** turn on **Flaky coach (demo)** and submit. In **Under the hood**, `write-coach-note` shows
*waiting on the coach* while `↳ draft-note` fails twice and then succeeds, and **Assessment replays**
is the same as with a calm coach. On Day 3 that was 2 replays; before it, the same flaky coach cost
the assessment 4. In the Dev Server there are now two runs: `assess-attempt` waits on `write-coach-note`,
and `coach-apprentice` does the retrying. Click through from the parent step to the child run.

The coach's function is also where the real LLM will go: its retries, and later its concurrency
and throttling, can be tuned without touching the assessment.

## Wait for event: do you accept the note?

Once the rank is filed, the assessment pauses and asks the apprentice: do you accept the coach's
note? The page shows **Accept the note** and **Contest the note**. Either button sends a
`note.responded` event, and the run picks it up.

```ts
const reply = await step.waitForEvent("await-response", {
  event: noteResponded,
  match: "data.attemptId",
  timeout: process.env.NOTE_RESPONSE_TIMEOUT ?? "4s",
});
```

`match` pairs the reply with *this* attempt, so answering one attempt never resolves another. If
nobody answers before the timeout, `waitForEvent` returns `null`, and `record-response` files it as
"accepted by silence". The guild takes your quiet as agreement.

**Try it:** submit an attempt, then:

- press **Accept** or **Contest**: the certificate shows your answer within a second or two,
- or do nothing: after 4 seconds it reads "No response. The guild has taken your quiet as agreement."

In **Under the hood**, `await-response` shows *waiting for you* while the run is paused, then
`record-response` runs once. In the Dev Server, the run sits at `await-response`, using no compute,
until the event arrives or the timeout passes.

## Sleep and cancel: you have not practiced

When an assessment finishes, its last step, `start-practice`, sends an `attempt.assessed` event. That
starts a separate function, `summon-apprentice`, which gives you 10 seconds to practice, with a
countdown on the page, and then files a summons. Make another audible attempt at the same trade in
time and the sleeping run is cancelled.

```ts
cancelOn: [
  {
    event: attemptHeard,
    if: "async.data.apprenticeId == event.data.apprenticeId && async.data.trade == event.data.trade",
  },
],
// …
const deadline = await step.run("set-deadline", …);
await step.sleepUntil("practice-period", deadline);
```

- **Silence is not practice.** The run is cancelled by `attempt.heard`, which `assess-attempt` sends
  only after `inspect-attempt` passes. A silent attempt never gets that far, so the countdown carries
  on and the summons is still filed.
- **Both the apprentice and the trade must match.** In the `if`, `event` is the event that started the
  run and `async` is the new one. Practicing your cackle doesn't excuse your clap.
- **One deadline.** `set-deadline` saves the time once; the page counts down to it and `sleepUntil`
  wakes at it.
- **It is a separate function because `cancelOn` cancels a whole run.** On `assess-attempt`, a new
  attempt could cancel an assessment that was still in progress.

**Try it:** submit an attempt and let its note be answered. When the countdown starts:

- do nothing: at 0:00 the **Summons** appears,
- submit a silent recording: you get a Notice of Non-Assessment, and the summons still comes,
- or submit an audible attempt in time: no summons, and the Dev Server shows the first
  `summon-apprentice` run as *Cancelled*.

In **Under the hood**, `practice-period` shows *sleeping*, then `file-summons` runs once. Set
`PRACTICE_SECONDS` for a more patient guild. The countdown lives in the page, so reloading hides it,
though the summons is still filed.

One gap: the practice period starts only once the note is answered or times out. If you submit again
before that, the first attempt's summons isn't cancelled. It is filed on the first attempt, which the
page no longer shows.

## How it works

```
browser                         Next.js                        Inngest
───────                         ───────                        ───────
record → lib/audio.ts  ──POST──▶ /api/attempts ──send──▶ attempt.submitted
(numbers only)                                                     │
                                                                   ▼
poll every 700 ms ◀──GET── /api/attempts/[id] ◀── lib/store ◀── assess-attempt
                                                                 inspect-attempt
                                                                 announce-attempt ──▶ attempt.heard
                                                                 save-attempt
                                                                 load-baseline
                                                                 compare-to-baseline
                                                                 choose-next-note
                                                                 write-coach-note ──invoke──▶ coach-apprentice
                                                                                                draft-note
                                                                 update-rank
                                                                 await-response ◀── note.responded
                                                                 record-response    (Accept / Contest)
                                                                 start-practice ──attempt.assessed──▶ summon-apprentice
                                                                                                        set-deadline
                                                                                                        practice-period (sleep)
                                                                                                        file-summons
                                                                                                        ✕ cancelled by attempt.heard
                                                                 └ onFailure: record-failure
```

Each step writes its piece of the result to the attempt as it finishes, so the certificate fills in
while you watch.

### Files

| Path | What it does |
| --- | --- |
| `inngest/client.ts` | The Inngest client. |
| `inngest/events.ts` | The `attempt.submitted`, `attempt.heard`, `note.responded` and `attempt.assessed` events, and the coach's invoke-only trigger. |
| `inngest/functions/assess-attempt.ts` | The workflow: its steps, a wait for the apprentice, and a failure handler. |
| `inngest/functions/coach-apprentice.ts` | The coach: its own function and retries, invoked by `write-coach-note`. |
| `inngest/functions/summon-apprentice.ts` | Sleeps through the practice period, then files a summons, unless a new audible attempt cancels it. |
| `app/api/inngest/route.ts` | Serves the functions to Inngest. |
| `app/api/attempts/` | Submit an attempt (sends the event); poll its progress; accept or contest the note. |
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

- [x] **Day 1 · Durable steps** (`step.run`): each step of `assess-attempt` is saved once it succeeds, so a failure retries only that step (`inngest/functions/assess-attempt.ts`).
- [x] **Day 2 · Fail fast** (`NonRetriableError`, `onFailure`, plus `RetryAfterError`): `inspect-attempt` stops at once on a silent recording, and `onFailure` files a kind notice (`inngest/functions/assess-attempt.ts`, `lib/inspect.ts`).
- [x] **Day 3 · Invoke** (`step.invoke`): `write-coach-note` invokes `coach-apprentice`, which has its own retries (`inngest/functions/coach-apprentice.ts`).
- [x] **Day 4 · Wait for event** (`step.waitForEvent`): `await-response` pauses until the apprentice accepts or contests the note, or 4 s pass (`inngest/functions/assess-attempt.ts`).
- [x] **Day 5 · Sleep and cancel** (`step.sleepUntil`, `cancelOn`): `summon-apprentice` sleeps through the practice period, then files a summons unless a new audible attempt in the same trade cancels it (`inngest/functions/summon-apprentice.ts`).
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
