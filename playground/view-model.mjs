import { NSCValidator } from '../src/nsc-validator.mjs';

export function toViewModel(report) {
  let verdict;
  let verdictKey;
  if (report && report.assessment === 'failed') {
    verdict = 'ASSESSMENT FAILED';
    verdictKey = 'failed';
  } else if (!report || report.valid === false) {
    verdict = 'INVALID';
    verdictKey = 'invalid';
  } else if (report.readiness && report.readiness.status === 'blocked') {
    verdict = 'VALID, BLOCKED';
    verdictKey = 'blocked';
  } else if (report.readiness && report.readiness.status === 'ready') {
    verdict = 'VALID, READY';
    verdictKey = 'ready';
  } else {
    verdict = 'VALID (not fully assessed)';
    verdictKey = 'partial';
  }

  const diagnostics = (report && Array.isArray(report.diagnostics)) ? report.diagnostics : [];
  const rows = diagnostics.map((d) => [
    d.code,
    d.class,
    d.path === '' ? '(whole document)' : d.path,
    d.message,
  ]);

  return {
    verdict,
    verdictKey,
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
