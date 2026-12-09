import { SCHEMA_VERSION, SCHEMA_SHA256 } from './types.mjs';
import { admit, Inadmissible } from './admission.mjs';
import { checkStructure } from './schema-check.mjs';
import { buildIndex } from './contract-index.mjs';
import { checkReference } from './rules-reference.mjs';
import { checkValue } from './rules-value.mjs';
import { contractDigest, checkProvenance } from './rules-provenance.mjs';
import { faultReport, buildReport, serializeReport } from './report.mjs';

const BUILD = 'nsc-validator/1.1.0';

function readMaxLevel(options) {
  if (options === null || typeof options !== 'object') return 2;
  let desc;
  try { desc = Object.getOwnPropertyDescriptor(options, 'maxLevel'); } catch { return 2; }
  if (!desc || !('value' in desc)) return 2;
  const v = desc.value;
  return v === 0 || v === 1 || v === 2 ? v : 2;
}

function admissionDiagnostic(error) {
  const message = error && typeof error.message === 'string' && error.message.length > 0
    ? error.message
    : 'Input is not admissible under \u00a74.';
  return { code: 'NSC-S00', class: 'validity', level: 0, path: '', message };
}

function finalize(report) {
  return { ...report, build: BUILD };
}

function validate(input, options) {
  let maxLevel = 2;
  let levelReached = 0;
  try {
    maxLevel = readMaxLevel(options);

    let contract;
    try {
      contract = admit(input);
    } catch (e) {
      if (e instanceof Inadmissible) {
        return finalize(buildReport({
          maxLevel,
          levelReached: 0,
          contractId: null,
          computedSha256: null,
          diagnostics: [admissionDiagnostic(e)],
        }));
      }
      throw e;
    }

    const contractId = typeof contract.contractId === 'string' ? contract.contractId : null;

    if (maxLevel === 0) {
      return finalize(buildReport({
        maxLevel,
        levelReached: 0,
        contractId,
        computedSha256: null,
        diagnostics: [],
      }));
    }

    levelReached = 1;
    const schemaDiags = checkStructure(contract);
    if (schemaDiags.length > 0) {
      return finalize(buildReport({
        maxLevel,
        levelReached: 1,
        contractId,
        computedSha256: null,
        diagnostics: schemaDiags,
      }));
    }
    if (maxLevel === 1) {
      return finalize(buildReport({
        maxLevel,
        levelReached: 1,
        contractId,
        computedSha256: null,
        diagnostics: [],
      }));
    }

    levelReached = 2;
    const index = buildIndex(contract);
    const digest = contractDigest(contract);
    const diagnostics = [
      ...checkReference(contract, index),
      ...checkValue(contract, index),
      ...checkProvenance(contract, index, digest),
    ];
    return finalize(buildReport({
      maxLevel,
      levelReached: 2,
      contractId,
      computedSha256: digest,
      diagnostics,
    }));
  } catch {
    return finalize(faultReport(maxLevel, levelReached));
  }
}

function hash(contract) {
  return contractDigest(admit(contract));
}

export const NSCValidator = Object.freeze({
  validate,
  hash,
  serializeReport,
  build: BUILD,
  schemaVersion: SCHEMA_VERSION,
  schemaSha256: SCHEMA_SHA256,
});
