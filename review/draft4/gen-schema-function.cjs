// node gen.cjs <schema.json> <out-dir>   -> writes <out-dir>/gen-validate.js (Ajv standalone, ESM)
const fs = require('fs'), path = require('path');
const Ajv = require('ajv/dist/2020').default;
const standalone = require('ajv/dist/standalone').default;
const [schemaPath, outDir] = process.argv.slice(2);
const ajv = new Ajv({ allErrors: true, strict: false, code: { source: true, esm: true }, formats: {
  'uri-reference': /^[^\s"<>\\^`{|}\u0000-\u001f\u007f]*$/,
  'date-time': /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])[Tt](?:[01]\d|2[0-3]):[0-5]\d:(?:[0-5]\d|60)(?:\.\d+)?(?:[Zz]|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/,
  'json-pointer': /^(?:\/(?:[^~/]|~[01])*)*$/,
} });
const validate = ajv.compile(JSON.parse(fs.readFileSync(schemaPath, 'utf8')));
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'gen-validate.js'), standalone(ajv, validate));
