// Fills the line, then lets one mid-practice and one ordinary apprentice join it at the same moment, 8 times. Takes
// about 2 and a half minutes. See "Watch the line" in the README.
import { Inngest } from "inngest";

const APP = process.env.APP_URL ?? "http://localhost:3000";
const ROUNDS = 8;
const inngest = new Inngest({ id: "rush" });

const start = (midPractice) => ({
  name: "assessment.started",
  data: {
    assessmentId: crypto.randomUUID(),
    apprenticeId: crypto.randomUUID(),
    firstAttempt: !midPractice,
    smiledLastTime: false,
    midPractice,
  },
});
const ordinary = (count) => Array.from({ length: count }, () => start(false));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isOpen = async ({ data }) => {
  const { assessment } = await (await fetch(`${APP}/api/assessments/${data.assessmentId}`)).json();
  return Boolean(assessment?.status);
};

/** Resolves to how many seconds it took to open. */
async function opened(event, sentAt) {
  while (!(await isOpen(event))) {
    if (Date.now() - sentAt > 70_000) throw new Error("It never opened. Is the Dev Server running?");
    await pause(200);
  }
  return (Date.now() - sentAt) / 1000;
}

await inngest.send(ordinary(25)); // as many as can start together
await pause(2000);

const results = [];
for (let round = 1; round <= ROUNDS; round++) {
  const line = ordinary(4);
  await inngest.send(line);
  await pause(1000);

  // Sent in one request. Which is listed first alternates, so that can't decide it.
  const [practicing, other] = [start(true), start(false)];
  const waiting = (await Promise.all(line.map(isOpen))).filter((open) => !open).length;
  await inngest.send(round % 2 ? [practicing, other] : [other, practicing]);
  const sentAt = Date.now();
  const [midPractice, plain] = await Promise.all([opened(practicing, sentAt), opened(other, sentAt)]);
  results.push({
    "already in line": waiting,
    "mid-practice waited (s)": Number(midPractice.toFixed(1)),
    "ordinary waited (s)": Number(plain.toFixed(1)),
    "opened first": midPractice < plain ? "mid-practice" : "ordinary",
  });
  console.log(`Round ${round} of ${ROUNDS} done.`);
}
console.table(results);
