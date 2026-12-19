import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateExpression as ev } from './calc';

test('calculator: precedence, decimals, negatives, percent, errors', () => {
  assert.equal(ev('2+3×4'), 14);
  assert.equal(ev('10÷4'), 2.5);
  assert.equal(ev('0.1+0.2'), 0.3);
  assert.equal(ev('-5+2'), -3);
  assert.equal(ev('5×-2'), -10);
  assert.equal(ev('50×10%'), 5);
  assert.equal(ev('1500-200+35.5'), 1335.5);
  assert.equal(ev('12+'), 12);
  assert.equal(ev('7÷0'), null);
  assert.equal(ev(''), null);
  assert.equal(ev('1.2.3'), null);
});
