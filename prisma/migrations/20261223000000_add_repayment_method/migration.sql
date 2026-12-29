-- Adds the interest/repayment method chosen by the loan officer at creation.
-- Every existing loan becomes BULLET via the column default, so the current
-- book is unaffected; DECLINING_BALANCE applies only to loans created with it.

CREATE TYPE "RepaymentMethod" AS ENUM ('BULLET', 'DECLINING_BALANCE');

ALTER TABLE "Loan" ADD COLUMN "repaymentMethod" "RepaymentMethod" NOT NULL DEFAULT 'BULLET';
