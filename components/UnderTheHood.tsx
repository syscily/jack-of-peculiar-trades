import {
  attemptsNote,
  debounceStatus,
  priorityStatus,
  progressStatus,
  retakeStatus,
  tallyStatus,
  timelineStatus,
  wasReplaced,
} from "@/lib/progress";
import type { AssessmentResponse } from "@/lib/types";

type Step = { id: string; primitive: string; about: string; invokes?: { name: string; steps: Step[] } };

/** The steps of inngest/functions/panel-chair.ts. */
const PANEL_CHAIR: Step[] = [{ id: "write-verdict", primitive: "Durable step", about: "Finds the words." }];

/** And of inngest/functions/grade-laugh.ts, in order. */
const GRADE_LAUGH: Step[] = [
  { id: "open-assessment", primitive: "Durable step", about: "Opens your file, and tells the page to begin." },
  { id: "wait-for-evidence", primitive: "Wait for event", about: "Pauses until your laugh arrives." },
  { id: "check-evidence", primitive: "Fail fast", about: "Stops at once if a take can never be graded." },
  { id: "measure-laugh", primitive: "Durable step", about: "How sure are we that it was a laugh?" },
  { id: "measure-smile", primitive: "Durable step", about: "Finds your biggest smile, and when." },
  { id: "score-deadpan", primitive: "Agent evals", about: "70 points for the face, 30 for the laugh. Scored in Inngest." },
  {
    id: "ask-panel-chair",
    primitive: "Invoke",
    about: "Calls a second function, and waits up to 30 seconds for its verdict.",
    invokes: { name: "panel-chair", steps: PANEL_CHAIR },
  },
  { id: "choose-assignment", primitive: "Durable step", about: "Finds your most extreme trait, and asks for the reverse." },
  { id: "halftime-tip", primitive: "Agent evals", about: "An experiment: a tip for your assignment, or one for anybody?" },
  { id: "issue-certificate", primitive: "Durable step", about: "Signs and seals the result." },
  { id: "announce-certificate", primitive: "Fan-out", about: "certificate.issued → schedule-retake, tally-certificates, record-progress." },
];

/** And of inngest/functions/score-take-2.ts. */
const SCORE_TAKE_2: Step[] = [
  { id: "wait-for-attempt", primitive: "Wait for event", about: "Pauses until take 2 arrives, or gives up on it." },
  { id: "grade-attempt", primitive: "Agent evals", about: "A hit or a miss? Credits the halftime tip either way." },
];

/** Shows each step of the workflow as Inngest runs it. */
type Props = { progress: AssessmentResponse | null; isReporting: boolean; advice: string[] | null };

