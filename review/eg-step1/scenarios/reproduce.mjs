// Runs the supplied (unchanged) scenario contracts, and the restored ones (make-restored.mjs), through this repo's validator build.
import { readFileSync } from 'node:fs';
import { NSCValidator } from '../../../src/nsc-validator.mjs';
for (const f of ['A.supplied-contract.json', 'B.supplied-contract.json', 'A.restored-contract.json', 'B.restored-contract.json']) {
  const r = NSCValidator.validate(new Uint8Array(readFileSync(new URL(f, import.meta.url))), { maxLevel: 2 });
  console.log(`${f}: build=${r.build} valid=${r.valid} level=${r.levelReached} diagnostics=${r.diagnostics.length}`);
}
