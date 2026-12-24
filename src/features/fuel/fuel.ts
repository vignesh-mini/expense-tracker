/**
 * The fuel log (lesson 52), PURE: petrol entries in, mileage and cost per km
 * out. Tested in __tests__/fuel.test.ts.
 *
 * A petrol entry may carry three OPTIONAL fields: the odometer reading at the
 * fill, the litres, and the vehicle ("Bike", "Car"; matched by personKey, empty
 * = your only vehicle). From consecutive fills of one vehicle, the FULL-TANK
 * method:
 *
 *   km driven      = this fill's odometer − the previous fill's
 *   km per litre   = km driven / litres put in now (refilling what the km used)
 *   cost per km    = this fill's amount / km driven
 *
 * So the first fill of a vehicle only starts the count. A reading lower than
 * the previous one (a typo, a new speedometer) is skipped, not trusted. Entries
 * without a reading still count in the monthly fuel spend.
 */
import type { Transaction } from '@/features/expenses/types';
import { personKey, spentAmount } from '@/features/splits/split';
import { shiftMonth } from '@/utils/format';
import { round2, sumMoney } from '@/utils/money';

export const FUEL_CATEGORY = 'petrol';
/** How many months the spend chart shows. */
export const FUEL_MONTHS = 6;

export function isFuel(item: Transaction): boolean {
  return item.kind === 'expense' && item.category === FUEL_CATEGORY;
}

export interface FuelFill {
  transaction: Transaction;
  odometer: number;
  litres: number | null;
  /** since the previous fill; null for the first */
  km: number | null;
  kmPerLitre: number | null;
  costPerKm: number | null;
}

export interface VehicleSummary {
  key: string;
  /** the latest spelling, "" for entries without a vehicle */
  name: string;
  fills: FuelFill[];
  /** km between the first and last reading */
  km: number;
  /** what the fills after the first cost: the fuel those km used */
  cost: number;
  costPerKm: number | null;
  /** km / litres over fills that have litres; null without any */
  kmPerLitre: number | null;
  lastKmPerLitre: number | null;
  /** average price paid per litre, over fills with litres */
  pricePerLitre: number | null;
  /** readings skipped because they went backwards */
  skipped: number;
}

/** One vehicle's fills in order and what they add up to. */
function summarize(key: string, entries: Transaction[]): VehicleSummary {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date) || (a.odometer ?? 0) - (b.odometer ?? 0));
  const fills: FuelFill[] = [];
  let skipped = 0;
  let name = '';
  for (const item of sorted) {
    name = item.vehicle?.trim() ?? name;
    const odometer = item.odometer ?? 0;
    const previous = fills.at(-1);
    if (previous && odometer <= previous.odometer) {
      skipped += 1;
      continue;
    }
    const km = previous ? odometer - previous.odometer : null;
    const litres = item.litres ?? null;
    fills.push({
      transaction: item,
      odometer,
      litres,
      km,
      kmPerLitre: km !== null && litres ? round2(km / litres) : null,
      costPerKm: km !== null ? round2(spentAmount(item) / km) : null,
    });
  }
  const counted = fills.slice(1); // the fuel bought after the first reading
  const km = fills.length > 1 ? fills[fills.length - 1].odometer - fills[0].odometer : 0;
  const cost = sumMoney(counted.map((fill) => spentAmount(fill.transaction)));
  const withLitres = counted.filter((fill) => fill.litres && fill.km);
  const litres = withLitres.reduce((sum, fill) => sum + (fill.litres ?? 0), 0);
  const allLitres = fills.filter((fill) => fill.litres);
  const paid = sumMoney(allLitres.map((fill) => spentAmount(fill.transaction)));
  const bought = allLitres.reduce((sum, fill) => sum + (fill.litres ?? 0), 0);
  return {
    key,
    name,
    fills,
    km,
    cost,
    costPerKm: km > 0 ? round2(cost / km) : null,
    kmPerLitre: litres > 0 ? round2(withLitres.reduce((sum, fill) => sum + (fill.km ?? 0), 0) / litres) : null,
    lastKmPerLitre: fills.at(-1)?.kmPerLitre ?? null,
    pricePerLitre: bought > 0 ? round2(paid / bought) : null,
    skipped,
  };
}

/** Every vehicle with at least one reading, the one filled most recently first. */
export function fuelVehicles(transactions: readonly Transaction[]): VehicleSummary[] {
  const groups = new Map<string, Transaction[]>();
  for (const item of transactions) {
    if (!isFuel(item) || !item.odometer || item.odometer <= 0) continue;
    const key = personKey(item.vehicle ?? '');
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()]
    .map(([key, entries]) => summarize(key, entries))
    .sort((a, b) => (b.fills.at(-1)?.transaction.date ?? '').localeCompare(a.fills.at(-1)?.transaction.date ?? ''));
}

/** Fuel spend per month for the last FUEL_MONTHS, every petrol entry, at your share. */
export function fuelByMonth(transactions: readonly Transaction[], today: string): { month: string; total: number }[] {
  const months = Array.from({ length: FUEL_MONTHS }, (_, i) => shiftMonth(today.slice(0, 7), i - (FUEL_MONTHS - 1)));
  return months.map((month) => ({
    month,
    total: sumMoney(transactions.filter((item) => isFuel(item) && item.date.startsWith(month)).map(spentAmount)),
  }));
}

/** Vehicle names used before, for the form's chips: latest spelling, most recent first. */
export function vehicleNames(transactions: readonly Transaction[]): string[] {
  const seen = new Map<string, string>();
  for (const item of transactions) {
    const name = item.vehicle?.trim();
    if (name && !seen.has(personKey(name))) seen.set(personKey(name), name);
  }
  return [...seen.values()];
}
