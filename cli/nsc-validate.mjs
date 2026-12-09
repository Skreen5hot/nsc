#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { NSCValidator } from '../src/nsc-validator.mjs';

function die(msg) {
  process.stderr.write(String(msg).replace(/\r?\n/g, ' ') + '\n');
  process.exit(64);
}

function parseArgs(argv) {
  const opts = { pretty: false };
  let file = null;
  let maxLevel;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--pretty') {
      opts.pretty = true;
    } else if (a === '--max-level') {
      const v = argv[++i];
      if (v !== '0' && v !== '1' && v !== '2') die(`invalid --max-level value: ${v}`);
      maxLevel = Number(v);
    } else if (a.startsWith('--max-level=')) {
      const v = a.slice('--max-level='.length);
      if (v !== '0' && v !== '1' && v !== '2') die(`invalid --max-level value: ${v}`);
      maxLevel = Number(v);
    } else if (a === '--') {
      if (i + 1 < argv.length && file === null) file = argv[i + 1];
      break;
    } else if (a.startsWith('--')) {
      die(`unknown option: ${a}`);
    } else if (file === null) {
      file = a;
    } else {
      die(`unexpected argument: ${a}`);
    }
  }
  return { file, maxLevel, pretty: opts.pretty };
}

const { file, maxLevel, pretty } = parseArgs(process.argv.slice(2));
if (file === null) die('usage: nsc-validate <file> [--max-level 0|1|2] [--pretty]');

let bytes;
try {
  bytes = new Uint8Array(readFileSync(file));
} catch (e) {
  die(`cannot read file: ${file}`);
}

const options = maxLevel === undefined ? undefined : { maxLevel };
const report = NSCValidator.validate(bytes, options);

const out = pretty ? JSON.stringify(report, null, 2) : NSCValidator.serializeReport(report);
process.stdout.write(out + '\n');

let code;
if (report.assessment === 'failed') code = 3;
else if (report.valid === false) code = 1;
else {
  const r = report.readiness && report.readiness.status;
  if (r === 'ready') code = 0;
  else code = 2;
}
process.exit(code);
