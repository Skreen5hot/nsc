// Validates the step-1 controls with this repo's build and prints every diagnostic.
import { readFileSync } from 'node:fs';
import { NSCValidator } from '../../../src/nsc-validator.mjs';
for (const name of ['A1', 'B1', 'B2']) {
  const bytes = new Uint8Array(readFileSync(new URL(`${name}.contract.json`, import.meta.url)));
  const r = NSCValidator.validate(bytes, { maxLevel: 2 });
  console.log(`${name}: build=${r.build} assessment=${r.assessment} valid=${r.valid} level=${r.levelReached} readiness=${r.readiness?.status} sha=${r.computedSha256}`);
  for (const d of r.diagnostics) console.log(`   ${d.code} ${d.severity ?? ''} ${d.path}  ${d.message}`);
}
