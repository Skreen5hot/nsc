// Writes test/fixtures/eg.library.json and eg.roster.json: Evidence Graph scenarios A and B as complete
// version-1.1 contracts for profile nsc-exec/2 (NSC-VAL v0.4, decisions D24 to D35). The source data are the
// supplied scenarios, unchanged, from review/eg-step1/scenarios. Usage: node review/draft4/make-eg-fixtures.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { NSCValidator } from '../../src/nsc-validator.mjs';

const root = (f) => new URL(`../../${f}`, import.meta.url);
const sha = (f) => createHash('sha256').update(readFileSync(root(f))).digest('hex');
const AT = '2026-12-22T00:00:00Z';
const OPTIONAL = { missing: 'no-observation', null: 'no-value', emptyString: 'no-value', emptyArray: 'not-applicable' };
const KEY = { missing: 'no-value', null: 'no-value', emptyString: 'no-value', emptyArray: 'not-applicable' }; // quarantine: rejected
const PART = { missing: 'error', null: 'error', emptyString: 'error', emptyArray: 'not-applicable' };       // a part is never empty
const jp = (expression) => ({ language: 'jsonpath', expression, confidence: 'authoritative' });
const self = { language: 'json-pointer', expression: '', confidence: 'authoritative' };
const step = (id, version, op) => ({ ...op, id, version });
const split = (id, version, separator) => step(id, version, { operation: 'split', separator });
const before = (id, version, sep) => step(id, version, { operation: 'regex-extract', pattern: `^.*?(?=${sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|$)` });

function attr(id, name, locator, { kind = 'string', min = 0, max = 1, absence = OPTIONAL, normalization, target, resolution } = {}) {
  const a = { id, name, discoveryStatus: 'declared' };
  if (locator) a.source = { locator };
  a.value = { kind, cardinality: { min, max } };
  if (kind === 'reference') Object.assign(a.value, { targetEntity: target, containment: 'referenced' }, resolution ? { resolution } : {});
  a.absence = absence;
  if (normalization) a.normalization = normalization;
  return a;
}
const ent = (id, name, identity, attributes) => ({ id, name, discoveryStatus: 'declared', identity, attributes });
const col = (id, entity, locator, more = {}) => ({ id, entity, discoveryStatus: 'declared', locator, ...more });

function contract(id, description, artifact, sourceFile, collections, entities) {
  const c = {
    contractVersion: '1.1', kind: 'normalized-source-contract', contractId: id, profile: 'nsc-exec/2', description,
    source: { system: 'synthetic', extractKind: 'json', artifacts: [{ id: artifact, role: 'instance-snapshot', name: sourceFile, mediaType: 'application/json', sha256: sha(`review/eg-step1/scenarios/${sourceFile}`) }] },
    collections, entities,
    validation: {
      failOnUnknownEntity: true, failOnUnknownAttribute: false, failOnUnresolvedReference: false, failOnIdentityCollision: false,
      accounting: { inputUnit: 'record', requireCompleteAccounting: true, silentDropAllowed: false, classifications: ['observation', 'rejected'] },
    },
    provenance: { generator: 'hand-written conformance fixture', generatorVersion: 'nsc-val/0.4 fixtures', generatedAt: AT },
  };
  c.provenance.contractSha256 = NSCValidator.hash(c);
  return c;
}

const library = contract('nsc:eg:library', "Evidence Graph scenario A (library catalogue): authors established from each part of a book's credit line.",
  'art:catalogue', 'A.source.json',
  [col('col:books', 'ent:book', jp('$.catalogue.books[*]'), { artifact: 'art:catalogue' }),
   col('col:subjects', 'ent:subject', jp('$.catalogue.subjectIndex[*]'), { artifact: 'art:catalogue' }),
   col('col:author-credits', 'ent:author', jp('$.authors'), { parent: 'col:books',
     normalization: [split('step:credit-parts', '1', ';'), before('step:author-name', '1', ' (')] })],
  [ent('ent:book', 'book', { strategy: 'direct', components: ['att:book/isbn'], collisionPolicy: 'report', assurance: 'source-key' }, [
     attr('att:book/isbn', 'isbn', jp('$.isbn'), { min: 1, absence: KEY }),
     attr('att:book/title', 'title', jp('$.title')),
     attr('att:book/subjects', 'subjects', jp('$.subjects'), { kind: 'reference', max: '*', target: 'ent:subject',
       normalization: [split('step:subject-entries', '1', '|'), before('step:subject-code', '1', ' - ')] }),
     attr('att:book/authors', 'authors', jp('$.authors'), { kind: 'reference', max: '*', target: 'ent:author',
       normalization: [split('step:credit-parts', '1', ';'), before('step:author-name', '1', ' (')] }),
   ]),
   ent('ent:subject', 'subject', { strategy: 'direct', components: ['att:subject/code'], collisionPolicy: 'report', assurance: 'source-key' }, [
     attr('att:subject/code', 'code', jp('$.code'), { min: 1, absence: KEY }),
     attr('att:subject/label', 'label', jp('$.label')),
   ]),
   ent('ent:author', 'author', { strategy: 'observation', components: ['att:author/credit'], algorithm: 'concatenate', collisionPolicy: 'report', assurance: 'designation' }, [
     attr('att:author/credit', 'credit', self, { min: 1, absence: PART }),
   ])]);

