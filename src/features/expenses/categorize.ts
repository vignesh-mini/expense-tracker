/**
 * A keyword classifier: given an expense title, guess its category.
 *
 * This is the simplest "machine learning" there is: a list of rules, first
 * match wins. It is wrong sometimes (that is what the preview and the edit
 * screen are for) and right often enough to save a hundred taps on import.
 *
 * Order matters. "Small onion" must hit `vegetables` before `groceries`
 * ("onion" is in both worlds), "Chicken 1kg" must hit `nonveg` before
 * `food` (raw meat is shopping, a hotel chicken dish is eating out), and
 * "Petrol" must hit `petrol` before `transport` ever gets a look, or the
 * more general rule swallows the specific one.
 */
import type { BuiltInCategory, ExpenseCategory } from './types';

/** A user-defined category the classifier should also recognise by name. */
export interface CategoryHint {
  id: ExpenseCategory;
  label: string;
}

// Short words are padded with spaces so "tea" does not match "steam".
const RULES: readonly (readonly [BuiltInCategory, readonly string[]])[] = [
  // Fruits before vegetables: "fruit" is the only word that used to cover both.
  [
    'fruits',
    [
      'fruit',
      'pazham',
      'banana',
      'apple',
      'orange',
      'mango',
      'grape',
      'papaya',
      'guava',
      'pomegranate',
      'watermelon',
      'sapota',
      'pineapple',
    ],
  ],
  [
    'vegetables',
    [
      'veggie',
      'vegetable',
      'keerai',
      'kizhangu',
      'onion',
      'tomato',
      'potato',
      'carrot',
      'beans',
      'brinjal',
      'drumstick',
      'kaai',
      'kai ',
    ],
  ],
  // Non-veg before groceries: "chicken 1kg" is a meat purchase, not a general grocery.
  [
    'nonveg',
    ['nonveg', 'non veg', 'non-veg', 'chicken', 'mutton', 'goat', 'fish', 'prawn', 'crab', 'beef', 'pork', 'meat'],
  ],
  [
    'groceries',
    [
      'grocer',
      'milk',
      'egg',
      'oil',
      'ghee',
      'coconut',
      'rice',
      'dal',
      'zepto',
      'blinkit',
      'instamart',
      'sugar',
      'flour',
      'atta',
      'curd',
      'bread',
    ],
  ],
  [
    'food',
    [
      'snack',
      'hotel',
      'tiffin',
      'restaurant',
      'swiggy',
      'zomato',
      ' tea ',
      'coffee',
      'biryani',
      'poori',
      'dosa',
      'lunch',
      'dinner',
      'breakfast',
      'juice',
      'bakery',
      'canteen',
      'pizza',
      'burger',
    ],
  ],
  // Debt words sit above bills: "loan" and "emi" used to land in bills.
  ['loan', ['loan', ' emi', 'kadan', 'instalment', 'installment', 'repay']],
  // Fuel words moved here from `transport`; the rule must stay above it.
  ['petrol', ['petrol', 'diesel', 'fuel', 'bunk']],
  [
    'transport',
    ['parking', ' bus ', 'train', ' auto ', ' cab ', 'uber', 'ola ', 'metro', 'toll', 'bike service', 'ticket'],
  ],
  [
    'bills',
    [
      'recharge',
      // Lesson 40: telecom payees as banks print them in UPI SMS ("to Jio.RRN ...").
      ' jio ',
      'airtel',
      'bsnl',
      'data ',
      'minutes',
      'bill',
      'emi',
      'loan',
      'rent',
      'electricity',
      ' eb ',
      'water',
      ' gas ',
      'wifi',
      'broadband',
      'subscription',
      'insurance',
      'tax',
    ],
  ],
  // (income titles are not classified: the notes importer only imports spending)
  ['health', ['hospital', 'doctor', 'tablet', 'medicine', 'pharmacy', 'clinic', 'scan', ' lab ', 'dental']],
  ['entertainment', ['movie', 'cinema', 'netflix', 'game', 'spotify', 'hotstar', 'prime', 'theatre']],
  [
    'shopping',
    [
      'dress',
      'shirt',
      'saree',
      'shoe',
      'amazon',
      'flipkart',
      'curtain',
      'chalk',
      'stationery',
      'toy',
      'gift',
      'cloth',
      'bag ',
    ],
  ],
  // Investment before savings: SIP / mutual fund / gold scheme used to be "savings".
  // "share" is deliberately absent: in Tamil Nadu a "share auto" is transport.
  [
    'investment',
    [
      'invest',
      ' sip ',
      'mutual fund',
      'stocks',
      'zerodha',
      'groww',
      'gold scheme',
      ' ppf',
      ' nps',
      'crypto',
      'bitcoin',
      ' etf',
      'equity',
      'demat',
    ],
  ],
  ['savings', ['saving', 'deposit', 'chit', ' rd ', ' fd ']],
];

export function guessCategory(title: string, custom: CategoryHint[] = []): ExpenseCategory {
  const haystack = ` ${title.toLowerCase()} `;
  // The user's own categories win: they are the most specific signal we have.
  for (const hint of custom) {
    if (haystack.includes(hint.label.toLowerCase())) return hint.id;
  }
  for (const [category, keywords] of RULES) {
    if (keywords.some((keyword) => haystack.includes(keyword))) return category;
  }
  return 'other';
}
