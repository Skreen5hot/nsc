import { CLASS_OF, LEVEL_OF, COLLECTION_LANGS, LENIENT_ABSENCE } from './types.mjs';
import { isJsonPathProfile, isOrderedRowRange } from './locator-grammar.mjs';
import { analyzeSequence } from './normalization.mjs';

const CLOSED_ROWS = /^\d+:\d+$/;

export function checkValue(contract, index) {
  const diags = [];
  const emit = (code, path, message) => {
    diags.push({ code, path, class: CLASS_OF(code), level: LEVEL_OF(code), message });
  };

  const isLenient = (action) => {
    if (action === undefined || action === null) return false;
    for (const a of LENIENT_ABSENCE) if (a === action) return true;
    return false;
  };

  const allowedValueLangs = (collectionLang) => {
    if (!COLLECTION_LANGS) return new Set();
    const v = (typeof COLLECTION_LANGS.get === 'function')
      ? COLLECTION_LANGS.get(collectionLang)
      : COLLECTION_LANGS[collectionLang];
    return v ? new Set(v) : new Set();
  };

  const compiles = (p) => {
    try { new RegExp(p, 'u'); return true; } catch { return false; }
  };

  const isJsonMediaType = (mt) => /^application\/(?:json|[^\/\s]+\+json)$/.test(mt);
  const isDelimMediaType = (mt) => mt === 'text/csv' || mt === 'text/tab-separated-values';

  const checkExpressionGrammar = (lang, expr, path) => {
    if (typeof expr !== 'string') return;
    if (lang === 'jsonpath' && !isJsonPathProfile(expr)) {
      emit('NSC-R08', path, 'jsonpath expression is outside the NSC profile.');
    } else if (lang === 'rows' && CLOSED_ROWS.test(expr) && !isOrderedRowRange(expr)) {
      emit('NSC-R08', path, 'rows range is not ordered.');
    }
  };

  const enumValueOk = (v, kind) => {
    switch (kind) {
      case 'string':
      case 'uri':
      case 'binary':
        return typeof v === 'string';
      case 'date':
        return typeof v === 'string' && isDateForm(v);
      case 'time':
        return typeof v === 'string' && isTimeForm(v);
      case 'datetime':
        return typeof v === 'string' && isDateTimeForm(v);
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
        return false;
    }
  };

  const collections = Array.isArray(contract.collections) ? contract.collections : [];
  const entities = Array.isArray(contract.entities) ? contract.entities : [];
  const artifacts = (contract.source && Array.isArray(contract.source.artifacts))
    ? contract.source.artifacts
    : [];

  collections.forEach((col, ci) => {
    const colPath = `/collections/${ci}`;
    const loc = col && col.locator;

    if (loc && typeof loc === 'object') {
      if (loc.confidence === 'placeholder') {
        emit('NSC-X01', `${colPath}/locator`, 'Collection locator has placeholder confidence.');
      }
      checkExpressionGrammar(loc.language, loc.expression, `${colPath}/locator/expression`);
    }

    const rc = col && col.recordClassification;
    if (rc && typeof rc === 'object') {
      const allowed = (loc && loc.language) ? allowedValueLangs(loc.language) : new Set();
      for (const [groupName, rules] of Object.entries(rc)) {
        if (!Array.isArray(rules)) continue;
        rules.forEach((rule, ri) => {
          if (!rule || typeof rule !== 'object') return;
          const rulePath = `${colPath}/recordClassification/${groupName}/${ri}`;
          if (typeof rule.pattern === 'string' && !compiles(rule.pattern)) {
            emit('NSC-R12', `${rulePath}/pattern`, 'pattern does not compile as RegExp with the u flag.');
          }
          if (Array.isArray(rule.locators)) {
            rule.locators.forEach((lloc, li) => {
              if (!lloc || typeof lloc !== 'object') return;
              const llocPath = `${rulePath}/locators/${li}`;
              if (lloc.confidence === 'placeholder') {
                emit('NSC-X01', llocPath, 'Predicate locator has placeholder confidence.');
              }
              if (lloc.language === 'sql-column') {
                emit('NSC-X03', `${llocPath}/language`, 'sql-column is not a supported locator language.');
              }
              if (allowed.size > 0 && !allowed.has(lloc.language)) {
                emit('NSC-R07', `${llocPath}/language`, 'predicate locator language is not allowed inside this collection.');
              }
              checkExpressionGrammar(lloc.language, lloc.expression, `${llocPath}/expression`);
            });
          }
        });
      }
    }
  });

  if (contract.normalization && typeof contract.normalization === 'object' && Array.isArray(contract.normalization.defaultStringOperations)) {
    contract.normalization.defaultStringOperations.forEach((op, oi) => {
      if (op && typeof op === 'object' && typeof op.pattern === 'string' && !compiles(op.pattern)) {
        emit('NSC-R12', `/normalization/defaultStringOperations/${oi}/pattern`, 'pattern does not compile as RegExp with the u flag.');
      }
    });
  }

  artifacts.forEach((art, ai) => {
    if (!art || typeof art !== 'object') return;
    const bindings = collections.filter((col) => index && typeof index.boundArtifact === 'function' && index.boundArtifact(col) === art);
    if (bindings.length === 0) return;
    const artPath = `/source/artifacts/${ai}`;

    const hasRows = bindings.some((col) => col && col.locator && col.locator.language === 'rows');
    if (hasRows && art.dialect && typeof art.dialect === 'object' && typeof art.dialect.headerRows === 'number' && art.dialect.headerRows !== 1) {
      emit('NSC-X05', `${artPath}/dialect/headerRows`, 'headerRows must be 1 for the nsc-exec/1 profile.');
    }

    if (typeof art.mediaType === 'string') {
      const mt = art.mediaType.toLowerCase();
      if (!isJsonMediaType(mt) && !isDelimMediaType(mt)) {
        emit('NSC-X07', `${artPath}/mediaType`, 'media type is neither JSON nor delimited text.');
      }
    }
  });

  entities.forEach((ent, ei) => {
    if (!ent || typeof ent !== 'object') return;
    const entPath = `/entities/${ei}`;
    const identity = (ent.identity && typeof ent.identity === 'object') ? ent.identity : {};
    const idComponents = new Set(Array.isArray(identity.components) ? identity.components : []);
    const isDirectOrComposite = identity.strategy === 'direct' || identity.strategy === 'composite';

    const bye = index && index.collectionsByEntity;
    const targeting = bye
      ? (typeof bye.get === 'function' ? (bye.get(ent.id) || []) : (bye[ent.id] || []))
      : [];
    let allowedLangs = null;
    for (const col of targeting) {
      if (!col || !col.locator || !col.locator.language) continue;
      const langs = allowedValueLangs(col.locator.language);
      allowedLangs = allowedLangs === null
        ? langs
        : new Set([...allowedLangs].filter((x) => langs.has(x)));
    }

    const attrs = Array.isArray(ent.attributes) ? ent.attributes : [];
    attrs.forEach((attr, aj) => {
      if (!attr || typeof attr !== 'object') return;
      const attrPath = `${entPath}/attributes/${aj}`;
      const loc = attr.source && attr.source.locator;

      if (loc && typeof loc === 'object') {
        if (loc.confidence === 'placeholder') {
          emit('NSC-X01', `${attrPath}/source/locator`, 'Attribute locator has placeholder confidence.');
        }
        if (loc.language === 'sql-column') {
          emit('NSC-X03', `${attrPath}/source/locator/language`, 'sql-column is not a supported locator language.');
        }
        if (allowedLangs !== null && !allowedLangs.has(loc.language)) {
          emit('NSC-R07', `${attrPath}/source/locator/language`, 'attribute locator language is not allowed inside every targeting collection.');
        }
        checkExpressionGrammar(loc.language, loc.expression, `${attrPath}/source/locator/expression`);
      }

      const value = (attr.value && typeof attr.value === 'object') ? attr.value : {};
      const kind = value.kind;
      const card = (value.cardinality && typeof value.cardinality === 'object') ? value.cardinality : {};
      const max = card.max;

      const normOps = Array.isArray(attr.normalization) ? attr.normalization : null;
      if (normOps) {
        normOps.forEach((op, ni) => {
          if (op && typeof op === 'object' && typeof op.pattern === 'string' && !compiles(op.pattern)) {
            emit('NSC-R12', `${attrPath}/normalization/${ni}/pattern`, 'pattern does not compile as RegExp with the u flag.');
          }
        });
        if (normOps.length > 0) {
          const start = (loc && loc.language === 'column')
            ? { type: 'string', min: 0, exact: true }
            : { type: null, min: 0, exact: false };
          let result = null;
          try { result = analyzeSequence(normOps, kind, max, start); } catch { result = null; }
          if (result && result.blocker && typeof result.blocker === 'object' && typeof result.blocker.index === 'number') {
            const reason = typeof result.blocker.reason === 'string' && result.blocker.reason.length > 0
              ? result.blocker.reason
              : 'normalization operation does not accept the current value shape.';
            emit('NSC-X06', `${attrPath}/normalization/${result.blocker.index}`, reason);
          } else if (result && typeof result.advisory === 'string' && result.advisory.length > 0) {
            emit('NSC-A04', `${attrPath}/normalization`, result.advisory);
          }
        }
      }

      const constraints = attr.constraints;
      if (constraints && typeof constraints === 'object' && !Array.isArray(constraints)) {
        const cpath = `${attrPath}/constraints`;
        const isNumericKind = kind === 'integer' || kind === 'decimal';
        const isStringKind = kind === 'string' || kind === 'uri';

        if (constraints.minimum !== undefined && !isNumericKind) {
          emit('NSC-R14', `${cpath}/minimum`, 'minimum applies only to kinds integer and decimal.');
        }
        if (constraints.maximum !== undefined && !isNumericKind) {
          emit('NSC-R14', `${cpath}/maximum`, 'maximum applies only to kinds integer and decimal.');
        }
        if (constraints.minLength !== undefined && !isStringKind) {
          emit('NSC-R14', `${cpath}/minLength`, 'minLength applies only to kinds string and uri.');
        }
        if (constraints.maxLength !== undefined && !isStringKind) {
          emit('NSC-R14', `${cpath}/maxLength`, 'maxLength applies only to kinds string and uri.');
        }
        if (constraints.pattern !== undefined) {
          if (!isStringKind) {
            emit('NSC-R14', `${cpath}/pattern`, 'pattern applies only to kinds string and uri.');
          } else if (typeof constraints.pattern !== 'string' || !compiles(constraints.pattern)) {
            emit('NSC-R14', `${cpath}/pattern`, 'pattern does not compile as RegExp with the u flag.');
          }
        }
        if (isNumericKind
            && typeof constraints.minimum === 'number' && typeof constraints.maximum === 'number'
            && constraints.minimum > constraints.maximum) {
          emit('NSC-R14', cpath, 'minimum must not exceed maximum.');
        }
        if (isStringKind
            && typeof constraints.minLength === 'number' && typeof constraints.maxLength === 'number'
            && constraints.minLength > constraints.maxLength) {
          emit('NSC-R14', cpath, 'minLength must not exceed maxLength.');
        }
        if (Array.isArray(constraints.enum)) {
          const allAdmissible = constraints.enum.every((v) => enumValueOk(v, kind));
          if (!allAdmissible) {
            emit('NSC-R14', `${cpath}/enum`, 'one or more enum values are not admissible for the declared kind.');
          }
        }
      }

      const evidence = attr.evidence;
      if (evidence && typeof evidence === 'object') {
        const epath = `${attrPath}/evidence`;
        if (typeof evidence.occurrences === 'number' && typeof evidence.sampleSize === 'number'
            && evidence.occurrences > evidence.sampleSize) {
          emit('NSC-R20', epath, 'occurrences must not exceed sampleSize.');
        }
        if (typeof evidence.observedValueCount === 'number'
            && evidence.typeDistribution && typeof evidence.typeDistribution === 'object'
            && !Array.isArray(evidence.typeDistribution)) {
          let sum = 0;
          let numericOnly = true;
          for (const v of Object.values(evidence.typeDistribution)) {
            if (typeof v !== 'number') { numericOnly = false; break; }
            sum += v;
          }
          if (numericOnly && sum !== evidence.observedValueCount) {
            emit('NSC-R20', `${epath}/typeDistribution`, 'typeDistribution values must sum to observedValueCount.');
          }
        }
      }

      const absence = attr.absence;
      if (absence && typeof absence === 'object') {
        const lenient = isLenient(absence.missing) || isLenient(absence.null)
          || isLenient(absence.emptyString) || isLenient(absence.emptyArray);
        if (lenient) {
          const isIdComp = isDirectOrComposite && idComponents.has(attr.id);
          if (isIdComp) {
            emit('NSC-A03', `${attrPath}/absence`, 'identity component under direct or composite identity has a lenient absence action.');
          } else {
            const minCard = card.min;
            if (typeof minCard === 'number' && minCard >= 1) {
              emit('NSC-A02', `${attrPath}/absence`, 'mandatory attribute has a lenient absence action.');
            }
          }
        }
      }
    });
  });

  return diags;
}

