import { RepaymentMethod } from '../generated/prisma/enums';

export interface GeneratedScheduleItem {
  installmentNo: number;
  /** ISO date (YYYY-MM-DD). */
  dueDate: string;
  /** Principal still owed at the start of the period. */
  openingBalance: number;
  principal: number;
  interest: number;
  /** principal + interest — the installment due. */
  amount: number;
}

export interface GeneratedSchedule {
  method: RepaymentMethod;
  schedule: GeneratedScheduleItem[];
  totalPrincipal: number;
  totalInterest: number;
  totalPayable: number;
}

export interface GenerateScheduleInput {
  method: RepaymentMethod;
  /** Principal the schedule is built on (approved, or disbursed once known). */
  amount: number;
  interestRatePercentPerMonth: number;
  termInMonths: number;
  /** First installment falls in the month after this date. */
  termStartDate: Date;
  /** Day of month each installment is due (clamped to short months). */
  paymentDayOfMonth: number;
}

/** Whole RWF, matching LoansService.roundCurrencyAmount. */
const round = (amount: number) => Math.round(amount);

/**
 * Due date of installment `offset` (1-based): `offset` months after the term
 * start, on the payment day, clamped to the last day of short months.
 */
function dueDateFor(start: Date, offset: number, paymentDayOfMonth: number) {
  const monthIndex = start.getUTCMonth() + offset;
  const year = start.getUTCFullYear() + Math.floor(monthIndex / 12);
  const month = ((monthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(Math.max(paymentDayOfMonth, 1), lastDay);
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

/**
 * Fixed monthly installment that repays `principal` over `termInMonths` with
 * interest on the declining balance (annuity formula), unrounded:
 *
 *   P × r(1 + r)^n / ((1 + r)^n − 1)
 *
 * RWF 4,000,000 · 6 months · 5%/month → 788,069.87…
 */
export function equalInstallment(
  principal: number,
  monthlyRate: number,
  termInMonths: number,
) {
  if (monthlyRate === 0) return principal / termInMonths;
  const growth = (1 + monthlyRate) ** termInMonths;
  return (principal * monthlyRate * growth) / (growth - 1);
}

/**
 * Generates a loan's repayment schedule.
 *
 * - DECLINING_BALANCE: equal installments (annuity). Every installment is the
 *   same whole-RWF amount; interest is charged on the balance still owed, so
 *   its share falls each month and the principal share grows. Principal is
 *   the unrounded schedule's principal rounded to whole RWF (as a spreadsheet
 *   shows it), interest is the installment minus that principal, and the last
 *   installment repays whatever principal remains.
 * - BULLET: interest on the full principal every month and the whole principal
 *   on the final installment.
 *
 * Example: RWF 4,000,000 · 6 months · 5%/month → declining balance is
 * 6 × 788,070 (728,420 interest), bullet 1,200,000 interest.
 */
export function generateRepaymentSchedule(
  input: GenerateScheduleInput,
): GeneratedSchedule {
  const { method, amount, interestRatePercentPerMonth, termInMonths } = input;

  if (!(amount > 0)) throw new Error('amount must be greater than 0');
  if (!Number.isInteger(termInMonths) || termInMonths < 1) {
    throw new Error('termInMonths must be a whole number of at least 1');
  }
  if (!(interestRatePercentPerMonth >= 0)) {
    throw new Error('interestRatePercentPerMonth cannot be negative');
  }

  const principalTotal = round(amount);
  const rate = interestRatePercentPerMonth / 100;
  const exactInstallment = equalInstallment(principalTotal, rate, termInMonths);
  const installment = round(exactInstallment);

  const schedule: GeneratedScheduleItem[] = [];
  let balance = principalTotal;
  // Unrounded balance of the annuity, so rounding never compounds.
  let exactBalance = principalTotal;

  for (let i = 1; i <= termInMonths; i++) {
    const isLast = i === termInMonths;
    let principal: number;
    let interest: number;

    if (method === RepaymentMethod.DECLINING_BALANCE) {
      const exactPrincipal = exactInstallment - exactBalance * rate;
      principal = isLast ? balance : Math.min(round(exactPrincipal), balance);
      interest = Math.max(installment - principal, 0);
      exactBalance -= exactPrincipal;
    } else {
      principal = isLast ? balance : 0;
      interest = round(balance * rate);
    }

    schedule.push({
      installmentNo: i,
      dueDate: dueDateFor(input.termStartDate, i, input.paymentDayOfMonth),
      openingBalance: balance,
      principal,
      interest,
      amount: principal + interest,
    });

    balance -= principal;
  }

  const totalInterest = schedule.reduce((sum, row) => sum + row.interest, 0);

  return {
    method,
    schedule,
    totalPrincipal: principalTotal,
    totalInterest,
    totalPayable: principalTotal + totalInterest,
  };
}
