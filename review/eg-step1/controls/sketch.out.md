# Step-1 reference sketch output

Assumptions where Annex B is silent: S1 split keeps empty elements; S2 regex-extract yields the whole first match; S3 provisional identifiers shown as collection@pointer. See the header of sketch.mjs.

## A1 over A.source.json

Rejected matches (quarantine): none

| Entity | Identifier | Observations | Collision (attributes in disagreement) |
|---|---|---|---|
| book | `"978-0001"` | col:book-rows@/catalogue/books/0, col:book-rows@/catalogue/books/4 | title, subjects, authors |
| book | `"978-0002"` | col:book-rows@/catalogue/books/1 | - |
| book | `"978-0003"` | col:book-rows@/catalogue/books/2 | - |
| book | `"978-0004"` | col:book-rows@/catalogue/books/3 | - |
| subject | `"QA166"` | col:subject-index@/catalogue/subjectIndex/0 | - |
| subject | `"QA76.9"` | col:subject-index@/catalogue/subjectIndex/1 | - |

| Owner observation | Attribute | Position | Value | Status |
|---|---|---|---|---|
| col:book-rows@/catalogue/books/0 | subjects | 0 | `"QA166"` | resolved |
| col:book-rows@/catalogue/books/0 | subjects | 1 | `"QA76.9"` | resolved |
| col:book-rows@/catalogue/books/1 | subjects | 0 | `"QA76.9"` | resolved |
| col:book-rows@/catalogue/books/1 | subjects | 1 | `""` | UNRESOLVED |
| col:book-rows@/catalogue/books/1 | subjects | 2 | `"TJ211"` | UNRESOLVED |
| col:book-rows@/catalogue/books/2 | subjects | - | - | absent (no value) |
| col:book-rows@/catalogue/books/3 | subjects | 0 | `"QA166"` | resolved |
| col:book-rows@/catalogue/books/4 | subjects | 0 | `"QA166"` | resolved |
| col:book-rows@/catalogue/books/0 | authors | 0 | `"Ada Byron"` | string (not a reference) |
| col:book-rows@/catalogue/books/0 | authors | 1 | `" Alan Turing"` | string (not a reference) |
| col:book-rows@/catalogue/books/1 | authors | 0 | `"Alan Turing"` | string (not a reference) |
| col:book-rows@/catalogue/books/2 | authors | - | - | no value (no value) |
| col:book-rows@/catalogue/books/3 | authors | 0 | `" Ada Byron"` | string (not a reference) |
| col:book-rows@/catalogue/books/4 | authors | 0 | `"Ada Byron"` | string (not a reference) |

## B1 over B.source.json

Rejected matches (quarantine): col:group-rows@/rows/2 (g: (no value)); col:agent-members@/rows/2 (member: (no value))

| Entity | Identifier | Observations | Collision (attributes in disagreement) |
|---|---|---|---|
| group | `"01"` | col:group-rows@/rows/0, col:group-rows@/rows/1 | label, items, stewards |
| group | `"02"` | col:group-rows@/rows/3 | - |
| agent | `"Kai"` | col:agent-members@/rows/0, col:agent-members@/rows/3 | note |
| agent | `"Lee"` | col:agent-members@/rows/1 | - |
| act | `"col:act-rows@/rows/0"` | col:act-rows@/rows/0 | - |
| act | `"col:act-rows@/rows/1"` | col:act-rows@/rows/1 | - |
| act | `"col:act-rows@/rows/2"` | col:act-rows@/rows/2 | - |
| act | `"col:act-rows@/rows/3"` | col:act-rows@/rows/3 | - |
| duty | `"col:duty-rows@/rows/0"` | col:duty-rows@/rows/0 | - |
| duty | `"col:duty-rows@/rows/1"` | col:duty-rows@/rows/1 | - |
| duty | `"col:duty-rows@/rows/2"` | col:duty-rows@/rows/2 | - |
| duty | `"col:duty-rows@/rows/3"` | col:duty-rows@/rows/3 | - |

| Owner observation | Attribute | Position | Value | Status |
|---|---|---|---|---|
| col:group-rows@/rows/0 | items | 0 | `"AB"` | string (not a reference) |
| col:group-rows@/rows/0 | items | 1 | `"CD"` | string (not a reference) |
| col:group-rows@/rows/0 | items | 2 | `""` | string (not a reference) |
| col:group-rows@/rows/0 | items | 3 | `"EF"` | string (not a reference) |
| col:group-rows@/rows/1 | items | 0 | `"AB"` | string (not a reference) |
| col:group-rows@/rows/3 | items | 0 | `"ZZ"` | string (not a reference) |
| col:group-rows@/rows/0 | stewards | 0 | `"Kai"` | resolved |
| col:group-rows@/rows/0 | stewards | 1 | `" Lee"` | UNRESOLVED |
| col:group-rows@/rows/1 | stewards | 0 | `"Kai"` | resolved |
| col:group-rows@/rows/3 | stewards | 0 | `"Ghost"` | UNRESOLVED |
| col:act-rows@/rows/0 | g | 0 | `"01"` | resolved |
| col:act-rows@/rows/1 | g | 0 | `"01"` | resolved |
| col:act-rows@/rows/2 | g | - | - | absent (no value) |
| col:act-rows@/rows/3 | g | 0 | `"02"` | resolved |
