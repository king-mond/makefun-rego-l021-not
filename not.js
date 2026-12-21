// L021-not: Negation: `not expr`, undefined as true (DESIGN.md "Leaves").
//
// OPA reads `not` before one expression literal: a term, a call, an infix
// expression, `a = b`, `a := b`, `x in xs` or `k, v in xs`. The literal
// holds, once and binding nothing of its own, exactly when the expression
// has no solution under the bindings around it: a false value, an undefined
// ref and a call with no result all make it hold. `not` before `some` or
// `every` is a parse error, as OPA negates neither.
//
// The lifted reading of a negated expression (what OPA evaluates outside the
// negation, and the keyword-import form that evaluates all of it inside) is
// core/negation.js's, which stands in front of the core's stopgap for the
// leaves whose constructs hold negations. This leaf registers the syntax and
// the node evaluator, and its intercept delegates to that reading when it is
// in the chain, so landing this leaf changes the parse, not the semantics
// the landed leaves already rely on.

import { evalLiteral, intercept } from '../core/eval.js';
import '../core/negation.js';
import { defineNode, defineSyntax, syntaxOf } from '../core/registry.js';
import { ASSIGN, INFIX, UNIFY } from '../core/syntax.js';

const builtinRef = (name) => ({
  kind: 'Ref',
  text: name,
  head: { kind: 'Var', name, text: name },
  path: [],
});

// `k, v in xs` after `not`: OPA writes it as a call of internal.member_3.
// Returns the call term, or null when the comma is not a membership comma
// (the parser then reports the comma itself, as it does without `not`).
function commaIn(p, left) {
  if (!p.at(',')) return null;
  const mark = p.mark();
  p.next();
  const second = p.parseTerm(INFIX.in.power + 1);
  if (!p.at('in')) {
    p.reset(mark);
    return null;
  }
  p.next();
  const domain = p.parseTerm(INFIX.in.power + 1);
  return {
    kind: 'Call',
    text: `${left.text}, ${second.text} in ${domain.text}`,
    fn: builtinRef('internal.member_3'),
    args: [left, second, domain],
    target: null,
    infix: 'in',
  };
}

function parseNot(p, token) {
  if (p.peek() === token) p.next();
  const head = p.peek();
  // `not { … }` / `not (…)` is the logic leaf's explicit body or group where
  // the module enables it, and a negated set or parenthesised term where it
  // does not; its `logic` entry reads both, so hand the literal over.
  if (head.value === '{' || head.value === '(') {
    const logicNot = syntaxOf('logic', 'not');
    if (logicNot !== undefined) return logicNot(p, null, token);
  }
  if (head.type === 'keyword' && (head.value === 'some' || head.value === 'every')) {
    p.fail(`unexpected ${head.value} keyword`);
  }
  let term = p.parseTerm(0);
  term = commaIn(p, term) ?? term;
  if (p.at('=') || p.at(':=')) {
    const op = p.next();
    const right = p.parseTerm(0);
    term = {
      kind: 'Call',
      text: p.text(token),
      fn: builtinRef(op.value === ':=' ? ASSIGN : UNIFY),
      args: [term, right],
      target: null,
      infix: op.value,
    };
  }
  return { kind: 'Expr', text: p.text(token), term, negated: true, with: [] };
}

// The envs under which the negated literal holds, read plainly: the inner
// literal, unnegated, has no solution under `env`. The intercept below puts
// core/negation.js's lifted reading in front of this where it applies.
function* evalNot(literal, env) {
  const inner = { ...literal, negated: false };
  const solutions = evalLiteral(inner, env)[Symbol.iterator]();
  const found = !solutions.next().done;
  solutions.return?.();
  if (!found) yield env;
}

defineSyntax('literal', 'not', parseNot);
defineNode('Not', evalNot);

intercept('literal', 'Not', (literal, env, next) => next());
