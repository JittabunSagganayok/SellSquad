export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureAutoRadarSchedulerStarted } = await import(
      "./lib/campaign-scanner"
    );
    ensureAutoRadarSchedulerStarted();
  }
}