function isDateForm(s) {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s)) return false;
  const y = Number(s.slice(0, 4));
  const m = Number(s.slice(5, 7));
  const d = Number(s.slice(8, 10));
  if (y < 1 || y > 9999) return false;
  if (m < 1 || m > 12) return false;
  const last = lastDayOfMonth(y, m);
  if (d < 1 || d > last) return false;
  return true;
}

function isTimeForm(s) {
  const m = /^([0-9]{2}):([0-9]{2}):([0-9]{2})(?:\.([0-9]+))?(Z|[+-][0-9]{2}:[0-9]{2})$/.exec(s);
  if (!m) return false;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  const sec = Number(m[3]);
  if (h > 23 || mi > 59 || sec > 59) return false;
  const off = m[5];
  if (off !== 'Z') {
    const oh = Number(off.slice(1, 3));
    const om = Number(off.slice(4, 6));
    if (oh > 14) return false;
    if (om > 59) return false;
    if (oh === 14 && om !== 0) return false;
  }
  return true;
}

function isDateTimeForm(s) {
  const t = s.indexOf('T');
  if (t === -1) return false;
  return isDateForm(s.slice(0, t)) && isTimeForm(s.slice(t + 1));
}

function lastDayOfMonth(y, m) {
  if (m === 2) return isLeap(y) ? 29 : 28;
  if (m === 4 || m === 6 || m === 9 || m === 11) return 30;
  return 31;
}

function isLeap(y) {
  return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
}
