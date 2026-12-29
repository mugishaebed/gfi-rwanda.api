import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  COLLATERAL_TYPE_OTHER_SECURITIES,
  CreateLoanDto,
} from './create-loan.dto';

/** Errors on collateralEstimatedValue only; other fields are not under test. */
async function collateralValueErrors(
  collateralType: string,
  collateralEstimatedValue: unknown,
) {
  const dto = plainToInstance(CreateLoanDto, {
    collateralType,
    collateralEstimatedValue,
  });
  const errors = await validate(dto);
  return errors.filter(
    (error) => error.property === 'collateralEstimatedValue',
  );
}

describe('CreateLoanDto collateralEstimatedValue', () => {
  it('accepts 0 for other securities offered by the bank', async () => {
    await expect(
      collateralValueErrors(COLLATERAL_TYPE_OTHER_SECURITIES, 0),
    ).resolves.toHaveLength(0);
  });

  it('accepts 0 sent as a form string', async () => {
    await expect(
      collateralValueErrors(COLLATERAL_TYPE_OTHER_SECURITIES, '0'),
    ).resolves.toHaveLength(0);
  });

  it('rejects 0 for any other collateral type', async () => {
    await expect(collateralValueErrors('Land', 0)).resolves.toHaveLength(1);
  });

  it('accepts a positive value for any type', async () => {
    await expect(
      collateralValueErrors('Land', 4_500_000),
    ).resolves.toHaveLength(0);
  });

  it('rejects a negative value, even for other securities', async () => {
    await expect(
      collateralValueErrors(COLLATERAL_TYPE_OTHER_SECURITIES, -1),
    ).resolves.toHaveLength(1);
  });
});
