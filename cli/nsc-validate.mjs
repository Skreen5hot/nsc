import { readFileSync } from 'node:fs';
import { NSCValidator } from '../src/nsc-validator.mjs';

function die(message) {
  process.stderr.write(message + '\n');
  process.exit(64);
}

function readBytes(path, label) {
  try {
    return new Uint8Array(readFileSync(path));
  } catch {
    die(`cannot read ${label}: ${path}`);
  }
}

const argv = process.argv.slice(2);
let filePath = null;
let maxLevel;
let pretty = false;
const targetPaths = [];

for (let i = 0; i < argv.length; i++) {
  const arg = argv[i];
  if (arg === '--max-level') {
    const value = argv[i + 1];
    if (value !== '0' && value !== '1' && value !== '2') {
      die('usage: --max-level requires 0, 1 or 2');
    }
    maxLevel = Number(value);
    i++;
  } else if (arg === '--pretty') {
    pretty = true;
  } else if (arg === '--target') {
    const value = argv[i + 1];
    if (value === undefined) die('usage: --target requires a file path');
    targetPaths.push(value);
    i++;
  } else if (arg.startsWith('--')) {
    die(`usage: unknown option ${arg}`);
  } else if (filePath === null) {
    filePath = arg;
  } else {
    die(`usage: unexpected argument ${arg}`);
  }
}

if (filePath === null) {
  die('usage: node cli/nsc-validate.mjs <file> [--max-level 0|1|2] [--pretty] [--target <file>]...');
}

const targetBytes = targetPaths.map((p) => readBytes(p, '--target file'));
const inputBytes = readBytes(filePath, 'file');

const options = {};
if (maxLevel !== undefined) options.maxLevel = maxLevel;
if (targetBytes.length > 0) options.targets = targetBytes;

const report = Object.keys(options).length > 0
  ? NSCValidator.validate(inputBytes, options)
  : NSCValidator.validate(inputBytes);

const text = pretty
  ? JSON.stringify(report, null, 2)
  : NSCValidator.serializeReport(report);
process.stdout.write(text + '\n');

let code = 2;
if (report && report.assessment === 'failed') code = 3;
else if (report && report.valid === false) code = 1;
else if (report && report.readiness && report.readiness.status === 'ready') code = 0;

process.exit(code);
