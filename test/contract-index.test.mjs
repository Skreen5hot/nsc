// Pinned test for module `contract-index` (src/contract-index.mjs).
// Covers: §8.1 the per-validation index: entities, artifacts, artifactById, collectionsByEntity, and the
// bound artifact of a collection. The maps may be Map objects or plain objects. Skips until the module exists.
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
}
