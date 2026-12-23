import { CLASS_OF } from './types.mjs';

const diag = (code, path, message) => ({ code, class: CLASS_OF(code), level: 2, path, message });
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const esc = (s) => String(s).replace(/~/g, '~0').replace(/\//g, '~1');
const jsonMedia = (m) => typeof m === 'string' && /^application\/(?:[^;]*\+)?json$/i.test(m);
const delimMedia = (m) => typeof m === 'string' && /^text\/(csv|tab-separated-values)$/i.test(m);

export function checkReference(contract, index) {
  const out = [];
  if (!isObj(contract)) return out;
  const entities = Array.isArray(contract.entities) ? contract.entities : [];
  const collections = Array.isArray(contract.collections) ? contract.collections : [];
  const artifacts = isObj(contract.source) && Array.isArray(contract.source.artifacts) ? contract.source.artifacts : [];
  const version = contract.contractVersion;
  const is11 = version === '1.1';
  const profile = index.profile;

  // FR-101: one namespace across artifacts, collections, entities, attributes.
  const idSeen = new Set();
  const addId = (id, path) => {
    if (typeof id !== 'string') return;
    if (idSeen.has(id)) out.push(diag('NSC-R01', path, `Identifier "${id}" repeats.`));
    else idSeen.add(id);
  };
  for (let i = 0; i < artifacts.length; i++) if (isObj(artifacts[i])) addId(artifacts[i].id, `/source/artifacts/${i}/id`);
  for (let i = 0; i < collections.length; i++) if (isObj(collections[i])) addId(collections[i].id, `/collections/${i}/id`);
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!isObj(e)) continue;
    addId(e.id, `/entities/${i}/id`);
    const atts = Array.isArray(e.attributes) ? e.attributes : [];
    for (let j = 0; j < atts.length; j++) if (isObj(atts[j])) addId(atts[j].id, `/entities/${i}/attributes/${j}/id`);
  }

  const entityExists = (id) => typeof id === 'string' && index.entities && index.entities.has(id);
  const lastAttrInEntity = (e, id) => {
    const atts = Array.isArray(e.attributes) ? e.attributes : [];
    let found = null;
    for (const a of atts) if (isObj(a) && a.id === id) found = a;
    return found;
  };

  // FR-102
  for (let i = 0; i < collections.length; i++) {
    const c = collections[i];
    if (!isObj(c)) continue;
    if (typeof c.entity === 'string' && !entityExists(c.entity))
      out.push(diag('NSC-R02', `/collections/${i}/entity`, `Collection targets undefined entity "${c.entity}".`));
  }
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!isObj(e)) continue;
    const atts = Array.isArray(e.attributes) ? e.attributes : [];
    for (let j = 0; j < atts.length; j++) {
      const a = atts[j];
      if (!isObj(a) || !isObj(a.value)) continue;
      const t = a.value.targetEntity;
      if (typeof t === 'string' && !entityExists(t))
        out.push(diag('NSC-R02', `/entities/${i}/attributes/${j}/value/targetEntity`, `Attribute targets undefined entity "${t}".`));
    }
    const cons = Array.isArray(e.constraints) ? e.constraints : [];
    for (let k = 0; k < cons.length; k++) {
      const c = cons[k];
      if (!isObj(c)) continue;
      if (typeof c.targetEntity === 'string' && !entityExists(c.targetEntity))
        out.push(diag('NSC-R02', `/entities/${i}/constraints/${k}/targetEntity`, `Constraint targets undefined entity "${c.targetEntity}".`));
    }
  }

  // FR-103: display, identity components, constraint attributes name attributes of the same entity.
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!isObj(e)) continue;
    const atts = Array.isArray(e.attributes) ? e.attributes : [];
    const ownIds = new Set();
    for (const a of atts) if (isObj(a) && typeof a.id === 'string') ownIds.add(a.id);

    if (isObj(e.display) && typeof e.display.attribute === 'string' && !ownIds.has(e.display.attribute))
      out.push(diag('NSC-R03', `/entities/${i}/display/attribute`, `display.attribute is not an attribute of this entity.`));
    if (isObj(e.identity) && Array.isArray(e.identity.components)) {
      for (let k = 0; k < e.identity.components.length; k++) {
        const cmp = e.identity.components[k];
        if (typeof cmp === 'string' && !ownIds.has(cmp))
          out.push(diag('NSC-R03', `/entities/${i}/identity/components/${k}`, `Identity component is not an attribute of this entity.`));
      }
    }
    const cons = Array.isArray(e.constraints) ? e.constraints : [];
    for (let k = 0; k < cons.length; k++) {
      const c = cons[k];
      if (!isObj(c) || !Array.isArray(c.attributes)) continue;
      for (let m = 0; m < c.attributes.length; m++) {
        const aid = c.attributes[m];
        if (typeof aid === 'string' && !ownIds.has(aid))
          out.push(diag('NSC-R03', `/entities/${i}/constraints/${k}/attributes/${m}`, `Constraint attribute is not an attribute of this entity.`));
      }
    }
  }

  // FR-104: artifact binding and locator/media compatibility (collections without parent).
  for (let i = 0; i < collections.length; i++) {
    const c = collections[i];
    if (!isObj(c)) continue;
    if (typeof c.parent === 'string') continue;
    const named = typeof c.artifact === 'string';
    if (named && !index.artifactById.has(c.artifact)) {
      out.push(diag('NSC-R04', `/collections/${i}/artifact`, `Collection names undefined artifact "${c.artifact}".`));
      continue;
    }
    if (!named && artifacts.length > 1) {
      out.push(diag('NSC-R04', `/collections/${i}`, `Collection must name its artifact when the source lists more than one.`));
      continue;
    }
    const bound = index.boundArtifact(c);
    if (isObj(bound) && isObj(c.locator)) {
      const mt = bound.mediaType;
      const lang = c.locator.language;
      const path = named ? `/collections/${i}/artifact` : `/collections/${i}`;
      if (lang === 'rows' && jsonMedia(mt))
        out.push(diag('NSC-R04', path, `rows locator cannot bind to a JSON artifact.`));
      else if ((lang === 'jsonpath' || lang === 'json-pointer') && delimMedia(mt))
        out.push(diag('NSC-R04', path, `${lang} locator cannot bind to a delimited-text artifact.`));
    }
  }

  // FR-105
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!isObj(e)) continue;
    const atts = Array.isArray(e.attributes) ? e.attributes : [];
    for (let j = 0; j < atts.length; j++) {
      const a = atts[j];
      if (!isObj(a) || !isObj(a.value) || !isObj(a.value.cardinality)) continue;
      const card = a.value.cardinality;
      if (typeof card.min === 'number' && typeof card.max === 'number' && card.min > card.max)
        out.push(diag('NSC-R05', `/entities/${i}/attributes/${j}/value/cardinality`, `cardinality.min exceeds cardinality.max.`));
    }
  }

  // FR-106
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!isObj(e) || typeof e.id !== 'string') continue;
    const cols = index.collectionsByEntity.get(e.id);
    if (!cols || cols.length === 0)
      out.push(diag('NSC-R06', `/entities/${i}`, `Entity is targeted by no collection.`));
  }

  // FR-109
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!isObj(e) || !isObj(e.identity) || !Array.isArray(e.identity.components)) continue;
    const strat = e.identity.strategy;
    for (let k = 0; k < e.identity.components.length; k++) {
      const cmp = e.identity.components[k];
      if (typeof cmp !== 'string') continue;
      const att = lastAttrInEntity(e, cmp);
      if (!att || !isObj(att.value)) continue;
      if (att.value.kind === 'object') {
        out.push(diag('NSC-R09', `/entities/${i}/identity/components/${k}`, `Identity component is of kind object.`));
        continue;
      }
      if (strat === 'direct' || strat === 'composite') {
        const card = att.value.cardinality;
        if (!isObj(card) || card.min !== 1 || card.max !== 1)
          out.push(diag('NSC-R09', `/entities/${i}/identity/components/${k}`, `Identity component must have cardinality 1..1.`));
      }
    }
  }

  // FR-111
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!isObj(e) || !Array.isArray(e.constraints)) continue;
    for (let k = 0; k < e.constraints.length; k++) {
      const c = e.constraints[k];
      if (!isObj(c)) continue;
      const base = `/entities/${i}/constraints/${k}`;
      if (!Array.isArray(c.attributes) || (c.type === 'reference-integrity' && typeof c.targetEntity !== 'string')) {
        out.push(diag('NSC-R11', base, `Constraint is incomplete.`));
        continue;
      }
      const seenA = new Set();
      let hasRepeat = false;
      for (const aid of c.attributes) {
        if (typeof aid !== 'string') continue;
        if (seenA.has(aid)) { hasRepeat = true; break; }
        seenA.add(aid);
      }
      if (hasRepeat) out.push(diag('NSC-R11', `${base}/attributes`, `Constraint repeats an attribute.`));
      if (c.type === 'reference-integrity') {
        for (let m = 0; m < c.attributes.length; m++) {
          const aid = c.attributes[m];
          if (typeof aid !== 'string') continue;
          const att = lastAttrInEntity(e, aid);
          if (!att || !isObj(att.value)) continue;
          const isRef = att.value.kind === 'reference';
          const tgt = att.value.targetEntity;
          if (!isRef || typeof tgt !== 'string' || tgt !== c.targetEntity)
            out.push(diag('NSC-R11', `${base}/attributes/${m}`, `Attribute is not a reference to the constraint's target.`));
        }
      }
      if (c.type === 'unique-tuple' && typeof c.targetEntity === 'string')
        out.push(diag('NSC-R11', `${base}/targetEntity`, `unique-tuple must not name targetEntity.`));
    }
  }

  // FR-121
  let hasTransportRule = false;
  for (const c of collections) {
    if (!isObj(c)) continue;
    const rc = c.recordClassification;
    if (isObj(rc) && Array.isArray(rc.transportArtifactRules) && rc.transportArtifactRules.length > 0) { hasTransportRule = true; break; }
  }
  if (hasTransportRule) {
    const cls = isObj(contract.validation) && isObj(contract.validation.accounting) ? contract.validation.accounting.classifications : null;
    if (!Array.isArray(cls) || !cls.includes('transport-artifact'))
      out.push(diag('NSC-R21', `/validation/accounting/classifications`, `Accounting classifications must include transport-artifact.`));
  }

  // FR-122
  if (version === '1.0') {
    const r22 = (path, msg) => out.push(diag('NSC-R22', path, msg));
    const stepIdVersion = (ops, basePath) => {
      if (!Array.isArray(ops)) return;
      for (let n = 0; n < ops.length; n++) {
        const op = ops[n];
        if (!isObj(op)) continue;
        if (op.id !== undefined) r22(`${basePath}/${n}/id`, `normalization step id is a version 1.1 member.`);
        if (op.version !== undefined) r22(`${basePath}/${n}/version`, `normalization step version is a version 1.1 member.`);
      }
    };
    if (contract.profile !== undefined) r22(`/profile`, `profile is a version 1.1 member.`);
    for (let i = 0; i < collections.length; i++) {
      const c = collections[i];
      if (!isObj(c)) continue;
      if (c.parent !== undefined) r22(`/collections/${i}/parent`, `parent is a version 1.1 member.`);
      if (c.normalization !== undefined) r22(`/collections/${i}/normalization`, `collection normalization is a version 1.1 member.`);
      if (c.contributes !== undefined) r22(`/collections/${i}/contributes`, `contributes is a version 1.1 member.`);
      if (c.locators !== undefined) r22(`/collections/${i}/locators`, `locators is a version 1.1 member.`);
      stepIdVersion(c.normalization, `/collections/${i}/normalization`);
    }
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (!isObj(e)) continue;
      if (e.source !== undefined) r22(`/entities/${i}/source`, `entity.source is a version 1.1 member.`);
      if (e.supertypes !== undefined) r22(`/entities/${i}/supertypes`, `supertypes is a version 1.1 member.`);
      if (isObj(e.identity) && e.identity.assurance !== undefined)
        r22(`/entities/${i}/identity/assurance`, `identity.assurance is a version 1.1 member.`);
      const atts = Array.isArray(e.attributes) ? e.attributes : [];
      for (let j = 0; j < atts.length; j++) {
        const a = atts[j];
        if (!isObj(a)) continue;
        if (isObj(a.value)) {
          if (a.value.resolution !== undefined) r22(`/entities/${i}/attributes/${j}/value/resolution`, `value.resolution is a version 1.1 member.`);
          if (a.value.match !== undefined) r22(`/entities/${i}/attributes/${j}/value/match`, `value.match is a version 1.1 member.`);
          if (isObj(a.value.targetEntity)) r22(`/entities/${i}/attributes/${j}/value/targetEntity`, `object targetEntity is a version 1.1 member.`);
        }
        stepIdVersion(a.normalization, `/entities/${i}/attributes/${j}/normalization`);
      }
    }
    if (isObj(contract.normalization))
      stepIdVersion(contract.normalization.defaultStringOperations, `/normalization/defaultStringOperations`);
  }

  // FR-123
  if (is11) {
    for (let i = 0; i < collections.length; i++) {
      const c = collections[i];
      if (!isObj(c) || typeof c.parent !== 'string') continue;
      const seen = new Set();
      if (typeof c.id === 'string') seen.add(c.id);
      let cur = c;
      let bad = false;
      while (typeof cur.parent === 'string') {
        const next = index.collectionById.get(cur.parent);
        if (!next) { bad = true; break; }
        if (typeof next.id === 'string' && seen.has(next.id)) { bad = true; break; }
        if (typeof next.id === 'string') seen.add(next.id);
        cur = next;
      }
      if (bad) out.push(diag('NSC-R23', `/collections/${i}/parent`, `Collection parent is invalid.`));
    }
  }

  // FR-124
  if (is11) {
    for (let i = 0; i < collections.length; i++) {
      const c = collections[i];
      if (!isObj(c)) continue;
      const entity = index.entities.get(c.entity);
      if (!isObj(entity)) continue;
      const atts = Array.isArray(entity.attributes) ? entity.attributes : [];
      const ownIds = new Set();
      for (const a of atts) if (isObj(a) && typeof a.id === 'string') ownIds.add(a.id);

      const hasContrib = Array.isArray(c.contributes);
      let contribsSet = null;
      if (hasContrib) {
        contribsSet = new Set();
        for (let k = 0; k < c.contributes.length; k++) {
          const aid = c.contributes[k];
          if (typeof aid === 'string' && !ownIds.has(aid))
            out.push(diag('NSC-R24', `/collections/${i}/contributes/${k}`, `contributes entry is not an attribute of the entity.`));
          if (typeof aid === 'string') contribsSet.add(aid);
        }
        if (isObj(entity.identity) && Array.isArray(entity.identity.components)) {
          let missing = false;
          for (const cmp of entity.identity.components) {
            if (typeof cmp === 'string' && !contribsSet.has(cmp)) { missing = true; break; }
          }
          if (missing) out.push(diag('NSC-R24', `/collections/${i}/contributes`, `contributes must list every identity component.`));
        }
      }
      if (isObj(c.locators)) {
        for (const name of Object.keys(c.locators)) {
          const okEntity = ownIds.has(name);
          const okContrib = !contribsSet || contribsSet.has(name);
          if (!okEntity || !okContrib)
            out.push(diag('NSC-R24', `/collections/${i}/locators/${esc(name)}`, `locators member does not name a contributed attribute.`));
        }
      }
    }
  }

  // FR-125
  if (is11) {
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (!isObj(e) || !isObj(e.identity)) continue;
      const strat = e.identity.strategy;
      const assurance = e.identity.assurance;
      if (assurance === 'designation' && (strat === 'direct' || strat === 'composite'))
        out.push(diag('NSC-R25', `/entities/${i}/identity/assurance`, `assurance designation is not allowed under direct or composite identity.`));
      else if (strat === 'provisional' && assurance !== undefined)
        out.push(diag('NSC-R25', `/entities/${i}/identity/assurance`, `assurance must not be stated under provisional identity.`));
    }
  }

  // FR-126
  if (is11) {
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (!isObj(e)) continue;
      const atts = Array.isArray(e.attributes) ? e.attributes : [];
      for (let j = 0; j < atts.length; j++) {
        const a = atts[j];
        if (!isObj(a) || !isObj(a.value) || a.value.resolution !== 'same-location') continue;
        const tgt = a.value.targetEntity;
        if (typeof tgt !== 'string') continue;
        const tEnt = index.entities.get(tgt);
        if (!isObj(tEnt)) continue;
        const path = `/entities/${i}/attributes/${j}/value/resolution`;
        if (!isObj(tEnt.identity) || tEnt.identity.strategy !== 'provisional') {
          out.push(diag('NSC-R26', path, `same-location target must have provisional identity.`));
          continue;
        }
        const ownerCols = index.collectionsByEntity.get(e.id) || [];
        const tgtCols = index.collectionsByEntity.get(tgt) || [];
        let bad = false;
        for (const ownCol of ownerCols) {
          const root = index.rootOf(ownCol);
          if (!root) continue;
          const rootArt = index.boundArtifact(root);
          const rootLoc = isObj(root.locator) ? root.locator : {};
          let matches = 0;
          for (const tc of tgtCols) {
            if (!isObj(tc) || typeof tc.parent === 'string') continue;
            const tcArt = index.boundArtifact(tc);
            const tcLoc = isObj(tc.locator) ? tc.locator : {};
            if (tcArt === rootArt && tcLoc.language === rootLoc.language && tcLoc.expression === rootLoc.expression) matches++;
          }
          if (matches !== 1) { bad = true; break; }
        }
        if (bad) out.push(diag('NSC-R26', path, `same-location reference is not aligned to exactly one target collection.`));
      }
    }
  }

  const resolveTargetEntity = (tgt) => {
    if (typeof tgt === 'string') return index.entities.get(tgt) || null;
    if (isObj(tgt) && isObj(tgt.contract) && typeof tgt.entity === 'string') {
      const supplied = index.targets.get(tgt.contract.contractId) || [];
      for (const s of supplied) {
        if (typeof s.sha256 === 'string' && typeof tgt.contract.sha256 === 'string' &&
            s.sha256.toLowerCase() === tgt.contract.sha256.toLowerCase()) {
          if (isObj(s.contract) && Array.isArray(s.contract.entities)) {
            for (const te of s.contract.entities) {
              if (isObj(te) && te.id === tgt.entity) return te;
            }
          }
          return null;
        }
      }
    }
    return null;
  };

  // FR-127
  if (is11) {
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (!isObj(e)) continue;
      const atts = Array.isArray(e.attributes) ? e.attributes : [];
      const idMap = new Map();
      for (const a of atts) if (isObj(a) && typeof a.id === 'string') idMap.set(a.id, a);
      for (let j = 0; j < atts.length; j++) {
        const a = atts[j];
        if (!isObj(a) || !isObj(a.value) || !Array.isArray(a.value.match)) continue;
        const basePath = `/entities/${i}/attributes/${j}/value/match`;
        const seen = new Set();
        for (let k = 0; k < a.value.match.length; k++) {
          const entry = a.value.match[k];
          if (!isObj(entry) || typeof entry.attribute !== 'string') continue;
          const attRef = entry.attribute;
          const mAtt = idMap.get(attRef);
          const ok = !!mAtt && isObj(mAtt.value) && mAtt.value.kind !== 'reference' && isObj(mAtt.source) &&
                     isObj(mAtt.value.cardinality) && mAtt.value.cardinality.max === 1;
          if (!ok || seen.has(attRef))
            out.push(diag('NSC-R27', `${basePath}/${k}/attribute`, `match attribute is not eligible or is repeated.`));
          seen.add(attRef);
        }
        if (isObj(a.value.cardinality) && a.value.cardinality.max !== 1)
          out.push(diag('NSC-R27', `/entities/${i}/attributes/${j}/value/cardinality`, `Attribute with match must have cardinality.max 1.`));
        const tEnt = resolveTargetEntity(a.value.targetEntity);
        if (isObj(tEnt) && isObj(tEnt.identity) && Array.isArray(tEnt.identity.components)) {
          const tComps = tEnt.identity.components;
          const mComps = a.value.match.filter(isObj).map((x) => x.targetComponent);
          let same = tComps.length === mComps.length;
          if (same) for (let k = 0; k < tComps.length; k++) if (tComps[k] !== mComps[k]) { same = false; break; }
          if (!same) out.push(diag('NSC-R27', basePath, `match components differ from the target identity components.`));
        }
      }
    }
  }

  // FR-128
  if (is11) {
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (!isObj(e)) continue;
      const atts = Array.isArray(e.attributes) ? e.attributes : [];
      for (let j = 0; j < atts.length; j++) {
        const a = atts[j];
        if (!isObj(a) || !isObj(a.value)) continue;
        const tgt = a.value.targetEntity;
        if (!isObj(tgt)) continue;
        const basePath = `/entities/${i}/attributes/${j}/value`;
        if (a.value.containment !== 'referenced')
          out.push(diag('NSC-R28', `${basePath}/containment`, `Cross-contract reference must have containment referenced.`));
        if (!isObj(tgt.contract)) continue;
        const cid = tgt.contract.contractId;
        const sha = tgt.contract.sha256;
        const entId = tgt.entity;
        const supplied = index.targets.get(cid) || [];
        if (supplied.length === 0) continue;
        let shaOk = false;
        let matchContract = null;
        if (typeof sha === 'string') {
          for (const s of supplied) {
            if (typeof s.sha256 === 'string' && s.sha256.toLowerCase() === sha.toLowerCase()) {
              shaOk = true;
              matchContract = s.contract;
              break;
            }
          }
        }
        if (!shaOk) {
          out.push(diag('NSC-R28', `${basePath}/targetEntity/contract/sha256`, `No supplied target contract has the pinned sha256.`));
        } else if (isObj(matchContract) && Array.isArray(matchContract.entities)) {
          let found = false;
          for (const te of matchContract.entities) {
            if (isObj(te) && te.id === entId) { found = true; break; }
          }
          if (!found) out.push(diag('NSC-R28', `${basePath}/targetEntity/entity`, `Pinned target contract does not define the entity.`));
        }
      }
    }
  }

  // FR-130
  if (is11) {
    const entById = new Map();
    for (const e of entities) if (isObj(e) && typeof e.id === 'string') entById.set(e.id, e);
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (!isObj(e) || !Array.isArray(e.supertypes)) continue;
      const selfId = e.id;
      for (let k = 0; k < e.supertypes.length; k++) {
        const sid = e.supertypes[k];
        if (typeof sid !== 'string' || !entById.has(sid) || sid === selfId)
          out.push(diag('NSC-R30', `/entities/${i}/supertypes/${k}`, `Supertype must name a defined entity other than itself.`));
      }
      const visited = new Set([selfId]);
      const stack = [];
      for (const s of e.supertypes) if (typeof s === 'string' && s !== selfId && entById.has(s)) stack.push(s);
      let cycle = false;
      while (stack.length > 0 && !cycle) {
        const cur = stack.pop();
        if (cur === selfId) { cycle = true; break; }
        if (visited.has(cur)) continue;
        visited.add(cur);
        const curE = entById.get(cur);
        if (!isObj(curE) || !Array.isArray(curE.supertypes)) continue;
        for (const s of curE.supertypes) {
          if (typeof s !== 'string') continue;
          if (s === selfId) { cycle = true; break; }
          if (entById.has(s) && !visited.has(s)) stack.push(s);
        }
      }
      if (cycle) out.push(diag('NSC-R30', `/entities/${i}/supertypes`, `Entity lies on a supertype cycle.`));
    }
  }

  // FR-202
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!isObj(e)) continue;
    const atts = Array.isArray(e.attributes) ? e.attributes : [];
    for (let j = 0; j < atts.length; j++) {
      const a = atts[j];
      if (!isObj(a) || !isObj(a.value) || a.value.kind !== 'reference') continue;
      if (a.value.resolution === 'same-location') continue;
      const tgt = a.value.targetEntity;
      const path = `/entities/${i}/attributes/${j}/value/targetEntity`;
      const tEnt = resolveTargetEntity(tgt);
      if (!isObj(tEnt) || !isObj(tEnt.identity)) continue;
      const tStrat = tEnt.identity.strategy;
      const hasMatch = Array.isArray(a.value.match);
      if (profile === 'nsc-exec/1') {
        if (typeof tgt === 'string' && !hasMatch && tStrat !== 'direct')
          out.push(diag('NSC-X02', path, `Target entity identity is not direct.`));
      } else {
        if (tStrat === 'provisional')
          out.push(diag('NSC-X02', path, `Reference by value to provisional target.`));
        else if (!hasMatch) {
          if (tStrat === 'composite')
            out.push(diag('NSC-X02', path, `Reference without match to composite target.`));
          else if (tStrat === 'observation' && Array.isArray(tEnt.identity.components) && tEnt.identity.components.length > 1)
            out.push(diag('NSC-X02', path, `Reference without match to multi-component observation target.`));
        }
      }
    }
  }

  // FR-204
  for (let i = 0; i < collections.length; i++) {
    const c = collections[i];
    if (!isObj(c)) continue;
    if (typeof c.parent === 'string') continue;
    if (typeof c.artifact === 'string') continue;
    if (artifacts.length === 0)
      out.push(diag('NSC-X04', `/collections/${i}`, `Collection has no bound artifact.`));
  }

  // FR-208
  if (is11 && profile === 'nsc-exec/2') {
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (!isObj(e)) continue;
      const atts = Array.isArray(e.attributes) ? e.attributes : [];
      for (let j = 0; j < atts.length; j++) {
        const a = atts[j];
        if (!isObj(a) || !isObj(a.value)) continue;
        const tgt = a.value.targetEntity;
        if (!isObj(tgt) || !isObj(tgt.contract)) continue;
        const cid = tgt.contract.contractId;
        const supplied = index.targets.get(cid) || [];
        if (supplied.length === 0)
          out.push(diag('NSC-X08', `/entities/${i}/attributes/${j}/value/targetEntity`, `No supplied target contract has the pinned contractId.`));
      }
    }
  }

  // FR-209
  if (is11 && profile === 'nsc-exec/1') {
    for (let i = 0; i < collections.length; i++) {
      const c = collections[i];
      if (!isObj(c)) continue;
      if (typeof c.parent === 'string') out.push(diag('NSC-X09', `/collections/${i}/parent`, `parent requires nsc-exec/2.`));
      if (Array.isArray(c.contributes)) out.push(diag('NSC-X09', `/collections/${i}/contributes`, `contributes requires nsc-exec/2.`));
      if (isObj(c.locators)) out.push(diag('NSC-X09', `/collections/${i}/locators`, `locators requires nsc-exec/2.`));
    }
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (!isObj(e)) continue;
      const atts = Array.isArray(e.attributes) ? e.attributes : [];
      for (let j = 0; j < atts.length; j++) {
        const a = atts[j];
        if (!isObj(a) || !isObj(a.value)) continue;
        if (a.value.resolution === 'same-location')
          out.push(diag('NSC-X09', `/entities/${i}/attributes/${j}/value/resolution`, `same-location requires nsc-exec/2.`));
        if (Array.isArray(a.value.match))
          out.push(diag('NSC-X09', `/entities/${i}/attributes/${j}/value/match`, `match requires nsc-exec/2.`));
        if (isObj(a.value.targetEntity))
          out.push(diag('NSC-X09', `/entities/${i}/attributes/${j}/value/targetEntity`, `object targetEntity requires nsc-exec/2.`));
      }
    }
  }

  // FR-305
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!isObj(e) || !isObj(e.identity)) continue;
    if (e.identity.strategy === 'provisional')
      out.push(diag('NSC-A05', `/entities/${i}/identity`, `Entity has provisional identity.`));
  }

  // FR-307
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!isObj(e) || !isObj(e.identity)) continue;
    if (e.identity.strategy === 'observation' && e.identity.collisionPolicy === undefined)
      out.push(diag('NSC-A07', `/entities/${i}/identity`, `observation identity has no collisionPolicy.`));
  }

  return out;
}
