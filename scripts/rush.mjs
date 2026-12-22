// Sends 40 new assessments at once, then one from someone mid-practice. See "Watch the line" in the README.
import { Inngest } from "inngest";

const APP = process.env.APP_URL ?? "http://localhost:3000";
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
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isOpen = async ({ data }) => {
  const { assessment } = await (await fetch(`${APP}/api/assessments/${data.assessmentId}`)).json();
  return Boolean(assessment?.status);
};

const rush = Array.from({ length: 40 }, () => start(false));
await inngest.send(rush);
console.log("Sent 40 new assessments.");
await pause(2000);

const practicing = start(true);
await inngest.send(practicing);
const sentAt = Date.now();
const countOpen = async () => (await Promise.all(rush.map(isOpen))).filter(Boolean).length;
console.log(`Sent one mid-practice. ${40 - (await countOpen())} were in line before it.`);

while (!(await isOpen(practicing))) {
  if (Date.now() - sentAt > 70_000) throw new Error("It never opened. Is the Dev Server running?");
  await pause(500);
}
const seconds = Math.round((Date.now() - sentAt) / 1000);
console.log(`It opened after ${seconds} s, with ${40 - (await countOpen())} of the others still in line.`);
