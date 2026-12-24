# 52. Fuel log

Petrol is one of the biggest everyday costs, and the app already knows every litre's price: the BOBCARD SMS even marks it as fuel (lesson 40). What it did not know is how far that fuel went. Add the odometer reading at each fill and the app can say what a kilometre costs and how the vehicle's mileage is holding up.

## Three optional fields

A petrol entry can carry `odometer` (km), `litres` and `vehicle` ("Bike", "Car"). They are OPTIONAL and additive, and the service reads anything that is not a positive number or a name as `null`.

The form shows them (`fuel/components/FuelFields.tsx`) only for the **Petrol** category, with the vehicles used before as one-tap chips. Switching to another category drops the values on save. Vehicles are matched by `personKey`, and no vehicle means "your only vehicle".

## The full-tank method (`fuel/fuel.ts`, pure, tested)

For consecutive fills of one vehicle, ordered by date:

```
km driven     = this fill's odometer − the previous fill's
km per litre  = km driven / litres put in NOW   (refilling exactly what those km used)
cost per km   = this fill's amount / km driven
```

It assumes a full tank each time, which is why the form's hint says so. The first fill only starts the count.

Over a vehicle (`fuelVehicles`):
- km from the first reading to the last;
- the cost of the fills after the first: the fuel those km used;
- cost per km;
- km per litre over fills that have litres;
- the last fill's mileage;
- the average price per litre.

Choices worth knowing:
- **A reading lower than the one before is skipped, not trusted.** It is a typo or a new speedometer, and it would make negative kilometres. The screen counts the skips and asks you to check them.
- **Money is your share** (`spentAmount`), in case a fill was split with a friend (lesson 38).
- **`fuelByMonth`** adds EVERY petrol entry for the last six months, readings or not, so the chart shows what fuel cost even before you started noting the odometer.

`selectFuelVehicles`, `selectFuelByMonth(state, today)` and `selectVehicleNames` memoize them.

## The screen (`Fuel`, Settings › Money › Fuel log)

- Vehicle chips when there is more than one. The default is the vehicle filled most recently.
- The hero: "Car · Cost per km", **₹6.67 / km**, "over 300 km tracked". Without two readings it says how to start.
- Tiles for mileage (km/l) and the price per litre, and a sand note for skipped readings.
- The fuel spend of the last six months (`BarChart`, lesson 11).
- Every fill: date, "10,350 km · 4.5 l · +150 km · 33.3 km/l", amount. Each opens the entry, so a missing reading can be added to an old SMS entry.

## Testing

- `fuel.test.ts`: km, mileage and cost per km over three fills, a backwards reading skipped; two vehicles kept apart, the latest first; entries without readings and other categories ignored, one reading giving no rate; the six-month spend including entries without readings; vehicle names once each.
- `FuelScreen.test.tsx` (RNTL, real store): the latest vehicle's cost per km and mileage, then the other vehicle's after a tap; the form saves the reading, litres and a vehicle chosen from the chips.

## Self-test

1. Why divide the km by the litres of THIS fill, not the previous one?
2. Why is a lower odometer reading skipped instead of used?
3. Why does the monthly chart include petrol entries without a reading?
4. What goes wrong with the full-tank method if you fill only half a tank once?