export function UnderTheHood({ progress, isReporting, advice }: Props) {
  const priority = priorityStatus(progress?.assessment, advice) ?? {
    status: "not started",
    about: "Priority. Smiled last time? Advice first. Practicing? Ahead of the line.",
  };
  const debounce = (progress && debounceStatus(progress.steps, isReporting)) ?? {
    status: "not started",
    about: "Waits for 2 quiet seconds, then hands over your last report.",
  };
  const retake = (progress && retakeStatus(progress, (iso) => new Date(iso).toLocaleTimeString())) ?? {
    status: "not started",
    about: "Sleeps through halftime, then opens take 2.",
  };
  const tally = (progress && tallyStatus(progress)) ?? {
    status: "not started",
    about: "Adds your certificate to the guild’s count.",
  };
  const history = (progress && progressStatus(progress)) ?? {
    status: "not started",
    about: "Adds this to your own history, for the progress on your report card.",
  };
  const timeline = (progress && timelineStatus(progress, isReporting)) ?? {
    status: "not started",
    about: "Saves your readings 5 at a time.",
  };
  return (
    <section className="panel" aria-labelledby="hood-heading">
      <h2 id="hood-heading">Under the hood</h2>
      <p>
        Every assessment starts at the front door: <code>seat-apprentice</code>. Throttling lets in 20 a minute. Priority
        decides who’s next.
      </p>
      <OneStep id="open-the-door" status={priority.status} about={priority.about} />
      <p className="next-function">
        Then take 1 is graded by one Inngest function: <code>grade-laugh</code>. Watch it work.
      </p>
      <p>
        Concurrency keys. One clerk per assessment file: only one step at a time, from any function, touches a given
        assessment. Different assessments run in parallel.
      </p>
      <StepList steps={GRADE_LAUGH} progress={progress} />
      <p className="next-function">
        This one decides when you’ve finished laughing: <code>finish-laugh</code>.
      </p>
      <OneStep id="submit-final-take" status={debounce.status} about={`Debounce. ${debounce.about}`} />
      <p className="next-function">
        The same reports go to this one, which records how it went: <code>record-laugh-timeline</code>.
      </p>
      <OneStep id="save-timeline" status={timeline.status} about={`Batching. ${timeline.about}`} />
      <p className="next-function">
        One <code>certificate.issued</code> event starts all of the next three. Each runs, and retries, on its own.
      </p>
      <p>
        This one runs halftime: <code>schedule-retake</code>.
      </p>
      <OneStep id="halftime" status={retake.status} about={`Sleep and cancel. ${retake.about}`} />
      <p className="next-function">
        This one keeps count: <code>tally-certificates</code>.
      </p>
      <OneStep id="count-certificate" status={tally.status} about={`Fan-out. ${tally.about}`} />
      <p className="next-function">
        And this one follows your progress: <code>record-progress</code>. You’re graded on your own curve.
      </p>
      <OneStep id="save-progress" status={history.status} about={`Fan-out. ${history.about}`} />
      <p className="next-function">
        When <code>grade-laugh</code> ends, it starts another to grade take 2: <code>score-take-2</code>.
      </p>
      <StepList steps={SCORE_TAKE_2} progress={progress} />
    </section>
  );
}

/** Sending an event leaves nothing in the file, so this goes by the certificate that was sent. */
function announced(stepId: string, progress: AssessmentResponse | null) {
  return stepId === "announce-certificate" && progress?.assessment?.status === "issued" ? "completed" : null;
}

function OneStep({ id, status, about }: { id: string; status: string; about: string }) {
  return (
    <ol className="steps">
      <li data-status={status}>
        <div>
          <code>{id}</code>
          <p>{about}</p>
        </div>
        <span className="step-status">{status}</span>
      </li>
    </ol>
  );
}

type StepListProps = { steps: Step[]; progress: AssessmentResponse | null; isInvoked?: boolean };

function StepList({ steps, progress, isInvoked = false }: StepListProps) {
  const replaced = wasReplaced(progress?.assessment);
  const isOver = replaced || progress?.assessment?.status === "dismissed" || progress?.steps["wait-for-attempt"] === "timed out";
  return (
    <ol className="steps">
      {steps.map(({ id, primitive, about, invokes }) => {
        const saved = progress?.steps[id] ?? announced(id, progress) ?? (isOver ? "skipped" : "not started");
        const status = replaced && (saved === "waiting" || saved === "running") ? "cancelled" : saved;
        const note = attemptsNote(progress?.steps[id], progress?.attempts[id], isInvoked);
        const isFailure = status === "failed" || status === "failed fast";
        return (
          <li key={id} data-status={status}>
            <div>
              <code>{id}</code>
              <p>
                {primitive}. {about}
              </p>
              {note && (
                <p className={isFailure ? "failure" : undefined}>
                  {note} {isFailure && progress?.assessment?.dismissal}
                </p>
              )}
            </div>
            <span className="step-status">{status}</span>
            {invokes && (
              <div className="invoked">
                <p>
                  Its own run, with its own retries: <code>{invokes.name}</code>
                </p>
                <StepList steps={invokes.steps} progress={progress} isInvoked />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
