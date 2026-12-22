// Pinned test for module `contract-index` (src/contract-index.mjs).
// Covers: §8.1 the per-validation index: entities, artifacts, artifactById, collectionsByEntity, and the
// bound artifact of a collection; v0.4: collectionById, a collection's root, the effective locator (§13.2), the
// profile (§3.4) and the supplied targets. The maps may be Map objects or plain objects. Skips until the module exists.
import { assert } from './_assert.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/contract-index.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const { buildIndex } = await import(SRC.href);
  const fixture = (n) => JSON.parse(readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8'));
  const get = (m, k) => (m instanceof Map ? m.get(k) : (m && Object.prototype.hasOwnProperty.call(m, k) ? m[k] : undefined));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // jira.clean: two entities, two artifacts, two collections both naming art:issues
  const j = fixture('jira.clean.json');
  const before = JSON.stringify(j);
  const ix = buildIndex(j);
  assert(same(get(ix.entities, 'ent:issue'), j.entities[0]) && same(get(ix.entities, 'ent:user'), j.entities[1]),
    '§8.1: entities maps each entity id to its entity');
  assert(get(ix.entities, 'ent:none') === undefined, '§8.1: an undefined entity id maps to nothing');
  assert(Array.isArray(ix.artifacts) && same(ix.artifacts, j.source.artifacts), '§8.1: artifacts is the source.artifacts array');
  assert(same(get(ix.artifactById, 'art:issues'), j.source.artifacts[1]) && same(get(ix.artifactById, 'art:fields'), j.source.artifacts[0]),
    '§8.1: artifactById maps artifact id to artifact');
  const ci = Array.from(get(ix.collectionsByEntity, 'ent:issue') || []);
  const cu = Array.from(get(ix.collectionsByEntity, 'ent:user') || []);
  assert(ci.length === 1 && ci[0].id === 'col:issues', '§8.1: collectionsByEntity lists the collections targeting ent:issue');
  assert(cu.length === 1 && cu[0].id === 'col:assignees', '§8.1: collectionsByEntity lists the collections targeting ent:user');
  assert(typeof ix.boundArtifact === 'function', '§8.1: boundArtifact is a function of a collection');
  assert(ix.boundArtifact(j.collections[0])?.id === 'art:issues', '§8.1: a named artifact is the bound artifact');
  assert(JSON.stringify(j) === before, '§2 P4: buildIndex does not modify the contract');

  // a collection that names no artifact while the source lists two has no bound artifact
  const j2 = fixture('jira.clean.json');
  delete j2.collections[0].artifact;
  assert(buildIndex(j2).boundArtifact(j2.collections[0]) === undefined, '§8.1: no name and two artifacts: undefined');

  // a collection naming an artifact that is not defined has no bound artifact
  const j3 = fixture('jira.clean.json');
  j3.collections[0].artifact = 'art:ghost';
  assert(buildIndex(j3).boundArtifact(j3.collections[0]) === undefined, '§8.1: a named but undefined artifact: undefined');

  // implicit binding: no name and exactly one artifact
  const t = fixture('tabular.clean.json');
  delete t.collections[0].artifact;
  assert(buildIndex(t).boundArtifact(t.collections[0])?.id === 'art:sheet1', '§8.1: no name and exactly one artifact: that artifact');

  // no artifacts at all
  const t2 = fixture('tabular.clean.json');
  delete t2.source.artifacts;
  delete t2.collections[0].artifact;
  const ix2 = buildIndex(t2);
  assert(Array.isArray(ix2.artifacts) && ix2.artifacts.length === 0, '§8.1: absent source.artifacts gives an empty array');
  assert(ix2.boundArtifact(t2.collections[0]) === undefined, '§8.1: no artifacts: undefined');

  // duplicate entity ids: the first entity wins; collections of the duplicated id are still listed
  const j4 = fixture('jira.clean.json');
  j4.entities[1].id = 'ent:issue';
  j4.collections[1].entity = 'ent:issue';
  const ix4 = buildIndex(j4);
  assert(get(ix4.entities, 'ent:issue')?.name === 'Issue', '§8.1: entities maps an id to the FIRST entity with that id');
  assert(Array.from(get(ix4.collectionsByEntity, 'ent:issue') || []).length === 2, '§8.1: both collections target ent:issue');

  // ---- v0.4 §8.1: parts collections, contributions, profile and targets (version 1.1 fixtures) ----------
  // a method that is missing or throws gives THREW, which fails every assertion below (a test never throws)
  const THREW = Object.freeze({ threw: true });
  const call = (o, k, ...a) => { try { return o[k](...a); } catch { return THREW; } };
  const L = fixture('eg.library.json'), Rr = fixture('eg.roster.json');
  const il = buildIndex(L);
  assert(get(il.collectionById, 'col:author-credits')?.id === 'col:author-credits', '§8.1 v0.4: collectionById maps a collection id to its collection');
  assert(call(il, 'rootOf', L.collections[0])?.id === 'col:books', '§8.1 v0.4: rootOf a collection without parent is itself');
  assert(call(il, 'rootOf', L.collections[2])?.id === 'col:books', '§8.1 v0.4: rootOf follows parent to the collection without parent');
  assert(call(il, 'boundArtifact', L.collections[2])?.id === 'art:catalogue', "§8.1 v0.4: a collection with parent has its root's bound artifact");
  assert(il.profile === 'nsc-exec/2', "§8.1 v0.4: profile is the 1.1 contract's nsc-exec/2");
  assert(buildIndex(fixture('jira.clean.json')).profile === 'nsc-exec/1', '§8.1 v0.4: profile defaults to nsc-exec/1');
  const v10 = fixture('eg.library.json'); v10.contractVersion = '1.0';
  assert(buildIndex(v10).profile === 'nsc-exec/1', '§8.1 v0.4: a 1.0 contract is nsc-exec/1 even when it states a profile');
  const selfCycle = fixture('eg.library.json'); selfCycle.collections[2].parent = 'col:author-credits';
  const isc = buildIndex(selfCycle);
  assert(call(isc, 'rootOf', selfCycle.collections[2]) === undefined && call(isc, 'boundArtifact', selfCycle.collections[2]) === undefined,
    '§8.1 v0.4: a collection on a parent cycle has no root and no bound artifact');
  const ghost = fixture('eg.library.json'); ghost.collections[2].parent = 'col:ghost';
  const ig = buildIndex(ghost);
  assert(call(ig, 'rootOf', ghost.collections[2]) === undefined, '§8.1 v0.4: a parent naming no collection gives no root');
  // effectiveLocator: per-collection locator, own locator, not contributed, no source
  const ir = buildIndex(Rr);
  const [members, stewards, itemLines] = [Rr.collections[2], Rr.collections[3], Rr.collections[1]];
  const [name, note] = Rr.entities[2].attributes, itemDuty = Rr.entities[1].attributes[1];
  assert(same(call(ir, 'effectiveLocator', members, name), Rr.collections[2].locators['att:agent/name']), '§8.1 v0.4: a per-collection locator replaces the attribute\'s own');
  assert(same(call(ir, 'effectiveLocator', members, note), note.source.locator), '§8.1 v0.4: otherwise the attribute\'s own locator');
  assert(same(call(ir, 'effectiveLocator', stewards, name), name.source.locator), '§8.1 v0.4: a contributed attribute without a per-collection locator uses its own');
  assert(call(ir, 'effectiveLocator', stewards, note) === undefined, '§8.1 v0.4: an attribute the collection does not contribute: undefined');
  assert(call(ir, 'effectiveLocator', itemLines, itemDuty) === undefined, '§8.1 v0.4: an attribute without source: undefined');
  assert(call(ir, 'boundArtifact', stewards)?.id === 'art:roster' && call(ir, 'rootOf', stewards)?.id === 'col:groups', '§8.1 v0.4: roster parts bind through col:groups');
  // targets
  const it = buildIndex(L, [{ contractId: 'nsc:eg:roster', sha256: 'c327ffd4', contract: Rr }]);
  const tl = get(it.targets, 'nsc:eg:roster');
  assert(Array.isArray(tl) && tl.length === 1 && tl[0].contract === Rr, '§8.1 v0.4: targets maps a contractId to the supplied contracts');
  assert(get(il.targets, 'nsc:eg:roster') === undefined, '§8.1 v0.4: with no targets supplied, targets maps nothing');
  assert(JSON.stringify(L) === JSON.stringify(fixture('eg.library.json')), '§2 P4: buildIndex does not modify a 1.1 contract');
}
