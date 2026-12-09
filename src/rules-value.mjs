import { CLASS_OF, LEVEL_OF, COLLECTION_LANGS, LENIENT_ABSENCE } from './types.mjs';
import { isJsonPathProfile, isOrderedRowRange } from './locator-grammar.mjs';
import { analyzeSequence } from './normalization.mjs';

const diag = (code, path, message) => ({
  code,
  path,
  class: CLASS_OF(code),
  level: LEVEL_OF(code),
  message
});

const toSet = (v) => {
  if (v instanceof Set) return v;
  if (Array.isArray(v)) return new Set(v);
  if (v && typeof v === 'object') return new Set(Object.keys(v));
  return new Set();
};

const LENIENT = toSet(LENIENT_ABSENCE);

const allowedCache = new Map();
const allowedInside = (collLang) => {
  if (allowedCache.has(collLang)) return allowedCache.get(collLang);
  const v = COLLECTION_LANGS ? COLLECTION_LANGS[collLang] : undefined;
  const s = v === undefined || v === null ? null : toSet(v);
  allowedCache.set(collLang, s);
  return s;
};

const isJsonMedia = (mt) => {
  if (typeof mt !== 'string') return false;
  const m = mt.toLowerCase();
  return m === 'application/json' || /^application\/[^+\s/]+\+json$/.test(m);
};

const isDelimMedia = (mt) => {
  if (typeof mt !== 'string') return false;
  const m = mt.toLowerCase();
  return m === 'text/csv' || m === 'text/tab-separated-values';
};

