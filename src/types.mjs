// NSC Validator constants and lookup tables (NSC-VAL v0.4).
// Covers spec ids §3.3 (version identifiers), §3.4 (execution profile constants),
// §5 (closed catalogue: class+level per code), §6.1 (report constants), §13.2
// (allowed value-locator languages per collection-locator language), §13.4
// (lenient absence actions). Pure data; no logic beyond lookups.

export const VALIDATOR = 'nsc-val/0.4';
export const BUILD = 'nsc-validator/1.2.0';

// §3.4, §6.1: the default execution profile. The pinned test asserts
// `M.PROFILE === 'nsc-exec/1'`, so PROFILE is the default-profile string.
// The named-profile pair is exported separately as PROFILES for callers
// that need to spell either profile without a magic string.
export const PROFILE = 'nsc-exec/1';
export const PROFILES = Object.freeze({ V1: 'nsc-exec/1', V2: 'nsc-exec/2' });

export const SCHEMA_VERSION = '1.0-draft.4';
export const SCHEMA_SHA256 =
  'f121c14a093809a0aee58473f241849e55cb47b7c7a2dae3456962d229b094b4';

// §5: the closed catalogue. The family letter fixes the class.
const R_CODES = [
  '01','02','03','04','05','06','07','08','09',
  '11','12','14','16','17','20','21','22','23',
  '24','25','26','27','28','29','30',
];
const X_CODES = ['01','02','03','04','05','06','07','08','09'];
const A_CODES = ['01','02','03','04','05','06','07','08'];

const CLASS_BY_CODE = new Map();
CLASS_BY_CODE.set('NSC-S00', 'validity');
CLASS_BY_CODE.set('NSC-S01', 'validity');
CLASS_BY_CODE.set('NSC-S99', 'fault');
for (const n of R_CODES) CLASS_BY_CODE.set('NSC-R' + n, 'validity');
for (const n of X_CODES) CLASS_BY_CODE.set('NSC-X' + n, 'readiness');
for (const n of A_CODES) CLASS_BY_CODE.set('NSC-A' + n, 'advisory');

// §6.1: level is 0 for S00, 1 for S01, 2 for every R/X/A code.
// S99 reports at the levelReached of the failed run; the LEVEL_OF lookup
// returns 2 for S99 as a safe default (the catalogue is the only meaningful
// source for this function; the actual S99 report uses levelReached).
const LEVEL_BY_CODE = new Map();
LEVEL_BY_CODE.set('NSC-S00', 0);
LEVEL_BY_CODE.set('NSC-S01', 1);
LEVEL_BY_CODE.set('NSC-S99', 2);
for (const n of R_CODES) LEVEL_BY_CODE.set('NSC-R' + n, 2);
for (const n of X_CODES) LEVEL_BY_CODE.set('NSC-X' + n, 2);
for (const n of A_CODES) LEVEL_BY_CODE.set('NSC-A' + n, 2);

export function CLASS_OF(code) {
  return CLASS_BY_CODE.get(code);
}

export function LEVEL_OF(code) {
  return LEVEL_BY_CODE.get(code);
}

// §13.2: value-locator languages allowed inside each collection-locator
// language. A collection whose locator is JSON-shaped (jsonpath or
// json-pointer) may hold value locators in any of the three JSON languages;
// a row-shaped collection may hold column or sql-column.
const JSON_VALUE_LANGS = Object.freeze(['jsonpath', 'json-pointer', 'property']);
const ROW_VALUE_LANGS = Object.freeze(['column', 'sql-column']);

export const COLLECTION_LANGS = Object.freeze({
  'jsonpath': JSON_VALUE_LANGS,
  'json-pointer': JSON_VALUE_LANGS,
  'rows': ROW_VALUE_LANGS,
});

// §13.4: the three absence actions whose effect is lenient (no-observation,
// no-value, normalize-to-null). Used by FR-302 and FR-303.
export const LENIENT_ABSENCE = Object.freeze([
  'no-observation',
  'no-value',
  'normalize-to-null',
]);
