# Laughing Without Smiling Laboratory

*Peculiar Trades 101*

Jack of Peculiar Trades: master of none, currently studying one. This lab trains exactly one trade: **laughing without
smiling**. Begin a trial, laugh for five seconds with a level face, and the Review Board issues your results.

It does one simple thing (grade one laugh) in the most complicated way that works, for Inngest's
**12 Days of Workflows** build-a-thon. All twelve primitives are in it: see [the table](#the-twelve-primitives).

**Privacy:** audio and video stay on your device. Only measurements are transmitted: numbers, and the name of the loudest
sound that wasn't a laugh. (The browser does download two of Google's models, one for faces and one for sounds, plus the
code to run them.)

**Try it:** https://jack-of-peculiar-trades.vercel.app

## Judge's guide: all 12 primitives in about 3 minutes

You need a camera and microphone, and some music to play. Keep the Instrument log switched on. It's below the
trial, counts the primitives in the current session, and starts again with each new one.

1. **Start the camera and begin Trial 1, then laugh for five seconds with a level mouth.** Need inspiration? Play the
   reference specimens first. Durable steps, wait for event, batching, debounce, concurrency keys, invoke, agent evals and fan-out all appear in the log.
2. **During the countdown, wait it out or pull "Begin trial now".** Sleep and cancel: 9 of 12.
3. **In Trial 2, play music instead of laughing.** The sample is rejected and not retried. Fail fast: 10 of 12. Then begin
   Trial 2 again and laugh, to finish the session. Music is recognized best on a desktop browser; on some phones the Lab
   judges by loudness alone.
4. **Within 2 minutes of finishing, tap "Send a rush" in the Instrument log.** It starts a new session with 29 decoy trainees
   in line ahead of you, and you watch them count down: throttling. Priority appears too, because active trainees are seen
   first. (If you smiled in Trial 2, you get a 10-second calibration period instead.)
5. **The log starts over with each session.** To see 12 of 12 in one session, run steps 1 to 3 again in this rush session.

