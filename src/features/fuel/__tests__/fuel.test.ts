import type { Transaction } from '@/features/expenses/types';
import { fuelByMonth, fuelVehicles, vehicleNames } from '../fuel';

function fill(id: string, overrides: Partial<Transaction>): Transaction {
  return {
    id,
    kind: 'expense',
    title: 'Petrol',
    amount: 0,
    category: 'petrol',
    date: '2026-12-01',
    note: '',
    accountId: null,
    toAccountId: null,
    recurringId: null,
    loanId: null,
    goalId: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

const bike = [
  fill('b1', { amount: 500, litres: 5, odometer: 10000, date: '2026-10-01', vehicle: 'Bike' }), // starts the count
  fill('b2', { amount: 400, litres: 4, odometer: 10200, date: '2026-10-15', vehicle: 'bike' }), // 200 km on 4 l
  fill('b3', { amount: 600, litres: 6, odometer: 10500, date: '2026-11-02', vehicle: 'Bike' }), // 300 km on 6 l
  fill('typo', { amount: 300, odometer: 1050, date: '2026-11-10', vehicle: 'Bike' }), // went backwards
];

describe('fuelVehicles', () => {
  it('works out km, mileage and cost per km by the full-tank method', () => {
    const [vehicle] = fuelVehicles(bike);
    expect(vehicle).toMatchObject({
      key: 'bike',
      name: 'Bike',
      km: 500,
      cost: 1000, // the fuel bought after the first reading
      costPerKm: 2,
      kmPerLitre: 50,
      lastKmPerLitre: 50,
      pricePerLitre: 100,
      skipped: 1,
    });
    expect(vehicle.fills.map((f) => [f.km, f.kmPerLitre, f.costPerKm])).toEqual([
      [null, null, null],
      [200, 50, 2],
      [300, 50, 2],
    ]);
  });

  it('keeps vehicles apart and puts the latest filled first', () => {
    const car = [
      fill('c1', { amount: 3000, litres: 30, odometer: 40000, date: '2026-11-20', vehicle: 'Car' }),
      fill('c2', { amount: 2000, litres: 20, odometer: 40300, date: '2026-12-05', vehicle: 'Car' }),
    ];
    const vehicles = fuelVehicles([...bike, ...car]);
    expect(vehicles.map((v) => [v.name, v.kmPerLitre, v.costPerKm])).toEqual([
      ['Car', 15, 6.67],
      ['Bike', 50, 2],
    ]);
  });

  it('ignores entries without a reading, other categories, and needs two readings for a rate', () => {
    const vehicles = fuelVehicles([
      fill('one', { amount: 500, odometer: 100 }),
      fill('none', { amount: 500 }),
      fill('food', { category: 'food', amount: 50, odometer: 200 }),
    ]);
    expect(vehicles).toHaveLength(1);
    expect(vehicles[0]).toMatchObject({ name: '', km: 0, costPerKm: null, kmPerLitre: null });
  });
});

describe('fuelByMonth and vehicleNames', () => {
  it('adds every petrol entry per month, readings or not', () => {
    const months = fuelByMonth([...bike, fill('cash', { amount: 250, date: '2026-12-03' })], '2026-12-24');
    expect(months.map((m) => [m.month, m.total])).toEqual([
      ['2026-07', 0],
      ['2026-08', 0],
      ['2026-09', 0],
      ['2026-10', 900],
      ['2026-11', 900],
      ['2026-12', 250],
    ]);
  });

  it('lists vehicle names once each, in their first spelling seen', () => {
    expect(
      vehicleNames([fill('a', { vehicle: 'Car' }), fill('b', { vehicle: 'car ' }), fill('c', { vehicle: 'Bike' })]),
    ).toEqual(['Car', 'Bike']);
  });
});
