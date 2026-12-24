"""Derive schema 1.0-draft.4 from 1.0-draft.3 (decisions D24 to D35, 2026-12-22; SDD R4 and R7 of 2026-12-07).

Every change is listed here, so the diff between the two schema texts is exactly this script. Run from the
repository root:  python -I review/draft4/make-schema-draft4.py
The schema states structure only. Which members a contract of version "1.0" may use is rule NSC-R22, at Level 2.
"""
import json

SRC = 'schema/nsc-v1.0-draft.3.schema.json'
DST = 'schema/nsc-v1.0-draft.4.schema.json'
ID = {'$ref': '#/$defs/stableId'}

s = json.load(open(SRC, encoding='utf-8'))
d = s['$defs']

# Header: the schema text, the two contract versions, and the declared execution profile (D35).
s['$comment'] = s['$comment'].replace('Schema text 1.0-draft.3.', 'Schema text 1.0-draft.4.')
s['properties']['contractVersion'] = {
    'enum': ['1.0', '1.1'],
    'description': "'1.1' when the contract uses any member introduced in schema 1.0-draft.4 (NSC-VAL v0.4, D35).",
}
s['properties']['profile'] = {
    'type': 'string', 'enum': ['nsc-exec/1', 'nsc-exec/2'],
    'description': 'The execution profile the contract is written for. Absent means nsc-exec/1 (D35). Version 1.1 only.',
}

# D26: lineage. A normalization step may carry an id and a version.
op = d['normalizationOperation']
op['properties']['id'] = ID
op['properties']['version'] = {'type': 'string', 'minLength': 1}
op['dependentRequired'] = {'version': ['id']}

# D27: a collection over the parts of a value; D28 (R4): per-collection contributions and locators.
col = d['collection']
col['properties']['locator'] = {'$ref': '#/$defs/locator'}
col['properties']['parent'] = dict(ID, description='The collection whose matches this collection takes its parts from (D27).')
col['properties']['normalization'] = {'type': 'array', 'items': {'$ref': '#/$defs/normalizationOperation'},
                                      'description': 'How the located value is cut into parts. Only with parent.'}
col['properties']['contributes'] = {'type': 'array', 'minItems': 1, 'uniqueItems': True, 'items': ID,
                                    'description': "The entity's attributes this collection supplies. Absent means all."}
col['properties']['locators'] = {'type': 'object', 'minProperties': 1, 'propertyNames': d['stableId'],
                                 'additionalProperties': {'$ref': '#/$defs/valueLocator'},
                                 'description': "Per-collection locators that replace an attribute's own locator."}
col['allOf'] = [{
    'if': {'required': ['parent']},
    'then': {'properties': {'locator': {'$ref': '#/$defs/valueLocator'}},
             'not': {'anyOf': [{'required': ['artifact']}, {'required': ['recordClassification']}]}},
    'else': {'properties': {'locator': {'$ref': '#/$defs/collectionLocator'}},
             'not': {'required': ['normalization']}},
}]

# D28: the assurance of an identifier.
d['identity']['properties']['assurance'] = {
    'type': 'string', 'enum': ['source-key', 'designation'],
    'description': "'designation' for an identifier taken from a name or label rather than a key the source assigned (D28).",
}

# D29, D30, D31: references resolved by location, to another contract, and by component.
d['externalTarget'] = {
    'type': 'object', 'additionalProperties': False, 'required': ['contract', 'entity'],
    'description': 'An entity of another contract, pinned by contractId and its computedSha256 (D30).',
    'properties': {
        'contract': {'type': 'object', 'additionalProperties': False, 'required': ['contractId', 'sha256'],
                     'properties': {'contractId': ID, 'sha256': {'$ref': '#/$defs/sha256'}}},
        'entity': ID,
    },
}
v = d['valueDefinition']
v['properties']['targetEntity'] = {'anyOf': [ID, {'$ref': '#/$defs/externalTarget'}]}
v['properties']['resolution'] = {'type': 'string', 'enum': ['value', 'same-location'],
                                 'description': "Absent means 'value' (D29)."}
v['properties']['match'] = {
    'type': 'array', 'minItems': 1,
    'items': {'type': 'object', 'additionalProperties': False, 'required': ['targetComponent', 'attribute'],
              'properties': {'targetComponent': ID, 'attribute': ID}},
    'description': "The owner attributes that supply each of the target's identity components, in their order (D31).",
}
ref_only = v['allOf'][0]['else']['not']['anyOf']
ref_only += [{'required': ['resolution']}, {'required': ['match']}]
v['allOf'].append({
    'if': {'properties': {'resolution': {'const': 'same-location'}}, 'required': ['resolution']},
    'then': {'not': {'required': ['match']}, 'properties': {'targetEntity': ID}},
})

# An attribute whose values come from elsewhere has no source locator: a same-location reference, or a
# reference with match.
a = d['attribute']
a['required'].remove('source')
a['allOf'] = [{
    'if': {'required': ['value'], 'properties': {'value': {'anyOf': [
        {'required': ['match']},
        {'required': ['resolution'], 'properties': {'resolution': {'const': 'same-location'}}}]}}},
    'then': {'not': {'required': ['source']}},
    'else': {'required': ['source']},
}]

# SDD R7 (2026-12-07): an entity's own source id; SDD R4: a source type hierarchy. For the impact assessment.
d['entity']['properties']['source'] = {
    'type': 'object', 'additionalProperties': False, 'minProperties': 1,
    'properties': {'sourceType': {'type': 'string'}, 'sourceId': {'type': 'string'}},
    'description': "The entity's own identity in its source system: the counterpart of attribute.source.sourceId.",
}
d['entity']['properties']['supertypes'] = {
    'type': 'array', 'minItems': 1, 'uniqueItems': True, 'items': ID,
    'description': 'Entities of this contract that the source declares this one a subtype of.',
}

open(DST, 'w', encoding='utf-8', newline='\n').write(json.dumps(s, indent=2) + '\n')
print('wrote', DST)
