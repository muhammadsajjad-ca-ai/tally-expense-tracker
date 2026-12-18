import type { AppLanguage, FriendlyToast, MessageTone, ProfileGoal } from '../types';

export type MessageEvent =
  | 'first_entry'
  | 'income'
  | 'expense'
  | 'transfer'
  | 'near_budget'
  | 'over_budget'
  | 'streak'
  | 'budget_saved'
  | 'goal_saved'
  | 'goal_milestone';

export interface MessageContext {
  name?: string;
  amount?: string;
  account?: string;
  category?: string;
  percent?: number;
  streakDays?: number;
  goalName?: string;
  goal?: ProfileGoal;
}

const lastUsedIndex = new Map<string, number>();

export function getFirstName(fullName?: string): string {
  const cleaned = (fullName ?? '').trim();
  if (!cleaned) return '';
  return cleaned.split(/\s+/)[0].slice(0, 32);
}

function pickNonRepeating(key: string, items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  const prev = lastUsedIndex.get(key) ?? -1;
  let nextIdx = (prev + 1) % items.length;
  // Deterministic cycle avoids back-to-back repeats while staying predictable
  if (nextIdx === prev) nextIdx = (nextIdx + 1) % items.length;
  lastUsedIndex.set(key, nextIdx);
  return items[nextIdx];
}

export function resetMessageHistory(): void {
  lastUsedIndex.clear();
}

export function getGreeting(
  name: string | undefined,
  lang: AppLanguage,
  hour: number,
  streakDays = 0,
  goal: ProfileGoal = ''
): string {
  const first = getFirstName(name);
  const timeEn = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const timeUr = hour < 12 ? 'صبح بخیر' : hour < 17 ? 'دوپہر بخیر' : 'شام بخیر';

  if (lang === 'ur') {
    const base = first ? `${timeUr}، ${first}` : timeUr;
    if (streakDays >= 5) return `${base} — ${streakDays} دن کا تسلسل`;
    return base;
  }

  const base = first ? `${timeEn}, ${first}` : timeEn;
  if (streakDays >= 5) return `${base} — ${streakDays}-day streak`;
  if (goal === 'save_more') return `${base} · saving steadily`;
  return base;
}

