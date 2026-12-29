import { RepaymentMethod } from '../generated/prisma/enums';
import { generateRepaymentSchedule } from './repayment-schedule';

const base = {
  amount: 1_000_000,
  interestRatePercentPerMonth: 5,
  termInMonths: 4,
  termStartDate: new Date('2026-01-10T00:00:00.000Z'),
  paymentDayOfMonth: 10,
};

describe('generateRepaymentSchedule', () => {
  it('matches the signed Annex A schedule (4,000,000 · 6 months · 5%)', () => {
    const result = generateRepaymentSchedule({
      amount: 4_000_000,
      interestRatePercentPerMonth: 5,
      termInMonths: 6,
      termStartDate: new Date('2026-11-02T00:00:00.000Z'),
      paymentDayOfMonth: 2,
      method: RepaymentMethod.DECLINING_BALANCE,
    });

    expect(
      result.schedule.map(({ openingBalance, principal, interest, amount }) => [
        openingBalance,
        principal,
        interest,
        amount,
      ]),
    ).toEqual([
      [4_000_000, 588_070, 200_000, 788_070],
      [3_411_930, 617_473, 170_597, 788_070],
      [2_794_457, 648_347, 139_723, 788_070],
      [2_146_110, 680_764, 107_306, 788_070],
      [1_465_346, 714_803, 73_267, 788_070],
      [750_543, 750_543, 37_527, 788_070],
    ]);
    expect(result.totalInterest).toBe(728_420);
    expect(result.totalPayable).toBe(4_728_420);
    expect(result.schedule.map((row) => row.dueDate)).toEqual([
      '2026-12-02',
      '2027-01-02',
      '2027-02-02',
      '2027-03-02',
      '2027-04-02',
      '2027-05-02',
    ]);
  });

  it('repays exactly the principal, with equal installments, on longer terms', () => {
    const result = generateRepaymentSchedule({
      ...base,
      amount: 7_350_000,
      interestRatePercentPerMonth: 3.5,
      termInMonths: 36,
      method: RepaymentMethod.DECLINING_BALANCE,
    });

    const amounts = result.schedule.map((row) => row.amount);
    expect(result.schedule.reduce((s, r) => s + r.principal, 0)).toBe(
      7_350_000,
    );
    // Rounding can only nudge the last installment by a few francs.
    expect(new Set(amounts.slice(0, -1)).size).toBe(1);
    expect(Math.abs(amounts[35] - amounts[0])).toBeLessThanOrEqual(36);
    expect(result.schedule.every((row) => row.interest >= 0)).toBe(true);
  });

  it('splits the principal evenly when the rate is zero', () => {
    const result = generateRepaymentSchedule({
      ...base,
      interestRatePercentPerMonth: 0,
      method: RepaymentMethod.DECLINING_BALANCE,
    });

    expect(result.schedule.map((row) => row.amount)).toEqual([
      250_000, 250_000, 250_000, 250_000,
    ]);
    expect(result.totalInterest).toBe(0);
  });

  it('builds the same loan as a bullet (200,000 interest)', () => {
    const result = generateRepaymentSchedule({
      ...base,
      method: RepaymentMethod.BULLET,
    });

    expect(result.schedule.map((row) => row.principal)).toEqual([
      0, 0, 0, 1_000_000,
    ]);
    expect(result.schedule.every((row) => row.interest === 50_000)).toBe(true);
    expect(result.totalInterest).toBe(200_000);
    expect(result.totalPayable).toBe(1_200_000);
  });

  it('clamps the payment day to short months', () => {
    const result = generateRepaymentSchedule({
      ...base,
      termStartDate: new Date('2026-01-31T00:00:00.000Z'),
      paymentDayOfMonth: 31,
      method: RepaymentMethod.DECLINING_BALANCE,
    });

    expect(result.schedule[0].dueDate).toBe('2026-02-28');
    expect(result.schedule[1].dueDate).toBe('2026-03-31');
  });

  it('rejects invalid input', () => {
    expect(() =>
      generateRepaymentSchedule({
        ...base,
        termInMonths: 0,
        method: RepaymentMethod.DECLINING_BALANCE,
      }),
    ).toThrow();
  });
});
