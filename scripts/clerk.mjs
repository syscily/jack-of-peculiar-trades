// Runs two assessments at once and skips halftime in the first. See "Watch the clerk" in the README.
const APP = process.env.APP_URL ?? "http://localhost:3000";

const laugh = { durationMs: 2000, loudDb: -28, peakDb: -12, pitchHz: 300, laughConfidence: 0.5, heardInstead: null };
const smileTimeline = Array.from({ length: 50 }, (_, i) => ({ atMs: i * 100, smile: 0 }));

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
  const until = async (isReady) => {
    for (let tries = 0; tries < 600; tries++) {
      const { assessment } = await (await fetch(`${APP}/api/assessments/${assessmentId}`)).json();
      if (assessment && isReady(assessment)) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`${name} took too long. Is the Dev Server running?`);
  };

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

await Promise.all([assess("First", true), assess("Second", false)]);
console.log("Compare the step times in the Dev Server's Runs tab.");
