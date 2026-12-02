import { canonicalize } from './jcs.mjs';
import { isPointer } from './pointer.mjs';
import { CLASS_OF, LEVEL_OF } from './types.mjs';
import { sha256Hex } from '../vendor/sha256.mjs';

export function contractDigest(contract) {
  let value = contract;
  const prov = contract && typeof contract === 'object' && !Array.isArray(contract) ? contract.provenance : undefined;
  if (prov && typeof prov === 'object' && !Array.isArray(prov) && Object.prototype.hasOwnProperty.call(prov, 'contractSha256')) {
    const stripped = {};
    for (const k of Object.keys(prov)) {
      if (k !== 'contractSha256') stripped[k] = prov[k];
    }
    value = { ...contract, provenance: stripped };
  }
  const json = canonicalize(value);
  const bytes = typeof json === 'string' ? new TextEncoder().encode(json) : json;
  return sha256Hex(bytes);
}

function diag(code, path, message) {
  return { code, class: CLASS_OF(code), level: LEVEL_OF(code), path, message };
}

function targetResolvesStrict(doc, pointer) {
  if (!isPointer(pointer)) return false;
  if (pointer === '') return true;
  const parts = pointer.slice(1).split('/');
  let cur = doc;
  for (const raw of parts) {
    const seg = raw.replace(/~1/g, '/').replace(/~0/g, '~');
    if (cur === null || typeof cur !== 'object') return false;
    if (Array.isArray(cur)) {
      if (!/^(0|[1-9][0-9]*)$/.test(seg)) return false;
      const idx = Number(seg);
      if (idx >= cur.length) return false;
      cur = cur[idx];
    } else {
      if (!Object.prototype.hasOwnProperty.call(cur, seg)) return false;
      cur = cur[seg];
    }
  }
  return true;
}

export function checkProvenance(contract, index, digest) {
  const out = [];
  const prov = contract && typeof contract === 'object' && !Array.isArray(contract) ? contract.provenance : undefined;
  if (prov && typeof prov === 'object' && !Array.isArray(prov)) {
    const recorded = prov.contractSha256;
    if (typeof recorded === 'string') {
      if (recorded.toLowerCase() !== String(digest).toLowerCase()) {
        out.push(diag('NSC-R16', '/provenance/contractSha256',
          'The recorded provenance.contractSha256 does not equal the computed contract digest.'));
      }
    } else {
      out.push(diag('NSC-A01', '/provenance',
        'The contract records no provenance.contractSha256.'));
    }
    if (Array.isArray(prov.decisions)) {
      for (let i = 0; i < prov.decisions.length; i++) {
        const d = prov.decisions[i];
        if (d && typeof d === 'object' && !Array.isArray(d) && typeof d.target === 'string' && !targetResolvesStrict(contract, d.target)) {
          out.push(diag('NSC-R17', `/provenance/decisions/${i}/target`,
            'The provenance decision target does not resolve inside the contract under strict RFC 6901.'));
        }
      }
    }
  } else {
    out.push(diag('NSC-A01', '/provenance',
      'The contract records no provenance.contractSha256.'));
  }
  const src = contract && typeof contract === 'object' && !Array.isArray(contract) ? contract.source : undefined;
  if (src && typeof src === 'object' && Array.isArray(src.artifacts)) {
    for (let k = 0; k < src.artifacts.length; k++) {
      const a = src.artifacts[k];
      if (a && typeof a === 'object' && !Array.isArray(a) && typeof a.sha256 !== 'string') {
        out.push(diag('NSC-A06', `/source/artifacts/${k}`,
          'The source artifact records no sha256.'));
      }
    }
  }
  return out;
}
