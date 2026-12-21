// L021-not: negation holds exactly when the negated expression has no
// solution. Cases follow OPA v1.23.0's negation semantics.
import assert from 'node:assert/strict';
import { rego } from '../src/index.js';

const rows = (modules, query, extra = {}) =>
  JSON.parse(rego({ modules, query, ...extra })).map((row) => row.bindings ?? {});

// Undefined ref: the negation holds.
assert.deepEqual(
  rows(['package t\n\np if { not data.missing }'], 'data.t.p = x'),
  [{ x: true }],
);

// Defined truthy ref: the negation does not hold, p is undefined.
assert.deepEqual(
  rows(['package t\n\np if { not data.present }'], 'data.t.p = x', { data: '{"present":1}' }),
  [],
);

// False value: the negation holds.
assert.deepEqual(
  rows(['package t\n\np if { not false }'], 'data.t.p = x'),
  [{ x: true }],
);

// Negated equality with no solution holds; with a solution it does not.
assert.deepEqual(
  rows(['package t\n\np if { not 1 = 2 }'], 'data.t.p = x'),
  [{ x: true }],
);
assert.deepEqual(
  rows(['package t\n\np if { not 1 = 1 }'], 'data.t.p = x'),
  [],
);

// Negated membership, both forms.
assert.deepEqual(
  rows(['package t\n\np if { not 3 in [1, 2] }'], 'data.t.p = x'),
  [{ x: true }],
);
assert.deepEqual(
  rows(['package t\n\np if { not 0, 2 in [1, 2] }'], 'data.t.p = x'),
  [{ x: true }],
);
assert.deepEqual(
  rows(['package t\n\np if { not 1, 2 in [1, 2] }'], 'data.t.p = x'),
  [],
);

// `not { … }` explicit body under the keyword import: holds when the body
// has no solution, and only then.
assert.deepEqual(
  rows(
    ['package t\nimport future.keywords\n\np if {\n\tnot {\n\t\tinput.a\n\t\tinput.b\n\t}\n}'],
    'data.t.p = x',
    { input: '{"a":true}' },
  ),
  [{ x: true }],
);
assert.deepEqual(
  rows(
    ['package t\nimport future.keywords\n\np if {\n\tnot {\n\t\tinput.a\n\t\tinput.b\n\t}\n}'],
    'data.t.p = x',
    { input: '{"a":true,"b":true}' },
  ),
  [],
);

// Without the import, `not { … }` is a negated set term.
assert.deepEqual(
  rows(['package t\n\np if { not {1, 2} == {2, 1} }'], 'data.t.p = x'),
  [],
);

