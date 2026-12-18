import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPersonalMessage,
  getFirstName,
  getGreeting,
  resetMessageHistory,
} from './messages';
import {
  getAvatarColor,
  getAvatarInitials,
  getProfileDisplayName,
  hasProfileData,
} from './profile';
import { CATEGORY_CHART_PALETTE, getGoalTip } from '../data/theme';
import { migrateAppData } from './migrate';
import { createEmptyAppData } from '../data/seed';
import { getBudgetVisualState } from './finance';
import { resolveSwPaths } from './registerSW';
import { resolveFlagCode } from '../components/FlagBadge';

test('getFirstName trims and returns first word safely', () => {
  assert.equal(getFirstName('  Hasnain Ahmed  '), 'Hasnain');
  assert.equal(getFirstName(''), '');
  assert.equal(getFirstName(undefined), '');
});

test('getProfileDisplayName honors addressBy first_name vs nickname and empty fallback', () => {
  assert.equal(
    getProfileDisplayName({ profileName: 'Hasnain Ahmed', profileNickname: 'Hasu', profileAddressBy: 'first_name' }),
    'Hasnain'
  );
  assert.equal(
    getProfileDisplayName({ profileName: 'Hasnain Ahmed', profileNickname: 'Hasu', profileAddressBy: 'nickname' }),
    'Hasu'
  );
  assert.equal(
    getProfileDisplayName({ profileName: '', profileNickname: 'Hasu', profileAddressBy: 'first_name' }),
    'Hasu'
  );
  assert.equal(
    getProfileDisplayName({ profileName: '', profileNickname: '', profileAddressBy: 'first_name' }),
    ''
  );
});

test('avatar initials and color are deterministic and from chart palette', () => {
  assert.equal(getAvatarInitials('Hasnain Ahmed'), 'HA');
  assert.equal(getAvatarInitials('Sara'), 'SA');
  assert.equal(getAvatarInitials('', 'Ali'), 'AL');
  assert.equal(getAvatarInitials('', ''), '');
  const c1 = getAvatarColor('Hasnain');
  const c2 = getAvatarColor('Hasnain');
  assert.equal(c1, c2);
  assert.ok(CATEGORY_CHART_PALETTE.includes(c1));
});

test('getGreeting switches with time of day, name, language, and streak', () => {
  assert.equal(getGreeting('', 'en', 9), 'Good morning');
  assert.equal(getGreeting('Hasnain', 'en', 14), 'Good afternoon, Hasnain');
  assert.equal(getGreeting('Hasnain', 'en', 19), 'Good evening, Hasnain');
  assert.equal(getGreeting('Hasnain', 'en', 20, 6), 'Good evening, Hasnain — 6-day streak');
  assert.equal(getGreeting('', 'ur', 20), 'شام بخیر');
  assert.equal(getGreeting('حسنین', 'ur', 8), 'صبح بخیر، حسنین');
});

test('buildPersonalMessage returns null when disabled', () => {
  const res = buildPersonalMessage('income', 'en', 'friendly', false, { name: 'Hasnain', amount: '$100' });
  assert.equal(res, null);
});

test('buildPersonalMessage varies lines so none repeats back to back', () => {
  resetMessageHistory();
  const a = buildPersonalMessage('income', 'en', 'friendly', true, {
    name: 'Hasnain',
    amount: '$500',
    account: 'HBL Salary',
  });
  const b = buildPersonalMessage('income', 'en', 'friendly', true, {
    name: 'Hasnain',
    amount: '$500',
    account: 'HBL Salary',
  });
  assert.ok(a && b);
  assert.notEqual(a.message, b.message);
  assert.ok(a.message.includes('Hasnain'));
  assert.equal(a.kind, 'income');
});

test('buildPersonalMessage works in Urdu and neutral (no name) across all tones', () => {
  resetMessageHistory();
  const urMsg = buildPersonalMessage('expense', 'ur', 'friendly', true, {
    name: '',
    category: 'خوراک',
    percent: 45,
  });
  assert.ok(urMsg);
  assert.ok(urMsg.message.includes('45%'));
  assert.ok(!urMsg.message.includes('undefined'));

  const minMsg = buildPersonalMessage('goal_milestone', 'en', 'minimal', true, {
    goalName: 'Emergency',
    percent: 50,
  });
  assert.ok(minMsg);
  assert.equal(minMsg.message, 'Emergency: 50% reached.');
  assert.equal(minMsg.kind, 'milestone');

  const overMsg = buildPersonalMessage('over_budget', 'en', 'motivating', true, {
    name: 'Sara',
    category: 'Food',
  });
  assert.ok(overMsg);
  assert.equal(overMsg.kind, 'warning');
});

