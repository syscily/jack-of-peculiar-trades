// Runs two assessments at once and skips the countdown in the first. Then dismisses a third while its timeline is being
// saved. See "Watch the clerk" in the README.
import { Inngest } from "inngest";

const APP = process.env.APP_URL ?? "http://localhost:3000";
const inngest = new Inngest({ id: "clerk" });

const laugh = { durationMs: 2000, loudDb: -28, peakDb: -12, pitchHz: 300, laughConfidence: 0.5, heardInstead: null };
const smileTimeline = Array.from({ length: 50 }, (_, i) => ({ atMs: i * 100, smile: 0, mouth: 0.1 }));

async function waitUntil(name, assessmentId, isReady) {
  for (let tries = 0; tries < 600; tries++) {
    const { assessment } = await (await fetch(`${APP}/api/assessments/${assessmentId}`)).json();
    if (assessment && isReady(assessment)) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`${name} took too long. Is the Dev Server running?`);
}

async function assess(name, skipHalftime) {
  const apprenticeId = crypto.randomUUID();
  const post = async (path, body) => {
    const response = await fetch(`${APP}/api/assessments${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ apprenticeId, ...body }),
    });
    if (!response.ok) throw new Error(`${path} said ${response.status}`);
    return response.json();
  };
  const { assessmentId } = await post("", {});
  const until = (isReady) => waitUntil(name, assessmentId, isReady);

  console.log(`${name}: ${assessmentId}`);
  await until((assessment) => assessment.status === "waiting");
  await post(`/${assessmentId}/evidence`, { isFinal: true, elapsedMs: 5000, laugh, smile: { maxSmile: 0, smileTimeline } });
  await until((assessment) => assessment.wakeAt);
  console.log(`${name}: certificate issued`);
  if (skipHalftime) {
    await post(`/${assessmentId}/ready`, {}); // sends retake.started-early
    console.log(`${name}: sent retake.started-early`);
  }
}

/** Sends a full batch of readings, then a dismissal while it's being saved, so two functions want the same file at once. */
async function dismissMidSave(name) {
  const ids = { assessmentId: crypto.randomUUID(), apprenticeId: crypto.randomUUID() };
  console.log(`${name}: ${ids.assessmentId}`);
  const reports = [1000, 2000, 3000, 4000, 5000].map((elapsedMs) => ({
    name: "laugh.reported",
    data: { ...ids, elapsedMs, reading: { elapsedMs, laugh: 0 } },
  }));
  await inngest.send(reports);
  await new Promise((resolve) => setTimeout(resolve, 300)); // by now the batch is being saved
  await inngest.send({ name: "assessment.dismissed", data: { ...ids, reason: "A test of the clerk." } });
  await waitUntil(name, ids.assessmentId, ({ status, timeline }) => status === "dismissed" && timeline?.readings.length === 5);
  console.log(`${name}: dismissed, and its 5 readings were kept`);
}

await Promise.all([assess("First", true), assess("Second", false)]);
await dismissMidSave("Third");
console.log("Compare the step times in the Dev Server's Runs tab.");
