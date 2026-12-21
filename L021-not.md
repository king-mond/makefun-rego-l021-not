# L021-not

Negation: `not expr`, undefined as true.

The leaf registers the `not` literal syntax and the `Not` node evaluator in
`src/lang/not.js`. The parser reads one expression literal after `not` — a
term, a call, an infix expression, `a = b`, `a := b`, `x in xs`, or
`k, v in xs` (written as an `internal.member_3` call, as OPA writes it) —
and marks it negated. `not` before `some` or `every` is a parse error.
`not { … }` and `not (…)` are handed to the logic leaf's `logic` entry,
which reads them as an explicit body or group where the module enables it
(`future.keywords.not`, `future.keywords`, `rego.v2`) and as a negated set
or parenthesised term where it does not.

The literal holds, once and binding nothing of its own, exactly when the
expression has no solution under the bindings around it. The lifted reading
of a negated expression stays core/negation.js's; this leaf's intercept
delegates to it, so landing the leaf changes the parse, not the semantics
the landed leaves already rely on.
