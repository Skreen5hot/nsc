// Writes the restored Appendix A and B contracts from the archived copies, which were altered in transit
// (SDD-NSC-2026-12-22-evidence-graph-fixture-correction). Two edits, each checked to apply exactly once, then each
// restored contract is checked against the canonical-JSON SHA-256 digest Evidence Graph sent.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { canonicalize } from '../../../src/jcs.mjs';

const here = (f) => new URL(f, import.meta.url);
const digest = (text) => createHash('sha256').update(Buffer.from(canonicalize(JSON.parse(text)), 'utf8')).digest('hex');
const once = (text, from, to) => {
  const n = text.split(from).length - 1;
  if (n !== 1) throw new Error(`expected one occurrence, found ${n}: ${from.slice(0, 60)}`);
  return text.replace(from, to);
};
const RESTORE = [
  ['A', '0467cc46767669fda77c611b74d3cb30f8803718e49cb5a6ee7403d03f5536c5', 'a3215da65cd0184a3b3d1894d24a17d77f1e0e7f3693c5b1b18851aa4b4beb79', (t) => once(t,
    '"id": "subject",\n      "identity": {"strategy": "designation-only", ',
    '"id": "subject",\n      "identity": {"strategy": "designation-only", "components": ["code"], ')],
  ['B', 'd718cd28519c709e2ad7205fc0f894fbf769f6279777f984792a874ff3a9edfe', 'e3ddfaceb07186e84da6881e8fbad1db8c08bf5419895939379a90310d8a3337', (t) => once(t,
    ',\n        {"id": "ref-duty", "value": {"kind": "reference", "targetEntity": "duty", "resolution": "same-observation"}}\n      ]\n    },\n    {\n      "id": "agent"',
    '\n      ]\n    },\n    {\n      "id": "agent"')],
];
for (const [s, dataSha, contractSha, edit] of RESTORE) {
  const data = readFileSync(here(`${s}.source.json`), 'utf8');
  if (digest(data) !== dataSha) throw new Error(`${s}.source.json digest differs from Evidence Graph's`);
  const restored = edit(readFileSync(here(`${s}.supplied-contract.json`), 'utf8'));
  if (digest(restored) !== contractSha) throw new Error(`${s} restored contract digest ${digest(restored)} differs from Evidence Graph's`);
  writeFileSync(here(`${s}.restored-contract.json`), restored);
  console.log(`${s}: data ${dataSha.slice(0, 8)} and restored contract ${contractSha.slice(0, 8)} match Evidence Graph's digests`);
}
