/**
 * Safe calculator evaluation (no eval): numbers, + − × ÷ and % (10% = 0.10).
 * Supports normal operator precedence (× ÷ before + −).
 */
export type CalcOp = '+' | '-' | '×' | '÷';

function tokenize(expr: string): (number | CalcOp)[] | null {
  const tokens: (number | CalcOp)[] = [];
  let num = '';
  const pushNum = () => {
    if (num === '') return true;
    let value: number;
    if (num.endsWith('%')) {
      value = Number(num.slice(0, -1)) / 100;
    } else {
      value = Number(num);
    }
    if (!Number.isFinite(value)) return false;
    tokens.push(value);
    num = '';
    return true;
  };
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (/[0-9.%]/.test(ch)) {
      num += ch;
    } else if (ch === '+' || ch === '-' || ch === '×' || ch === '÷') {
      // leading minus or minus after an operator = negative number
      if (ch === '-' && num === '' && (tokens.length === 0 || typeof tokens[tokens.length - 1] !== 'number')) {
        num = '-';
        continue;
      }
      if (!pushNum()) return null;
      tokens.push(ch);
    }
  }
  if (!pushNum()) return null;
  return tokens;
}

/** Returns the result, or null when the expression is incomplete/invalid. */
export function evaluateExpression(expr: string): number | null {
  const tokens = tokenize(expr.trim());
  if (!tokens || tokens.length === 0) return null;
  // drop a trailing operator so "12+" previews as 12
  while (tokens.length && typeof tokens[tokens.length - 1] !== 'number') tokens.pop();
  if (!tokens.length || typeof tokens[0] !== 'number') return null;

  const values: number[] = [tokens[0] as number];
  const ops: CalcOp[] = [];
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i] as CalcOp;
    const v = tokens[i + 1] as number;
    if (typeof v !== 'number') return null;
    if (op === '×' || op === '÷') {
      const left = values.pop() as number;
      if (op === '÷' && v === 0) return null;
      values.push(op === '×' ? left * v : left / v);
    } else {
      ops.push(op);
      values.push(v);
    }
  }
  let result = values[0];
  for (let i = 0; i < ops.length; i++) result = ops[i] === '+' ? result + values[i + 1] : result - values[i + 1];
  return Number.isFinite(result) ? Math.round(result * 1e10) / 1e10 : null;
}