const isLeapYear = (y) => (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
const lastDay = (y, m) => {
  if (m === 2) return isLeapYear(y) ? 29 : 28;
  return m === 4 || m === 6 || m === 9 || m === 11 ? 30 : 31;
};

const DATE_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const TIME_RE = /^([0-9]{2}):([0-9]{2}):([0-9]{2})(\.[0-9]+)?(Z|([+\-])([0-9]{2}):([0-9]{2}))$/;

const isValidDate = (s) => {
  if (typeof s !== 'string') return false;
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (y < 1 || y > 9999) return false;
  if (mo < 1 || mo > 12) return false;
  if (d < 1 || d > lastDay(y, mo)) return false;
  return true;
};

const isValidTime = (s) => {
  if (typeof s !== 'string') return false;
  const m = TIME_RE.exec(s);
  if (!m) return false;
  if (+m[1] > 23 || +m[2] > 59 || +m[3] > 59) return false;
  if (m[5] !== 'Z') {
    const oh = +m[7], om = +m[8];
    if (oh > 14 || om > 59) return false;
    if (oh === 14 && om !== 0) return false;
  }
  return true;
};

const isValidDateTime = (s) => {
  if (typeof s !== 'string' || s.length < 20 || s[10] !== 'T') return false;
  return isValidDate(s.slice(0, 10)) && isValidTime(s.slice(11));
};

const enumAdmissible = (v, kind) => {
  switch (kind) {
    case 'string':
    case 'uri':
    case 'binary':
      return typeof v === 'string';
    case 'date':
      return isValidDate(v);
    case 'time':
      return isValidTime(v);
    case 'datetime':
      return isValidDateTime(v);
    case 'integer':
      return typeof v === 'number' && Number.isFinite(v) && Number.isInteger(v);
    case 'decimal':
      return typeof v === 'number' && Number.isFinite(v);
    case 'boolean':
      return typeof v === 'boolean';
    case 'object':
    case 'reference':
      return false;
    default:
      return true;
  }
};

const compiles = (p) => {
  try { new RegExp(String(p), 'u'); return true; } catch { return false; }
};

const CLOSED_ROWS_RE = /^\d+:\d+$/;

const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export function checkValue(contract, index) {
  const out = [];
  const collections = Array.isArray(contract.collections) ? contract.collections : [];
  const entities = Array.isArray(contract.entities) ? contract.entities : [];
  const source = contract.source && typeof contract.source === 'object' ? contract.source : {};
  const artifacts = Array.isArray(source.artifacts) ? source.artifacts : [];

  const collLangByEntity = new Map();
  for (const c of collections) {
    if (!c || typeof c !== 'object' || !c.entity) continue;
    const lang = c.locator && c.locator.language;
    const list = collLangByEntity.get(c.entity) || [];
    list.push(lang);
    collLangByEntity.set(c.entity, list);
  }

  const checkLocatorBasic = (locator, path) => {
    if (!locator || typeof locator !== 'object') return;
    if (locator.confidence === 'placeholder') {
      out.push(diag('NSC-X01', path, 'Locator confidence is placeholder'));
    }
    if (locator.language === 'sql-column') {
      out.push(diag('NSC-X03', path + '/language', 'Locator language sql-column is not supported by the execution profile'));
    }
    if (locator.language === 'jsonpath' && typeof locator.expression === 'string') {
      if (!isJsonPathProfile(locator.expression)) {
        out.push(diag('NSC-R08', path + '/expression', 'JSONPath expression is outside the NSC profile'));
      }
    }
    if (locator.language === 'rows' && typeof locator.expression === 'string') {
      const expr = locator.expression;
      if (CLOSED_ROWS_RE.test(expr) && !isOrderedRowRange(expr)) {
        out.push(diag('NSC-R08', path + '/expression', 'Closed rows range has start after end'));
      }
    }
  };

  const checkCompat = (vlang, collLangs, path) => {
    if (!vlang) return;
    for (const cLang of collLangs) {
      const allowed = allowedInside(cLang);
      if (allowed && !allowed.has(vlang)) {
        out.push(diag('NSC-R07', path + '/language',
          'Locator language ' + vlang + ' is not allowed inside a ' + cLang + ' collection'));
        return;
      }
    }
  };

  for (let i = 0; i < collections.length; i++) {
    const c = collections[i];
    if (!c || typeof c !== 'object') continue;
    const cPath = '/collections/' + i;
    checkLocatorBasic(c.locator, cPath + '/locator');

    const rc = c.recordClassification;
    if (rc && typeof rc === 'object') {
      const tar = rc.transportArtifactRules;
      if (Array.isArray(tar)) {
        const cLang = c.locator && c.locator.language;
        for (let n = 0; n < tar.length; n++) {
          const rule = tar[n];
          if (!rule || typeof rule !== 'object') continue;
          const rPath = cPath + '/recordClassification/transportArtifactRules/' + n;
          if (rule.operator === 'matches' && typeof rule.pattern === 'string' && !compiles(rule.pattern)) {
            out.push(diag('NSC-R12', rPath + '/pattern', 'Classification predicate pattern does not compile'));
          }
          if (Array.isArray(rule.locators)) {
            for (let m = 0; m < rule.locators.length; m++) {
              const loc = rule.locators[m];
              const lPath = rPath + '/locators/' + m;
              checkLocatorBasic(loc, lPath);
              if (cLang && loc && typeof loc === 'object') {
                checkCompat(loc.language, [cLang], lPath);
              }
            }
          }
        }
      }
    }
  }

  for (let k = 0; k < artifacts.length; k++) {
    const a = artifacts[k];
    if (!a || typeof a !== 'object') continue;

    const boundByLangs = [];
    for (const c of collections) {
      if (!c || typeof c !== 'object') continue;
      const ba = index && typeof index.boundArtifact === 'function' ? index.boundArtifact(c) : null;
      if (ba === a) {
        boundByLangs.push(c.locator && c.locator.language);
      }
    }
    if (boundByLangs.length === 0) continue;

    if (boundByLangs.indexOf('rows') !== -1 && a.dialect && typeof a.dialect === 'object'
        && a.dialect.headerRows !== undefined && a.dialect.headerRows !== 1) {
      out.push(diag('NSC-X05', '/source/artifacts/' + k + '/dialect/headerRows',
        'Only one header row is supported by the execution profile'));
    }

    if (typeof a.mediaType === 'string') {
      const isJson = isJsonMedia(a.mediaType);
      const isDelim = isDelimMedia(a.mediaType);
      if (!isJson && !isDelim) {
        out.push(diag('NSC-X07', '/source/artifacts/' + k + '/mediaType',
          'Media type is neither JSON nor delimited text'));
      }
    }
  }

  const topNorm = contract.normalization;
  if (topNorm && typeof topNorm === 'object' && Array.isArray(topNorm.defaultStringOperations)) {
    const dso = topNorm.defaultStringOperations;
    for (let n = 0; n < dso.length; n++) {
      const op = dso[n];
      if (op && typeof op === 'object' && typeof op.pattern === 'string' && !compiles(op.pattern)) {
        out.push(diag('NSC-R12', '/normalization/defaultStringOperations/' + n + '/pattern',
          'Default normalization pattern does not compile'));
      }
    }
  }

  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!e || typeof e !== 'object') continue;
    const identity = e.identity && typeof e.identity === 'object' ? e.identity : {};
    const idStrategy = identity.strategy;
    const idComponents = Array.isArray(identity.components) ? identity.components : [];
    const isIdComponent = (attrId) => {
      if (idStrategy !== 'direct' && idStrategy !== 'composite') return false;
      return idComponents.indexOf(attrId) !== -1;
    };
    const attrs = Array.isArray(e.attributes) ? e.attributes : [];
    const collLangs = collLangByEntity.get(e.id) || [];

    for (let j = 0; j < attrs.length; j++) {
      const a = attrs[j];
      if (!a || typeof a !== 'object') continue;
      const aPath = '/entities/' + i + '/attributes/' + j;
      const locator = a.source && typeof a.source === 'object' ? a.source.locator : undefined;
      const lPath = aPath + '/source/locator';

      checkLocatorBasic(locator, lPath);
      if (locator && typeof locator === 'object') {
        checkCompat(locator.language, collLangs, lPath);
      }

      const norm = Array.isArray(a.normalization) ? a.normalization : [];
      for (let n = 0; n < norm.length; n++) {
        const op = norm[n];
        if (op && typeof op === 'object' && typeof op.pattern === 'string' && !compiles(op.pattern)) {
          out.push(diag('NSC-R12', aPath + '/normalization/' + n + '/pattern',
            'Normalization pattern does not compile'));
        }
      }

      const kind = a.value && typeof a.value === 'object' ? a.value.kind : undefined;
      const cons = a.constraints;
      if (cons && typeof cons === 'object' && !Array.isArray(cons)) {
        const applyBounds = kind === 'integer' || kind === 'decimal';
        const applyLen = kind === 'string' || kind === 'uri';
        const hasMin = hasOwn(cons, 'minimum');
        const hasMax = hasOwn(cons, 'maximum');
        const hasMinL = hasOwn(cons, 'minLength');
        const hasMaxL = hasOwn(cons, 'maxLength');
        const hasPat = hasOwn(cons, 'pattern');
        const hasEnum = hasOwn(cons, 'enum');

        if (hasMin && !applyBounds) out.push(diag('NSC-R14', aPath + '/constraints/minimum', 'minimum applies only to integer and decimal'));
        if (hasMax && !applyBounds) out.push(diag('NSC-R14', aPath + '/constraints/maximum', 'maximum applies only to integer and decimal'));
        if (hasMinL && !applyLen) out.push(diag('NSC-R14', aPath + '/constraints/minLength', 'minLength applies only to string and uri'));
        if (hasMaxL && !applyLen) out.push(diag('NSC-R14', aPath + '/constraints/maxLength', 'maxLength applies only to string and uri'));
        if (hasPat && !applyLen) out.push(diag('NSC-R14', aPath + '/constraints/pattern', 'pattern applies only to string and uri'));

        if (applyBounds && hasMin && hasMax
            && typeof cons.minimum === 'number' && typeof cons.maximum === 'number'
            && cons.minimum > cons.maximum) {
          out.push(diag('NSC-R14', aPath + '/constraints', 'minimum exceeds maximum'));
        }
        if (applyLen && hasMinL && hasMaxL
            && typeof cons.minLength === 'number' && typeof cons.maxLength === 'number'
            && cons.minLength > cons.maxLength) {
          out.push(diag('NSC-R14', aPath + '/constraints', 'minLength exceeds maxLength'));
        }

        if (applyLen && hasPat && typeof cons.pattern === 'string' && !compiles(cons.pattern)) {
          out.push(diag('NSC-R14', aPath + '/constraints/pattern', 'Constraint pattern does not compile'));
        }

        if (hasEnum && Array.isArray(cons.enum)) {
          let bad = false;
          for (const v of cons.enum) {
            if (!enumAdmissible(v, kind)) { bad = true; break; }
          }
          if (bad) {
            out.push(diag('NSC-R14', aPath + '/constraints/enum',
              'Enum value is not admissible for kind ' + String(kind)));
          }
        }
      }

      const ev = a.evidence;
      if (ev && typeof ev === 'object' && !Array.isArray(ev)) {
        if (typeof ev.sampleSize === 'number' && typeof ev.occurrences === 'number'
            && ev.occurrences > ev.sampleSize) {
          out.push(diag('NSC-R20', aPath + '/evidence', 'occurrences exceeds sampleSize'));
        }
        if (typeof ev.observedValueCount === 'number'
            && ev.typeDistribution && typeof ev.typeDistribution === 'object'
            && !Array.isArray(ev.typeDistribution)) {
          let sum = 0;
          for (const kk of Object.keys(ev.typeDistribution)) {
            const nn = ev.typeDistribution[kk];
            if (typeof nn === 'number') sum += nn;
          }
          if (sum !== ev.observedValueCount) {
            out.push(diag('NSC-R20', aPath + '/evidence/typeDistribution',
              'typeDistribution does not sum to observedValueCount'));
          }
        }
      }

      const abs = a.absence;
      if (abs && typeof abs === 'object' && !Array.isArray(abs)) {
        let lenient = false;
        for (const key of ['missing', 'null', 'emptyString', 'emptyArray']) {
          if (LENIENT.has(abs[key])) { lenient = true; break; }
        }
        if (lenient) {
          if (isIdComponent(a.id)) {
            out.push(diag('NSC-A03', aPath + '/absence',
              'A direct or composite identity component has a lenient absence action'));
          } else {
            const minCard = a.value && a.value.cardinality && typeof a.value.cardinality.min === 'number'
              ? a.value.cardinality.min : 0;
            if (minCard >= 1) {
              out.push(diag('NSC-A02', aPath + '/absence',
                'A mandatory attribute has a lenient absence action'));
            }
          }
        }
      }

      if (norm.length > 0) {
        const locLang = locator && typeof locator === 'object' ? locator.language : undefined;
        const start = locLang === 'column'
          ? { type: 'string', min: 0, exact: true }
          : { type: null, min: 0, exact: false };
        const max = a.value && a.value.cardinality ? a.value.cardinality.max : undefined;
        const result = analyzeSequence(norm, kind, max, start);
        if (result && result.blocker) {
          const idx = typeof result.blocker.index === 'number' ? result.blocker.index : 0;
          out.push(diag('NSC-X06', aPath + '/normalization/' + idx,
            (result.blocker.reason && typeof result.blocker.reason === 'string')
              ? result.blocker.reason
              : 'Normalization operation rejects its input type or shape'));
        } else if (result && result.advisory) {
          out.push(diag('NSC-A04', aPath + '/normalization',
            typeof result.advisory === 'string'
              ? result.advisory
              : 'Normalization leaves a value inconsistent with the declared kind or cardinality'));
        }
      }
    }
  }

  return out;
}
