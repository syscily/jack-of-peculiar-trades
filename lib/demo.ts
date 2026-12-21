/** Demo switches (like the flaky coach toggle) only appear in dev or when demo mode is on. */
export function isDemoMode(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_MODE === "1";
}
