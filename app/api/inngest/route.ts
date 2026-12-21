import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { assessAttempt } from "@/inngest/functions/assess-attempt";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [assessAttempt],
});