const roster = contract('nsc:eg:roster', 'Evidence Graph scenario B (group roster): items and stewards established from parts, agents from two sources, acts and duties per row.',
  'art:roster', 'B.source.json',
  [col('col:groups', 'ent:group', jp('$.rows[*]'), { artifact: 'art:roster' }),
   col('col:item-lines', 'ent:item', jp('$.items'), { parent: 'col:groups',
     normalization: [split('step:lines', '1', '\n'), before('step:code', '2', ' - ')] }),
   col('col:agent-members', 'ent:agent', jp('$.rows[*]'), { artifact: 'art:roster',
     contributes: ['att:agent/name', 'att:agent/note'], locators: { 'att:agent/name': jp('$.member') } }),
   col('col:agent-stewards', 'ent:agent', jp('$.stewards'), { parent: 'col:groups',
     normalization: [split('step:slash', '1', '/')], contributes: ['att:agent/name'] }),
   col('col:acts', 'ent:act', jp('$.rows[*]'), { artifact: 'art:roster' }),
   col('col:duties', 'ent:duty', jp('$.rows[*]'), { artifact: 'art:roster' })],
  [ent('ent:group', 'group', { strategy: 'direct', components: ['att:group/g'], collisionPolicy: 'report', assurance: 'source-key' }, [
     attr('att:group/g', 'g', jp('$.g'), { min: 1, absence: KEY }),
     attr('att:group/label', 'label', jp('$.label')),
     attr('att:group/items', 'items', jp('$.items'), { kind: 'reference', max: '*', target: 'ent:item',
       normalization: [split('step:lines', '1', '\n'), before('step:code', '2', ' - ')] }),
     attr('att:group/stewards', 'stewards', jp('$.stewards'), { kind: 'reference', max: '*', target: 'ent:agent',
       normalization: [split('step:slash', '1', '/')] }),
   ]),
   ent('ent:item', 'item', { strategy: 'observation', components: ['att:item/code'], algorithm: 'concatenate', collisionPolicy: 'report', assurance: 'designation' }, [
     attr('att:item/code', 'code', self, { min: 1, absence: PART }),
     attr('att:item/duty', 'duty of the same row', null, { kind: 'reference', target: 'ent:duty', resolution: 'same-location' }),
   ]),
   ent('ent:agent', 'agent', { strategy: 'observation', components: ['att:agent/name'], algorithm: 'concatenate', collisionPolicy: 'report', assurance: 'designation' }, [
     attr('att:agent/name', 'name', self, { min: 1, absence: KEY }),
     attr('att:agent/note', 'note', jp('$.note')),
   ]),
   ent('ent:act', 'act', { strategy: 'provisional', components: ['att:act/g'] }, [
     attr('att:act/g', 'g', jp('$.g'), { kind: 'reference', target: 'ent:group' }),
     attr('att:act/duty', 'duty of the same row', null, { kind: 'reference', target: 'ent:duty', resolution: 'same-location' }),
   ]),
   ent('ent:duty', 'duty', { strategy: 'provisional', components: ['att:duty/duty'] }, [
     attr('att:duty/duty', 'duty', jp('$.duty')),
   ])]);

for (const [name, c] of [['eg.library.json', library], ['eg.roster.json', roster]]) {
  writeFileSync(root(`test/fixtures/${name}`), JSON.stringify(c, null, 2) + '\n');
  console.log(name, c.provenance.contractSha256);
}
