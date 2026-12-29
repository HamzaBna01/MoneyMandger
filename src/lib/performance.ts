// Measure database waits separately from route rendering. Never log query inputs.
export function timeReads(operation: string) {
  const start = performance.now();
  return () => {
    const ms = Math.round(performance.now() - start);
    if (ms >= 250 || process.env.BARAKAH_TIMINGS === "1") {
      console.info("Barakah reads", { operation, ms, region: process.env.VERCEL_REGION });
    }
  };
}