function buildTemplates(
  event: MessageEvent,
  tone: MessageTone,
  lang: AppLanguage,
  ctx: MessageContext
): string[] {
  const n = getFirstName(ctx.name);
  const withNameEn = n ? `, ${n}` : '';
  const withNameUr = n ? `، ${n}` : '';
  const amt = ctx.amount ?? '';
  const acc = ctx.account ?? (lang === 'ur' ? 'اکاؤنٹ' : 'your account');
  const cat = ctx.category ?? (lang === 'ur' ? 'اس زمرے' : 'this category');
  const pct = Math.max(0, Math.round(ctx.percent ?? 0));
  const days = Math.max(2, ctx.streakDays ?? 2);
  const goal = ctx.goalName ?? (lang === 'ur' ? 'آپ کے ہدف' : 'your goal');

  if (tone === 'minimal') {
    if (lang === 'ur') {
      switch (event) {
        case 'first_entry': return ['پہلا اندراج محفوظ ہو گیا۔'];
        case 'income': return [`آمدنی درج ہوئی: +${amt}`];
        case 'expense': return [pct > 0 ? `خرچہ درج ہوا (${pct}% بجٹ)۔` : 'خرچہ محفوظ ہو گیا۔'];
        case 'transfer': return ['منتقلی محفوظ ہو گئی۔'];
        case 'near_budget': return [`${cat}: ${amt} باقی۔`];
        case 'over_budget': return [`${cat} بجٹ سے تجاوز کر گیا۔`];
        case 'streak': return [`${days} دن کا تسلسل۔`];
        case 'budget_saved': return ['بجٹ محفوظ ہو گیا۔'];
        case 'goal_saved': return ['ہدف محفوظ ہو گیا۔'];
        case 'goal_milestone': return [`${goal}: ${pct}% مکمل۔`];
      }
    }
    switch (event) {
      case 'first_entry': return ['First entry saved.'];
      case 'income': return [`Income logged: +${amt}`];
      case 'expense': return [pct > 0 ? `Logged (${pct}% of ${cat} budget).` : 'Expense logged.'];
      case 'transfer': return ['Transfer recorded.'];
      case 'near_budget': return [`${cat}: ${amt} remaining.`];
      case 'over_budget': return [`${cat} is over budget.`];
      case 'streak': return [`${days}-day streak.`];
      case 'budget_saved': return ['Budget saved.'];
      case 'goal_saved': return ['Goal saved.'];
      case 'goal_milestone': return [`${goal}: ${pct}% reached.`];
    }
  }

  if (lang === 'ur') {
    if (tone === 'motivating') {
      switch (event) {
        case 'first_entry': return [
          `شاباش${withNameUr}! آپ کا پہلا اندراج محفوظ ہو گیا۔`,
          `زبردست آغاز${withNameUr}! سفر شروع ہو گیا۔`,
        ];
        case 'income': return [
          `شاندار${withNameUr}! +${amt} آپ کے ${acc} میں آ گئے۔`,
          `آگے بڑھتے رہیں${withNameUr}! +${amt} شامل ہو گئے۔`,
        ];
        case 'expense': return pct > 0
          ? [
              `اندراج مکمل! ${cat} بجٹ کا ${pct}% استعمال ہوا ہے۔`,
              `بہت خوب${withNameUr}، ہر اندراج واضح تصویر دیتا ہے (${pct}%)۔`,
            ]
          : [
              `درج ہو گیا${withNameUr}! یہی مستقل مزاجی فرق ڈالتی ہے۔`,
              `اچھی عادت! آپ کا حساب تازہ ہے${withNameUr}۔`,
            ];
        case 'transfer': return [
          `بہترین قدم${withNameUr}! ${acc} سے منتقلی درج ہو گئی۔`,
          `صفائی سے درج ہوا! آپ کی رقم ترتیب میں ہے${withNameUr}۔`,
        ];
        case 'near_budget': return [
          `متوجہ رہیں${withNameUr}: ${cat} میں صرف ${amt} باقی ہیں۔`,
          `اچھی رفتار${withNameUr}! ${cat} میں ${amt} بچے ہیں۔`,
        ];
        case 'over_budget': return [
          `${cat} تھوڑا اوپر گیا ہے۔ پریشانی کی بات نہیں، دوبارہ ترتیب دے سکتے ہیں۔`,
          `کبھی کبھار ایسا ہوتا ہے${withNameUr}، آپ کسی بھی وقت بجٹ ایڈجسٹ کر سکتے ہیں۔`,
        ];
        case 'streak': return [
          `لگاتار ${days} دن${withNameUr}! ایسے ہی جاری رکھیں۔`,
          `زبردست تسلسل! ${days} دن مکمل ہو گئے${withNameUr}۔`,
        ];
        case 'budget_saved': return [
          `شاندار${withNameUr}! نیا بجٹ تیار ہے۔`,
          `مضبوط منصوبہ بندی! بجٹ محفوظ ہو گیا۔`,
        ];
        case 'goal_saved': return [
          `بہترین ہدف${withNameUr}! ایک ایک قدم کر کے پہنچ جائیں گے۔`,
          `ہدف طے ہو گیا! اب آگے بڑھنے کا وقت ہے۔`,
        ];
        case 'goal_milestone': return [
          `مبارک ہو${withNameUr}! ${goal} کا ${pct}% مکمل ہو گیا۔`,
          `واہ! آپ ${goal} کے ${pct}% قریب پہنچ چکے ہیں۔`,
        ];
      }
    }

    // Urdu friendly
    switch (event) {
      case 'first_entry': return [
        `خوش آمدید${withNameUr}! آپ کا پہلا اندراج محفوظ ہو گیا۔`,
        `اچھی شروعات${withNameUr}! اب حساب رکھنا آسان ہے۔`,
      ];
      case 'income': return [
        `بہت اچھے${withNameUr}! +${amt} ابھی ${acc} میں شامل ہوئے۔`,
        `خوشی کی بات${withNameUr}! +${amt} درج کر دیے گئے۔`,
      ];
      case 'expense': return pct > 0
        ? [
            `درج ہو گیا۔ یہ ${cat} بجٹ کا ${pct}% ہے۔`,
            `محفوظ ہو گیا${withNameUr}! ${cat} بجٹ اب ${pct}% پر ہے۔`,
          ]
        : [
            `محفوظ ہو گیا${withNameUr}! آپ کا حساب تازہ ہے۔`,
            `درج کر لیا گیا۔ شکریہ${withNameUr}!`,
          ];
      case 'transfer': return [
        `منتقلی محفوظ ہو گئی${withNameUr}۔`,
        `درج ہو گیا — ${acc} کا بیلنس اپ ڈیٹ ہے${withNameUr}۔`,
      ];
      case 'near_budget': return [
        `اطلاع${withNameUr}: اس ماہ ${cat} میں ${amt} باقی ہیں۔`,
        `${cat} میں اب ${amt} باقی ہیں${withNameUr}۔`,
      ];
      case 'over_budget': return [
        `${cat} تھوڑا تجاوز کر گیا۔ کوئی بات نہیں، آپ کسی بھی وقت ایڈجسٹ کر سکتے ہیں۔`,
        `پریشان نہ ہوں${withNameUr}، ${cat} کا بجٹ آسانی سے بدلا جا سکتا ہے۔`,
      ];
      case 'streak': return [
        `لگاتار ${days} دن ہو گئے${withNameUr}۔ جاری رکھیں!`,
        `زبردست! یہ آپ کا مسلسل ${days} واں دن ہے${withNameUr}۔`,
      ];
      case 'budget_saved': return [
        `بجٹ محفوظ ہو گیا${withNameUr}۔`,
        `اچھا فیصلہ! آپ کا بجٹ اپ ڈیٹ ہے${withNameUr}۔`,
      ];
      case 'goal_saved': return [
        `ہدف محفوظ ہو گیا${withNameUr}۔`,
        `بہت اچھا قدم! بچت کا ہدف تیار ہے۔`,
      ];
      case 'goal_milestone': return [
        `آپ ${goal} کے ${pct}% راستے تک پہنچ چکے ہیں۔ بہت خوب!`,
        `مبارک${withNameUr}! ${goal} اب ${pct}% مکمل ہے۔`,
      ];
    }
  }

  // English motivating
  if (tone === 'motivating') {
    switch (event) {
      case 'first_entry': return [
        `You're off to a strong start${withNameEn}! First entry is in.`,
        `Momentum unlocked${withNameEn}! Your ledger begins today.`,
      ];
      case 'income': return [
        `Big win${withNameEn}! +${amt} just landed in ${acc}.`,
        `Fuel in the tank${withNameEn}! +${amt} added to ${acc}.`,
      ];
      case 'expense': return pct > 0
        ? [
            `Solid habit${withNameEn}! That's ${pct}% of your ${cat} budget.`,
            `Clarity wins. ${cat} is now at ${pct}% this month.`,
          ]
        : [
            `Logged and crystal clear${withNameEn}! Keep that rhythm.`,
            `Nice consistency${withNameEn} — every quick entry adds up.`,
          ];
      case 'transfer': return [
        `Smart move${withNameEn}! Transfer from ${acc} is tracked.`,
        `Cleanly organized. Your balances are right on point.`,
      ];
      case 'near_budget': return [
        `Heads up${withNameEn}: ${amt} left in ${cat} — steady finish ahead.`,
        `Almost at your target${withNameEn}: ${amt} remaining in ${cat}.`,
      ];
      case 'over_budget': return [
        `${cat} nudged over. Zero guilt — reset and adjust anytime.`,
        `Real life happens${withNameEn}. Tweak ${cat} whenever you need.`,
      ];
      case 'streak': return [
        `That's ${days} days in a row${withNameEn}! Keep the streak rolling.`,
        `${days} straight days of clarity${withNameEn}. Unstoppable!`,
      ];
      case 'budget_saved': return [
        `Plan locked in${withNameEn}! Your budget is ready to guide you.`,
        `Strong move${withNameEn} — your budget is updated.`,
      ];
      case 'goal_saved': return [
        `Goal set${withNameEn}! Small steady deposits get you there.`,
        `Love the focus${withNameEn}. Your savings goal is live.`,
      ];
      case 'goal_milestone': return [
        `You're ${pct}% of the way to ${goal}${withNameEn}. Keep going!`,
        `Milestone hit! ${goal} is now ${pct}% funded.`,
      ];
    }
  }

  // English friendly (default)
  switch (event) {
    case 'first_entry': return [
      `Welcome${withNameEn}! Your first entry is in.`,
      `Glad you're here${withNameEn} — your first record is saved.`,
    ];
    case 'income': return [
      `Nice one${withNameEn}! +${amt} just landed in ${acc}.`,
      `Good news${withNameEn}! +${amt} added to ${acc}.`,
      `In the books${withNameEn} — +${amt} is now in ${acc}.`,
    ];
    case 'expense': return pct > 0
      ? [
          `Logged. That's ${pct}% of your ${cat} budget so far.`,
          `Got it${withNameEn} — ${cat} is at ${pct}% for this month.`,
          `All saved. ${cat} budget is ${pct}% used.`,
        ]
      : [
          `Logged in a snap${withNameEn}.`,
          `Saved — your ledger is up to date.`,
          `Got it${withNameEn}. Everything's counted.`,
        ];
    case 'transfer': return [
      `Transfer saved — balances stay accurate${withNameEn}.`,
      `Moved cleanly. No double-counting here.`,
    ];
    case 'near_budget': return [
      `Heads up${withNameEn}: only ${amt} left in ${cat} this month.`,
      `Gentle note${withNameEn}: ${cat} has ${amt} left this month.`,
    ];
    case 'over_budget': return [
      `${cat} went a little over. No stress, you can adjust it anytime.`,
      `${cat} is slightly above plan — totally okay, tweak it anytime.`,
    ];
    case 'streak': return [
      `That's ${days} days in a row${withNameEn}. Keep it going!`,
      `${days} days straight${withNameEn} — nice steady habit.`,
    ];
    case 'budget_saved': return [
      `Budget saved${withNameEn}.`,
      `Updated — your plan is ready.`,
    ];
    case 'goal_saved': return [
      `Goal saved${withNameEn}. Rooted for you!`,
      `Nice plan — your savings goal is ready.`,
    ];
    case 'goal_milestone': return [
      `You're ${pct}% of the way to ${goal}. Well done!`,
      `Milestone reached${withNameEn}! ${goal} is ${pct}% complete.`,
    ];
  }
}

export function buildPersonalMessage(
  event: MessageEvent,
  lang: AppLanguage,
  tone: MessageTone,
  enabled: boolean,
  ctx: MessageContext
): FriendlyToast | null {
  if (!enabled) return null;
  const templates = buildTemplates(event, tone, lang, ctx);
  const message = pickNonRepeating(`${event}_${tone}_${lang}`, templates);
  if (!message) return null;

  const kindMap: Record<MessageEvent, FriendlyToast['kind']> = {
    first_entry: 'milestone',
    income: 'income',
    expense: 'expense',
    transfer: 'transfer',
    near_budget: 'warning',
    over_budget: 'warning',
    streak: 'milestone',
    budget_saved: 'info',
    goal_saved: 'info',
    goal_milestone: 'milestone',
  };

  return { message, kind: kindMap[event] };
}