test('getGoalTip returns bilingual tips and null for empty goal', () => {
  assert.equal(getGoalTip('', 'en'), null);
  assert.ok(getGoalTip('save_more', 'en')?.length);
  assert.ok(getGoalTip('pay_off_debt', 'ur')?.length);
});

test('migrateAppData preserves saved records and initializes optional empty profile', () => {
  const base = createEmptyAppData('PKR', 'en', 'PK');
  base.schemaVersion = 1;
  base.accounts = [
    {
      id: 'acc_1',
      name: 'HBL Main',
      type: 'bank',
      currency: 'PKR',
      initialBalance: 50000,
      color: '#0F766E',
      icon: 'landmark',
      order: 0,
      createdAt: 1000,
    },
  ];
  const migrated = migrateAppData(base);
  assert.equal(migrated.accounts.length, 1);
  assert.equal(migrated.accounts[0].name, 'HBL Main');
  assert.equal(migrated.settings.profileName, '');
  assert.equal(migrated.settings.profileNickname, '');
  assert.equal(migrated.settings.profileAddressBy, 'first_name');
  assert.equal(migrated.settings.accentColor, 'teal');
  assert.equal(migrated.settings.personalMessagesEnabled, true);
  assert.equal(migrated.settings.messageTone, 'friendly');
  assert.equal(hasProfileData(migrated.settings), false);
});

test('getBudgetVisualState maps <60 ok, 60-90 warning, >90 over with labels', () => {
  assert.deepEqual(
    { level: getBudgetVisualState(0).level, label: getBudgetVisualState(0).label },
    { level: 'ok', label: 'On track' }
  );
  assert.deepEqual(
    { level: getBudgetVisualState(59).level, label: getBudgetVisualState(59).label },
    { level: 'ok', label: 'On track' }
  );
  assert.deepEqual(
    { level: getBudgetVisualState(60).level, label: getBudgetVisualState(60).label },
    { level: 'warning', label: 'Almost there' }
  );
  assert.deepEqual(
    { level: getBudgetVisualState(90).level, label: getBudgetVisualState(90).label },
    { level: 'warning', label: 'Almost there' }
  );
  assert.deepEqual(
    { level: getBudgetVisualState(91).level, label: getBudgetVisualState(91).label },
    { level: 'over', label: 'Over' }
  );
  assert.deepEqual(
    { level: getBudgetVisualState(120).level, label: getBudgetVisualState(120).label },
    { level: 'over', label: 'Over' }
  );
});

test('resolveSwPaths uses relative sw.js and scope for root and subpath deployments', () => {
  assert.deepEqual(resolveSwPaths('https://example.com/'), {
    probeUrl: 'https://example.com/sw.js',
    registerUrl: './sw.js',
    scope: './',
  });
  assert.deepEqual(resolveSwPaths('https://user.github.io/tally-expense-tracker/'), {
    probeUrl: 'https://user.github.io/tally-expense-tracker/sw.js',
    registerUrl: './sw.js',
    scope: './',
  });
  assert.deepEqual(
    resolveSwPaths('https://user.github.io/tally-expense-tracker/index.html?action=add-expense#top'),
    {
      probeUrl: 'https://user.github.io/tally-expense-tracker/sw.js',
      registerUrl: './sw.js',
      scope: './',
    }
  );
});

test('resolveFlagCode resolves supported currencies/countries and returns null for fallback chips', () => {
  assert.equal(resolveFlagCode('PKR', 'currency'), 'PK');
  assert.equal(resolveFlagCode('EUR', 'currency'), 'EU');
  assert.equal(resolveFlagCode('pk', 'country'), 'PK');
  assert.equal(resolveFlagCode('GENERIC', 'country'), null);
  assert.equal(resolveFlagCode('XOF', 'currency'), null);
});
