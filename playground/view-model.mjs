import { NSCValidator } from '../src/nsc-validator.mjs';

export function toViewModel(report) {
  const rows = report.diagnostics.map((d) => [d.code, d.class, d.path, d.message]);
  return {
    verdict: computeVerdict(report),
    readiness: report.readiness,
    levelReached: report.levelReached,
    summary: {
      errors: report.summary.errors,
      blockers: report.summary.blockers,
      advisories: report.summary.advisories,
    },
    computedSha256: report.computedSha256,
    versions: {
      validator: report.validator,
      build: report.build,
      schemaVersion: report.schemaVersion,
    },
    rows,
    raw: NSCValidator.serializeReport(report),
  };
}

function computeVerdict(report) {
  if (report && report.assessment === 'failed') return 'ASSESSMENT FAILED';
  if (!report || report.valid !== true) return 'INVALID';
  const status = report.readiness && report.readiness.status;
  if (status === 'blocked') return 'VALID, BLOCKED';
  if (status === 'ready') return 'VALID, READY';
  return 'VALID (not fully assessed)';
}
