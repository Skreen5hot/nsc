// src/nsc-validator.mjs -- the public entry point.
// Pure assembly: read options as own data properties only, admit, gate the
// levels, call the rule modules, build the report, all inside one guard that
// turns any exception into an NSC-S99 fault report (FR-99).

import { CLASS_OF, LEVEL_OF, SCHEMA_VERSION, SCHEMA_SHA256 } from './types.mjs';
import { admit, Inadmissible } from './admission.mjs';
import { checkStructure } from './schema-check.mjs';
import { buildIndex } from './contract-index.mjs';
import { checkReference } from './rules-reference.mjs';
import { checkValue } from './rules-value.mjs';
import { contractDigest, checkProvenance } from './rules-provenance.mjs';
import { faultReport, buildReport, serializeReport } from './report.mjs';

const BUILD = 'nsc-validator/1.1.1';

function readMaxLevel(options) {
  if (options === null || options === undefined) return 2;
  if (typeof options !== 'object') return 2;
  const desc = Object.getOwnPropertyDescriptor(options, 'maxLevel');
  if (!desc) return 2;
  if (!('value' in desc)) return 2;
  const v = desc.value;
  if (v === 0 || v === 1 || v === 2) return v;
  return 2;
}

function contractIdOf(contract) {
  if (contract && typeof contract === 'object') {
    const id = contract.contractId;
    if (typeof id === 'string') return id;
  }
  return null;
}

// Ensure the report carries this build's identifier. The report module may
// have been built for an earlier build string (1.1.0); §3.3 says only this
// module is rebuilt for the 1.1.1 correction, so we authoritatively stamp
// build here. Spreading into a fresh object avoids mutating a frozen report.
function stampBuild(report) {
  if (!report || typeof report !== 'object') return report;
  if (report.build === BUILD) return report;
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
        return stampBuild(buildReport({
          maxLevel,
          levelReached: 0,
          contractId: null,
          computedSha256: null,
          build: BUILD,
          diagnostics: [{
            code: 'NSC-S00',
            class: CLASS_OF('NSC-S00'),
            level: LEVEL_OF('NSC-S00'),
            path: '',
            message: (e && typeof e.message === 'string' && e.message) ? e.message : 'inadmissible input'
          }]
        }));
      }
      throw e;
    }

    const cid = contractIdOf(contract);

    if (maxLevel === 0) {
      return stampBuild(buildReport({
        maxLevel,
        levelReached: 0,
        contractId: cid,
        computedSha256: null,
        build: BUILD,
        diagnostics: []
      }));
    }

    levelReached = 1;
    const structural = checkStructure(contract);
    if (structural.length > 0) {
      return stampBuild(buildReport({
        maxLevel,
        levelReached: 1,
        contractId: cid,
        computedSha256: null,
        build: BUILD,
        diagnostics: structural
      }));
    }

    if (maxLevel === 1) {
      return stampBuild(buildReport({
        maxLevel,
        levelReached: 1,
        contractId: cid,
        computedSha256: null,
        build: BUILD,
        diagnostics: []
      }));
    }

    levelReached = 2;
    const index = buildIndex(contract);
    const digest = contractDigest(contract);
    const diagnostics = [
      ...checkReference(contract, index),
      ...checkValue(contract, index),
      ...checkProvenance(contract, index, digest)
    ];

    return stampBuild(buildReport({
      maxLevel,
      levelReached: 2,
      contractId: cid,
      computedSha256: digest,
      build: BUILD,
      diagnostics
    }));
  } catch (_e) {
    return stampBuild(faultReport(maxLevel, levelReached));
  }
}

function hash(contract) {
  const admitted = admit(contract);
  return contractDigest(admitted);
}

export const NSCValidator = Object.freeze({
  validate,
  hash,
  serializeReport,
  build: BUILD,
  schemaVersion: SCHEMA_VERSION,
  schemaSha256: SCHEMA_SHA256
});
