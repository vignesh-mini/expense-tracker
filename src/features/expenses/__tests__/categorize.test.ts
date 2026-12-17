import { guessCategory } from '../categorize';

describe('guessCategory', () => {
  it.each([
    ['Small onion', 'vegetables'],
    ['Nonveg (chicken 1kg)', 'nonveg'],
    ['Fish 500g', 'nonveg'],
    ['Hotel tiffin', 'food'],
    ['Petrol bunk', 'petrol'],
    ['Parking', 'transport'],
    ['Gold loan', 'loan'],
    ['Tablet', 'health'],
    ['Fruits', 'fruits'],
    ['Monthly SIP', 'investment'],
    ['Chit payment', 'savings'],
    ['Vethala paaku', 'other'],
  ])('maps "%s" to %s', (title, expected) => {
    expect(guessCategory(title)).toBe(expected);
  });

  it('prefers a custom category whose name appears in the title', () => {
    expect(guessCategory('Baby care powder', [{ id: 'custom-1', label: 'Baby care' }])).toBe('custom-1');
  });

  it('pads short words so "tea" does not match "steam"', () => {
    expect(guessCategory('Steam iron')).not.toBe('food');
  });
});
