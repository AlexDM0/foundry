/** A session's closing report, its fields read without trusting its shape. */

function reportFieldOf(report: unknown, field: string): unknown {
  return typeof report === 'object' && report !== null && Object.hasOwn(report, field) ? (report as Record<string, unknown>)[field] : undefined;
}

export const BuildReport = Object.freeze({ reportFieldOf });
