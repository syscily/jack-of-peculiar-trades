import { Inngest } from "inngest";

// Dev vs cloud mode comes from the environment (INNGEST_DEV=1 locally), never from code.
export const inngest = new Inngest({ id: "jack-of-peculiar-trades" });