A browser can send one rush an hour. No camera? Each step above is what you'd see. The sections below explain
[every primitive](#the-twelve-primitives) and where it lives in the code.

**Course catalog**

- PT-101 Laughing Without Smiling Laboratory: now enrolling
- PT-102 Sneezing With Your Eyes Open Seminar: pending ethics review
- PT-103 Nodding in Disagreement Night School: under dispute
- PT-104 Imitating a Horse's Neigh Intensive: stable
- PT-105 Winking With Both Eyes Workshop: closed
- PT-106 Tiptoeing Loudly Tutorial: suspended: noise complaint

## Run it locally

You need Node 22+ and pnpm. No accounts or keys are needed.

```sh
pnpm install
pnpm dev        # the app: http://localhost:3000
pnpm inngest    # in a second terminal, the Inngest Dev Server: http://localhost:8288
```

Then open the app, begin Trial 1 and laugh. The [**Instrument log**](#the-instrument-log) shows what each primitive does as it
happens, and the Dev Server shows every step in its Runs tab.

## How it works

The page and the code use different words for the same things:

| Page term | In code |
| --- | --- |
| trainee | `apprentice` |
| Trial | `take` |
| Results | `certificate` |
| Review Board | `panel-chair` |
| countdown | `halftime` / `schedule-retake` |
| Technician's note | `halftime-tip` |

```
Browser                     API route                          Inngest: seat-apprentice
Begin Trial 1 ───────────▶  /api/assessments ────────────────▶ assessment.started
                                                                 open-the-door ──▶ assessment.opened

                                                               Inngest: grade-laugh
                                                                 open-assessment
3-2-1, laugh for 5 s                                             wait-for-evidence  (paused)
numbers, every second ───▶  /api/assessments/[id]/evidence ──▶ laugh.reported ──▶ finish-laugh: 2 quiet seconds
                                                                              └──▶ record-laugh-timeline: 5 at a time
                                                                 … evidence.submitted
                                                                 check-evidence
                                                                 measure-laugh
                                                                 measure-smile
                                                                 measure-mouth
                                                                 score-deadpan → step.score
                                                                 ask-panel-chair ──▶ panel-chair: write-verdict
                                                                 choose-assignment → halftime-tip
                                                                 issue-certificate
polls every second ◀──────  /api/assessments/[id] ◀── store      announce-certificate ──▶ certificate.issued
                                                                 defer(…)

                                                               Inngest: certificate.issued starts all three of these
                                                               tally-certificates: adds one to the count
                                                               record-progress: adds to your own history
                                                               schedule-retake:
Countdown, 10 s                                                  sleepUntil the stored wake time
"Begin trial now" ───────▶  /api/assessments/[id]/ready ─────▶ retake.started-early  (cancels it)

                                                               Inngest: score-take-2
Trial 2, 5 s                                                     wait-for-attempt   (paused)
numbers only ────────────▶  /api/assessments/[id]/attempt ──▶   … assignment.attempted
                                                                 grade-attempt → scores for Trial 1's run
```

- **Is it a laugh?** After the trial, a sound classifier (YAMNet) scores each second against 521 everyday sounds. Its six
  kinds of laughter are added up into one confidence, and below 0.02 it isn't a laugh. That's low because it is shy
  about quiet, straight-faced laughs; in tests, music and speech never passed 0.004. Crying babies can fool it.
- **Deadpan Score** is out of 100: **70 for a straight face** (less your biggest smile, which MediaPipe's Face Landmarker
  reads about ten times a second) and **30 for how sure the Lab is that you laughed**. Any recognized laugh gets at
  least 15 of those 30, since the classifier is so shy.
- **Speech and music aren't graded.** Below that 0.02, the sample is rejected, and the Lab says what it was contaminated
  with. If the classifier can't load, the Lab goes by loudness, and the results say "Laughter unverified." The live
  meter only shows loudness; it's just for fun.
- Keep your face in view for at least half of the trial.
- The 3-2-1 starts only once the Lab is waiting. An event sent before a `waitForEvent` starts is missed.

### Results

The results are for Trial 1, with a letter for each measure and one overall, the Classification. Trial 2 has its own card,
and never changes these grades or your progress. A smile in it changes only your rank, and adds a
line to the Review Board's note. The rest is about Trial 1:

- **Straight face (70%)** and **Laughter (30%)**. The trade is laughing without smiling, so the face counts most. Each
  letter goes by that measure's own percentage, to the nearest whole one: 65 of 70 points is 93%, an A.
- **The scale is the usual American one:** A+ from 97, A 93, A- 90, B+ 87, B 83, B- 80, C+ 77, C 73, C- 70, D 60, and F
  below that. It's one small function, `letterGrade` in `lib/report-card.ts`.
- **Since last session** compares each measure with your last session, in points. Under the
  heading is how far you've come since your first, and "Personal best" if you've beaten every earlier score. On your first
  session, none of this appears.
- **The Readout** has a lane each for the laughter, the smile and how open your mouth was. Only the smile has a line it
  shouldn't cross.
- **Every session ends with a rank:** Specialist, Technician or Trainee. Fellow of the Lab: no trainee has qualified.
  It's stamped on your results: SPECIALIST for a straight face and an A-range laugh, TECHNICIAN for a straight face and a
  fainter laugh, or TRAINEE for a smile in either trial.
- **You're graded on your own curve:** your own history, never anyone else's. It's kept under this browser's
  anonymous id, and forgotten 30 days after your last session.

The page doesn't wait for your history. The progress appears once `record-progress` has saved it.

### Trial 2, the protocol adjustment

A Specialist can laugh any way on command. So the Lab finds the most extreme thing about Trial 1 (loudness,
length or how open your mouth was) and asks you to change it, still without smiling. For example: "Asked to make your laugh shorter:
target 1.7 s (Trial 1: 3.5 s)." It's chosen once, in `choose-assignment`, and everything after that reads the recorded one.

- Every adjustment has a target: 6 dB louder or quieter, which is easy to hear, twice or half as long, or a mouth 20
  points wider or more closed, which is easy to see. It's always back towards ordinary, and never a loudness the
  microphone can't tell.
- The mouth's opening is MediaPipe's `jawOpen`, averaged over the trial. Opening it isn't smiling, but in our tests a mouth
  60% open could be mistaken for one, so the target is never above 45%.
- Loudness is that of your loudest second in total. An average would undercount a louder laugh, because more of each
  "ha" fading away would be counted too.
- It's **TARGET MET** if Trial 2 reaches the target, or goes past it, with a straight face. Anything else is **TARGET NOT
  MET**, and the card says why: "Missed by 4 dB." A smile always counts as not met, even on target.
- If Trial 2 can't be graded (music, silence, no face), it fails fast and you may try it again. If you never try, the only Trial 2 score
  written is `took-take-2`, as false: the Lab doesn't know whether its Technician's note worked, which isn't the same as knowing
  it failed.

## The twelve primitives

Each one does a job for the one laugh being graded. The functions are in `inngest/functions/`.

| Primitive | What it does here | Where |
| --- | --- | --- |
| Durable steps | A finished step's result is saved, so a retry skips it and resumes at the first unfinished one. A step can run more than once, so every side effect is safe to repeat | `step.run` and `retries` in `grade-laugh.ts`; see [Durable steps, in full](#durable-steps-in-full) |
| Wait for event | The run pauses until your laugh arrives, or 60 seconds pass and the Review Board goes home: "No sample received." Trial 2 gets 2 minutes. If nothing usable arrives, its card says "Specimen not found." | `wait-for-evidence` in `grade-laugh.ts`; `wait-for-attempt` in `score-take-2.ts` for Trial 2 |
| Fail fast | `NonRetriableError` stops a sample that can never be graded: a sound that isn't laughter, silence, no face for most of it, or missing or broken data. The same step first writes down why, so the page shows the rejection at once. If something unexpected ends the run instead, `onFailure` announces it and `record-dismissal` writes it down. A Trial 2 like that is turned away too, but may be repeated | `check-evidence` in `grade-laugh.ts`; `record-dismissal.ts`; `reject-attempt.ts` for Trial 2; the rules are in `lib/ungradeable.ts`; see [Fail fast, in full](#fail-fast-in-full) |
| Invoke | `grade-laugh` asks `panel-chair` (the Review Board), a function of its own, for its note, and waits up to 30 seconds for the answer. If the Board fails or is too slow, the marks stand without it | `ask-panel-chair` in `grade-laugh.ts`; `panel-chair.ts`; see [Invoke, in full](#invoke-in-full) |
| Agent evals | Scores each trial, and tests whether a Technician's note made for your protocol adjustment beats a generic one | `step.score` and `halftime-tip` in `grade-laugh.ts`; the deferred scorer in `score-take-2.ts`; see [Agent evals, in full](#agent-evals-in-full) |
| Throttling | About 20 new sessions a minute may start, so a rush can't burn through the month's free Inngest executions. In a rush, people wait in line for up to a minute | `throttle` and `timeouts` in `seat-apprentice.ts`; see [Throttling, in full](#throttling-in-full) |
| Priority | Smiled last time? Your next session is held for 10 seconds while the page shows some advice (`-10`). Finished a trial in the last 2 minutes? You go ahead of the line when the Lab is busy (`+60`). It's worked out from the event that starts the run | `priority` in `seat-apprentice.ts`; see [Priority, in full](#priority-in-full) |
| Debounce | The Lab waits until you've finished laughing. The page reports every second, and each report restarts a clock. After 2 quiet seconds (`period`), or once 15 seconds are up (`timeout`), the function runs with the last report only. That's why every report covers the whole laugh so far. Each session has its own clock (`key`). If you close the tab mid-laugh, your last report is still judged | `debounce` in `finish-laugh.ts`; the reports are in `lib/reports.ts` |
| Batching | Records how the laugh went, second by second, for the Readout in your Results. The page's reports are saved 5 at a time (`maxSize`), or after 5 seconds (`timeout`), in one write per batch. Each session has its own batch (`key`). It's a separate function from debounce because the two can't be combined, and they want opposite things: debounce keeps only the last report, and batching keeps them all | `batchEvents` in `record-laugh-timeline.ts`; merging is in `lib/timeline.ts` |
| Concurrency keys | One clerk per case file. Only one task works on your file at a time, so nothing gets written over. Different cases run in parallel | `ONE_CLERK` in `inngest/concurrency.ts`, shared by six functions; see [Concurrency keys, in full](#concurrency-keys-in-full) |
| Fan-out | One `certificate.issued` event starts three functions: the countdown, the tally and your progress. Each runs and retries on its own | `announce-certificate` in `grade-laugh.ts` starts `schedule-retake.ts`, `tally-certificates.ts` and `record-progress.ts`; see [Fan-out, in full](#fan-out-in-full) |
| Sleep and cancel | The countdown. Once Trial 1 is graded, `schedule-retake` stores a wake time 10 seconds away and uses `sleepUntil` to pause until then, so a refresh rejoins the same countdown. "Begin trial now" cancels it (`match` on the session), and so does starting over (`if` on the trainee). Starting over also cancels a grading run you abandoned, and gives up your old place in line | `sleepUntil` and `cancelOn` in `schedule-retake.ts`; `cancelOn` in `grade-laugh.ts` and `seat-apprentice.ts` |

## The Instrument log

The log below the trial lists what each primitive did in your session, newest first. An entry has the time, the
primitive, what happened, and the function and step it happened in. Primitives you haven't seen yet are gray, each with a
way to see it. Failing fast in Trial 1 ends the session. In Trial 2 it doesn't, so one session can show all 12.

- **It has a switch.** Switched off, it still shows the count and the latest primitive. Your browser remembers which way you
  left it.
- **Only what happened.** An entry is written inside the step it describes, so it's never a prediction. A retry gets its own
  entry. Running the same attempt twice doesn't.
- **"Measured" and "Rule" are different.** Under the sentence, "MEASURED woke after 10.0 s" came from a clock. "RULE 2 s of
  quiet" is only the setting.
- **Flow control shows what could be observed.** Inngest decides these before our code runs, and doesn't say why:

| Entry | What it goes by |
| --- | --- |
| Throttling | The time from your start to your turn, in a rush only. Any other slow start could have another cause, so it isn't logged as throttling |
| Priority | The facts the rule was given, if they moved you. If you waited more than 3 seconds, it says so, and that the Lab can't tell why |
| Debounce | The time from your last report to the handover |
| Batching | How many reports came in one batch |
| Concurrency keys | Only that the rule applies. Inngest doesn't tell our code whether a step had to queue |

- **Two are written by a neighbor.** `seat-apprentice` and `finish-laugh` only send an event, so `grade-laugh` writes their
  entries when it arrives. A cancelled run can't write anything, so the route that sent the cancellation does.
- **It's for show.** If an entry can't be saved, the session carries on without it. The log is kept for a day, like the rest
  of the session.

## The machinery

At nine moments the page behaves like lab equipment: lamps, a gauge, a printer, a stamp. The rest of it holds still.

| Moment | What sets it off |
| --- | --- |
| Six lamps light | The camera, both models and the first reading are each ready |
| The camera picture is annotated | The trial is recording. The dots are MediaPipe's own landmarks, the trace is the live loudness, and MOUTH OPEN is the last half second. Trial 2 is graded on the average |
| The smile alarm | The live smile crosses 0.40, steadied the way `measure-smile` does it. Once a trial |
| Samples are received, then sealed | Each report is accepted; `record-laugh-timeline` has stored a batch |
| The countdown flips, and a lever cancels it | The time left until the stored wake time |
| The results are printed and stamped | They arrive while you watch, and the stamp lands once it's in view. The rank depends on the laugh in Trial 1, and on a smile in either |
| The buzzer | `check-evidence` or `check-attempt` failed fast, or a trial with a smile alarm has finished recording |
| The log types | An entry arrives while the page is open |
| The records turn over | The tally has counted you, and this page knew the old count |

- **Nothing is staged.** If the page can't see that something happened, nothing moves. The first session on a page shows the
  records without turning them over, since the page never saw the old count.
- **Once each.** Reloading shows how things ended up, without playing them again.
- **CSS and SVG only.** If you prefer reduced motion, the page goes straight to how each moment ends.

## Durable steps, in full

- **Finished steps are saved.** If `issue-certificate` fails, the laugh isn't measured again: the retry skips every
  finished step and resumes at the first unfinished one. Each of its steps gets one try and up to four retries (`retries: 4`).
- **A step can still run more than once.** It might do its work and then lose the connection before Inngest hears about
  it. Inngest can't tell, so it runs the step again.

So every side effect has to be safe to repeat. The tally is the clearest example. "Add one" would count a repeated
session twice, so it's a set of session ids instead: adding the same id again changes nothing, and the count is
the size of the set.

| Side effect | Why it's safe to repeat |
| --- | --- |
| `count-certificate` | Adds the session's id to a set, and a set holds each id once |
| `save-progress` | History is kept by session id, and the first entry for an id stays |
| Saving to the session's file (every step that shows its progress) | Sets fields to a value, and never adds to one |
| `save-timeline` | The timeline remembers which runs it has saved, and skips a repeat |
| `note-wake-time`, `pick-tailored-tip`, `pick-generic-tip` | The time and the note may change, but the last one saved is the one that's used |
| `open-the-door`, `announce-certificate`, `announce-dismissal` | The events have an `id`, and Inngest ignores one it has already seen in the last 24 hours |
| `submit-final-take` | The Lab waits for one such event, and nothing is listening for a second |
| `step.score`, and the scorer's `write-scores` | A score is set by name, so a repeat writes the same value again |
| `defer` | Inngest keeps one per name in each run |
| `ask-panel-chair` | The Review Board only writes a note, and the same session always gets the same one |

## Fail fast, in full

A flaky save is worth retrying. A recording of music is not. So there are two kinds of failure:

| What went wrong | Kind | What happens |
| --- | --- | --- |
| It wasn't laughter: speech, music, a dog, silence, or nothing louder than the room | Can never pass | `NonRetriableError`: 1 attempt, no retries |
| A face in view for less than half the trial | Can never pass | The same |
| Missing or broken data | Can never pass | The same, and the error's `cause` names the field that was wrong |
| Storage or the network stumbled | Might pass next time | An ordinary error: `grade-laugh` gives each step up to 5 attempts, waiting between them |

- **One set of rules decides.** `whyUngradeable` returns a short reason, or null. Trial 2 also
  needs readings of whatever it was asked to change. Nothing else leads to a `NonRetriableError`.
- **Trial 2 fails in a run of its own.** The page is told at once, and `attempt.rejected` starts `reject-attempt`, which
  checks the sample again and fails fast. `score-take-2` goes on waiting, so you may repeat the trial.
- **The page doesn't wait for `onFailure`.** `check-evidence` saves the rejection just before it throws. `onFailure` still
  runs, and `record-dismissal` leaves a session alone if it's already dismissed.
- **You never see a raw error.** The reason is put in the Lab's words. Anything unexpected gets a kind,
  general message, and the details stay in Inngest.
- **The Instrument log shows the difference.** A step that fails fast gets one entry, "marked not to be retried". One that
  stumbles gets an entry for each stumble, and another when it succeeds.

Never laughing at all isn't a failure. The wait times out, and the run ends normally.

## Invoke, in full

`grade-laugh` does the measuring and the marks. Then it calls `panel-chair` (the Review Board) with two numbers, how sure it
is of the laugh and the biggest smile, and gets a short note back for your Results. The Board looks up when you smiled and
how your earlier sessions went. It goes round its notes by session number, so your next session's is different, and a
retry's isn't.

- **Its own function, its own retries.** The Board gets 3 attempts (`retries: 2`). However often it stumbles, the grading
  never runs again. You could swap in another writer without touching `grade-laugh`.
- **A timeout.** `timeout: "30s"` is the longest `grade-laugh` waits. The page gives up on the Board 45 seconds after
  your laugh is handed over, so 30 leaves time for the steps before and after.
- **A fallback.** `step.invoke` throws if the Board runs out of attempts, or out of time. `grade-laugh` catches that and
  the Results say "The Review Board was unavailable. The marks stand." Your score is the same either way.

Inngest waits longer before each retry, so the 30 seconds may run out before the third attempt. A timeout only stops the
waiting: the Board's run carries on by itself, and nobody reads its note.

### Watch the Review Board fall over

With the Dev Server running:

```sh
FLAKY_CHAIR=1 pnpm dev   # instead of pnpm dev
```

Laugh as usual. The Dev Server shows the Board's attempts, and the Instrument log ends up with "No notes came back, so the
marks stand without them." This only works in `pnpm dev`: production
builds ignore it.

## Agent evals, in full

"We changed the prompt. Is it actually better?" Here the prompt is the Technician's note shown during the countdown, and
you're the model. Does a note made for your protocol adjustment help more than one that would suit anybody?

- **Tailored:** "Shorter, please. The timer considers most seconds unnecessary.", if you were asked for a shorter laugh. Each
  direction has two of its own.
- **Generic:** "Laugh as instructed. Enjoyment remains optional and discouraged." There are six, and none hints at a
  direction.

Compare experiment runs from December 23, 2026 onward.

1. **Score now.** `step.score` records Trial 1's `real-laugh`, `laugh-certainty`, `deadpan-score` and
   `no-smile-detected`. If you were held for advice first, `face-held-after-advice` says whether you then kept from
   smiling.
2. **Experiment.** `group.experiment` gives each run one kind of note at random, 50/50 (`experiment.weighted`), and it
   keeps it on retries. Everything else is the same for everyone, the rule that picks the protocol adjustment included.
3. **Score later.** Nobody knows yet whether the note worked, so `grade-laugh` defers a scorer and ends. The scorer waits
   for Trial 2, then credits its scores to Trial 1's run and to the kind of note it was given:

| Score | True when |
| --- | --- |
| `reached-target` | Trial 2 reached the target, smiling or not. **This is the main one:** it's what a note can change |
| `kept-straight-face` | No smile was detected in Trial 2 |
| `hit-target` | Both of the above |
| `moved-toward-target` | Trial 2 went at least half a step the right way: 3 dB, about 1.4 times the length, or 10 points of mouth. It's partial credit for moving the right way, even on a miss, smiling or not |
| `took-take-2` | There was a Trial 2. If not, this is false and the other four aren't written |

Trial 1's scores are recorded before the Technician's note is given, so the experiment can't influence them; the Trial 2
scores are the ones that measure it.

Someone who presses "Begin trial now" may barely see their note. They're counted anyway, because they were given it: leaving
them out could tilt the comparison. And `face-held-after-advice` has nothing to compare with, so it can't show that the
advice works, only how often the face held.

## Throttling, in full

What a rush could wear out first is the month's Inngest executions. [Inngest's free plan](https://www.inngest.com/pricing)
includes 50,000 a month, and counts one for each function run and one for each step in it. One full session uses about 40:
9 runs and 30 steps, by our own count. So the month covers about 1,250 sessions. At 20 starts a minute, a nonstop flood
would need about an hour to use it up. Without a throttle, a crowd could do that in minutes, and the Lab would be shut until
the month ends.

Storage comes second. [Upstash's free plan](https://upstash.com/pricing/redis) allows 500,000 commands a month:

| One session | Commands |
| --- | --- |
| 40 updates to the file, a `GET` and a `SET` each | 80 |
| The page asking for news 39 times, about once a second: the file (`MGET`) and the Instrument log (`HGETALL`) | 78 |
| Writing the Instrument log | 33 |
| Saving your history, and reading it for the Review Board's note and for your progress | 9 |
| Checking the file when the page sends something, or the Review Board or your progress needs it | 8 |
| The tally, and remembering your last visit | 7 |
| **Total, with both trials** | **215** |

This is our own count of one full session, with the countdown left to run out. It makes about 2,300 sessions a month, or
about 2 hours of nonstop flood. If everyone wandered off after Trial 1, it would be about 1 hour, because the page keeps
asking until Trial 2 expires (about 400 commands each, worked out rather than counted).

- **`limit: 20`, `period: "1m"`** let in 20 a minute, spread out: one every 3 seconds.
- **`burst: 5`** adds a little extra room, so a small crowd doesn't have to line up. After a quiet spell, 25 can start
  together.
- **`timeouts.start`** cancels a run that has waited in line for 60 seconds, instead of grading someone who has left.
- **`key` splits the line into lanes.** Everyone shares one, `public`, because everyone shares the same storage. Only
  ["Send a rush"](#send-a-rush) uses another, so it can't hold up anyone else.
- **It isn't concurrency.** The throttle caps how many sessions *start* each minute. Concurrency caps how many steps
  *run* at once: here, one per session.

With a long enough line, 44 start in the first minute: the 25 together, then 19 more, one every 3 seconds, as places
come free. In the next minute it's 20.

The throttle is at intake, `seat-apprentice`, because nearly everything follows from someone being let in. It
doesn't cover a storage note or two when you press Start, or the page asking for news while you're in line.

### Send a rush

An ordinary visitor never sees the throttle, so the Instrument log has a button for it. "Send a rush" sends 29 decoy
trainees, then a real session of yours, all into a lane of their own. The page shows how many decoys are still ahead.

- **They go through the real throttle.** Once let in, a decoy is counted in one step, `count-decoy`, and leaves. It opens no
  session and gets no grade.
- **The count is measured.** It's a set of decoy ids, so a step that runs twice counts its decoy once. The page asks for it
  twice a second. When you're let in, `count-decoys-ahead` records it, and that's the number in the log: "Admitted after 29
  decoys", with "MEASURED 14.4 s in line" under it.
- **Why 29.** A fresh lane lets in 25 together, then one every 3 seconds. Yours is 30th: 5 turns of 3 seconds, less a
  second's pause after the decoys are sent. That's about 14 seconds, or 24 if you smiled last time. It's also why the
  display starts near 4.
- **The pause and the priority keep the order.** Without the pause, you could be let in before the decoys lined up. And the
  decoys copy your priority: with `+60` on the trainee alone, they're let in after 25 decoys and 2.4 seconds. Even
  so, the order isn't guaranteed. If fewer go first, the wait is shorter and the log says so, such as
  "Admitted after 26 of 29 decoys" and 5.3 seconds.
- **What it costs:** about 59 extra Inngest executions, about 95 storage commands, and about 30 more while the page waits.
- **Limits:** one an hour for each browser, and 3 a minute and 30 a day for everyone.

To check that the lanes are separate, send a rush in one browser and begin a session in another: the second starts as
usual. The lanes share one thing: the number of steps an Inngest account may run at once.

### Watch the line

With the app and the Dev Server running:

```sh
pnpm rush
```

It sends 25 sessions, which all start right away. Then it keeps a line of 4, and 8 times over it lets one mid-practice
and one ordinary trainee join at the same moment. In the Runs tab, one starts every 3 seconds. It lasts about two and a
half minutes, and ends with a table of who opened first; [Priority, in full](#priority-in-full) has ours. Nobody in the
rush laughs, so the Review Board goes home from each session after a minute.

## Priority, in full

```ts
priority: { run: "event.data.smiledLastTime ? -10 : (event.data.midPractice ? 60 : 0)" }
```

**A smile outranks mid-practice: the advice hold can't be skipped by practicing fast.** The number is in seconds, and works
differently in each direction.

- **+60, for someone who finished a trial in the last 2 minutes.** The documented rule: a positive number, N, moves a
  run ahead of runs queued in the preceding N seconds, while they're still waiting. It does nothing unless there's a line.
- **-10, for someone who smiled last time.** Also documented: a negative number delays the run by that many seconds, even
  when nobody else is around. The page fills the time with advice.
- **It goes by the starting event only.** The run doesn't exist yet, so it can't look anything up. The page remembers
  your last trial in this browser and sends both facts along. For the same reason, the API route picks the advice.
- **It has its own small function.** The number applies to a run's steps too, not only its start. On
  `grade-laugh`, the 10 seconds come back each time the run resumes, and grading lasts 24 seconds instead of 4. So
  `seat-apprentice` (intake) does the waiting, then sends `assessment.opened`, and `grade-laugh` runs at full speed.
- **A mistake would be silent.** Inngest counts a broken rule as 0. So the event's type requires both facts, the page
  always sends both, and a test compares the rule with `priorityFor`, which the Instrument log uses.

**Does +60 work in a line made by a throttle?** Inngest's docs don't quite say. They pair priority with concurrency "or
another control that creates a backlog", without naming throttling, and they say a throttle's line is first in, first out.
`pnpm rush` measures it on the Dev Server. In each round, both join a line of 4 in the same request, and which is listed
first alternates.

| Our own measurement | Mid-practice waited | Ordinary waited | Opened first |
| --- | --- | --- | --- |
| Round 1, on each of two servers | 0.6 s | 15.9 to 16.1 s | Mid-practice, 2 of 2 |
| Rounds 2 to 8, on each of two servers | 1.7 to 2.2 s | 16.6 to 17.1 s | Mid-practice, 14 of 14 |
| Two runs with 15 in line | 2 s and 6 s | Not measured | Mid-practice, but in the slower one, 1 of the 15 goes first |
| Two runs of 8 rounds, with other sessions about | 0.4 to 14 s | 4.7 to 32.1 s | Mid-practice, 14 of 16 |

So it usually jumps the line, but not always. That's a measurement, not a promise, and it isn't measured on Inngest
Cloud.

The hold is steadier. With no line, someone who smiled opens after 10.5 seconds, mid-practice or not, and everyone
else after half a second.

## Concurrency keys, in full

**One clerk per case file. Only one task works on your file at a time, so nothing gets written over.** A task is a step, from any
function, and a case is one session. Different cases run in parallel.

Everything about a session is in one file. To change it, a function reads the whole file and writes it all back, so
two at once could erase each other's work. That's a real risk once Trial 1 is graded: `schedule-retake` (the
countdown) and `score-take-2` (waiting for Trial 2) start at the same moment. So every function that writes to the file
shares one constant, from `inngest/concurrency.ts`:

```ts
export const ONE_CLERK = { scope: "env", key: "event.data.assessmentId", limit: 1 } as const;
```

They are `grade-laugh`, `panel-chair`, `record-laugh-timeline`, `record-dismissal`, `schedule-retake` and `score-take-2`.

**A test enforces it:** every function the app serves must share the clerk, or be listed in `NO_CLERK_NEEDED` with a
reason and never write the file. These are the exceptions:

| Function | Why it needs no clerk |
| --- | --- |
| `seat-apprentice` | Only announces whose turn it is |
| `finish-laugh` | Only passes on the last report |
| `tally-certificates` | Only adds to Lab-wide sets |
| `record-progress` | Only writes the trainee's own history |
| `reject-attempt` | Only writes in the Instrument log |
| `grade-laugh-failure` | Only announces the dismissal. It's `grade-laugh`'s `onFailure` |

- **`key`** gives each session its own clerk. **`scope: "env"`** makes the functions share that clerk; without it, each
  function would have its own.
- **It counts steps running, not runs.** Waiting, sleeping and invoking don't hold the clerk, so `grade-laugh` can wait
  for the Review Board's note while `panel-chair` writes it.
- **`onFailure` only announces.** Inngest runs it as a separate function that doesn't share `grade-laugh`'s limit, so it
  sends `assessment.dismissed`, and `record-dismissal` waits its turn to write.
- **It only covers Inngest functions.** API routes don't wait in turn, so their four notes (the advice, "mid-practice",
  "ready early" and "started over") are kept beside the file, not in it.

### Watch the clerk

The clerk needs only milliseconds, so slow it down. With the Dev Server running:

```sh
SLOW_CLERK_MS=300 pnpm dev   # instead of pnpm dev
pnpm clerk                   # runs two sessions, then dismisses a third while its timeline is being saved
```

In the Runs tab, compare the step times for one session: `schedule-retake` and `score-take-2` start together, but
their steps never overlap. The two sessions do overlap each other.

In the third, `save-timeline` and `dismiss-assessment` want the file at about the same moment, and go one at a time. (If one
finished before the other was ready, run it again.)

Delete the `concurrency` lines and run it again, and changes go missing: a countdown in one session, Trial 2 in another,
and all 5 readings in the third.

## Fan-out, in full

One `certificate.issued` event starts three functions. `grade-laugh` sends it in its `announce-certificate` step.

- `schedule-retake` runs the countdown.
- `tally-certificates` keeps the Lab's running count.
- `record-progress` adds your marks to your own history, for the progress on your Results. It's your own curve only:
  the history is kept per trainee, and nothing compares two of them.

The event has an `id`, `certificate-` plus the session's own id. If it's ever sent twice, Inngest ignores the second
one for 24 hours, so none of the three starts again.

It's split this way because:

- **Each retries on its own.** If the tally stumbles, the countdown and your progress carry on, and the same goes for the
  others. The Instrument log has an entry from each one.
- **Each is safe to retry.** The tally is a set of ids, so counting one again changes nothing. History is kept by id
  too. The countdown saves its wake time first, so a later retry keeps the same countdown.
- **Grading finishes sooner.** `grade-laugh` doesn't wait for a countdown, a count or your history.
- **A new reaction doesn't touch grading.** Another function would only need to listen for the same event, which carries
  all that its listeners need.

`pnpm clerk`, above, grades two sessions. In the Runs tab, look for one run each of `schedule-retake`,
`tally-certificates` and `record-progress` for both.

## Files

| Path | What it does |
| --- | --- |
| `inngest/` | The client, the events, the shared clerk and the eleven functions |
| `app/api/` | Serves Inngest; starts a session, accepts samples, reports progress |
| `components/Workshop.tsx` | The session, from Start to Results |
| `components/DarkDisplay.tsx`, `components/Digits.tsx` | The one dark display, shared by a rush's line, the samples and the Lab's records |
| `lib/boot.ts`, `lib/live-signs.ts` | Which lamps are lit; what the camera picture says while recording |
| `lib/senses.ts` | Opens the camera and microphone, and reads from both |
| `lib/audio.ts`, `lib/face.ts`, `lib/smile.ts`, `lib/mouth.ts` | Measuring the laugh, the smile and the mouth |
| `lib/reports.ts` | The report sent each second, and what gets graded from the last one |
| `lib/ears.ts`, `lib/laughter.ts` | Deciding whether it was a laugh at all |
| `components/Specimens.tsx`, `lib/specimens.ts` | The reference specimens: three faces, two recordings, and what happens when |
| `public/reference-specimen-r1.mp3`, `public/reference-specimen-r3.mp3` | Reference recordings by the author. |
| `public/models/yamnet.tflite` | The sound classifier, by Google (Apache 2.0) |
| `lib/ungradeable.ts` | What can never be graded, and how the Lab puts it |
| `lib/scoring.ts`, `lib/verdict.ts` | Trial 1's marks and the Review Board's notes |
| `lib/situation.ts` | How Trial 1 went: a strong laugh, a weak one or a smile. The Review Board's note and the rank both go by it, until a smile in Trial 2 reopens the file |
| `lib/report-card.ts`, `components/Certificate.tsx` | The letter grades, the progress since last time, and the card itself |
| `lib/assignment.ts` | Choosing the protocol adjustment, and grading Trial 2 |
| `lib/instrument-log.ts`, `lib/note-in-log.ts` | Every line the Instrument log can say, and writing one down |
| `lib/log-switch.ts` | Remembers whether the Instrument log is switched on |
| `lib/rush.ts` | "Send a rush": its size, its limits and its decoys |
| `lib/protocol-copy.ts` | The only place that puts the protocol adjustment into words |
| `lib/halftime.ts`, `lib/progress.ts` | The Technician's notes and the countdown; whether a newer session has superseded this one |
| `lib/practice.ts`, `lib/priority.ts`, `lib/advice.ts` | What this browser remembers about your last trial, what that does to your place in line, and the advice after a smile |
| `lib/queue.ts` | Whether a new session is starting, in line or expired |
| `lib/timeline.ts`, `components/LaughTimeline.tsx` | The second-by-second readings, and the Readout in the Results |
| `lib/listeners.ts` | How the countdown, the tally and your progress each report their own trouble |
| `lib/store.ts` | What the Lab remembers, for 24 hours (your history for 30 days, and the tally for good): Upstash Redis, or memory in local dev |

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
| `EVIDENCE_TIMEOUT` | Optional. How long the Review Board waits for a laugh; the default is `60s` |
| `FLAKY_CHAIR` | For `pnpm dev` only. Set it to `1` and the Review Board always fails |
| `SLOW_CLERK_MS` | Optional, for local use. Slows each update down, so you can watch the clerk |
| `ATTEMPT_TIMEOUT` | Optional. How long the scorer waits for Trial 2; the default is `2m`. The page stops watching after three minutes |

Don't set `INNGEST_DEV` on Vercel: it would point the live app at a local Dev Server.

## Credits

- **[MediaPipe Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker)**, by Google,
  measures the smile and the mouth. The [code](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE) is Apache 2.0,
  and so are its three models, by their model cards:
  [face detection](https://storage.googleapis.com/mediapipe-assets/MediaPipe%20BlazeFace%20Model%20Card%20%28Short%20Range%29.pdf),
  [landmarks](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MediaPipe%20Face%20Mesh%20V2.pdf) and
  [expressions](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Blendshape%20V2.pdf).
- **[YAMNet](https://github.com/tensorflow/models/tree/master/research/audioset/yamnet)**, by Google, recognizes laughter. The
  model is [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0), as stated inside `public/models/yamnet.tflite`.
- **[IBM Plex](https://github.com/IBM/plex)** Sans and Mono, by IBM, are the fonts, under the
  [SIL Open Font License 1.1](https://github.com/IBM/plex/blob/master/LICENSE.txt).
- Reference recordings by the author.

The Lab's own code is under the [MIT License](LICENSE).
