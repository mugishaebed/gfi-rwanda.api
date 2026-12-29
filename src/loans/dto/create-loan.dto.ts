import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  Allow,
  IsArray,
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  Validate,
  ValidateNested,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { LoanSector, RepaymentMethod } from '../../generated/prisma/enums';
import {
  ParseDate,
  ParseJson,
  ParseJsonObjectOf,
  ParseNumber,
  ParseStringArray,
} from '../../common/dto-transforms';

/** The one collateral type that may be recorded with no estimated value. */
export const COLLATERAL_TYPE_OTHER_SECURITIES =
  'Other securities offered by the bank';

/**
 * Collateral must have a positive estimated value, except "Other securities
 * offered by the bank", which may be 0.
 */
@ValidatorConstraint({ name: 'collateralValueForType' })
class CollateralValueForType implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments) {
    const { collateralType } = args.object as { collateralType?: unknown };
    if (typeof value !== 'number') return true; // @IsNumber reports this
    return (
      value > 0 ||
      (value === 0 && collateralType === COLLATERAL_TYPE_OTHER_SECURITIES)
    );
  }

  defaultMessage() {
    return `collateralEstimatedValue must be greater than 0, unless collateralType is "${COLLATERAL_TYPE_OTHER_SECURITIES}"`;
  }
}

class RepaymentScheduleItemDto {
  @ApiProperty({
    example: 1,
    description: 'Installment sequence number starting at 1.',
  })
  @IsInt()
  @Min(1)
  installmentNo!: number;

  @ApiProperty({
    example: '2026-06-05',
    description: 'Installment due date in ISO date format (YYYY-MM-DD).',
  })
  @IsString()
  @IsNotEmpty()
  dueDate!: string;

  @ApiProperty({
    example: 100000,
    description: 'Installment amount due on the given due date.',
  })
  @ParseNumber()
  @IsNumber()
  @Min(0.01)
  amount!: number;

  // Breakdown columns present on generated (declining balance) schedules.
  @ApiPropertyOptional({ example: 1000000 })
  @IsOptional()
  @ParseNumber()
  @IsNumber()
  openingBalance?: number;

  @ApiPropertyOptional({ example: 250000 })
  @IsOptional()
  @ParseNumber()
  @IsNumber()
  principal?: number;

  @ApiPropertyOptional({ example: 50000 })
  @IsOptional()
  @ParseNumber()
  @IsNumber()
  interest?: number;
}

class RepaymentTermsDto {
  @ApiProperty({
    example: 'RWF',
    description: 'Repayment currency.',
  })
  @IsString()
  @IsNotEmpty()
  currency!: string;

  @ApiProperty({
    example: 6,
    description: 'Total number of installments.',
  })
  @ParseNumber()
  @IsInt()
  @Min(1)
  installmentsCount!: number;

  @ApiProperty({
    example: 100000,
    description: 'Expected amount per installment.',
  })
  @ParseNumber()
  @IsNumber()
  @Min(0.01)
  amountPerInstallment!: number;

  @ApiProperty({
    example: 6,
    description: 'Repayment duration in months.',
  })
  @ParseNumber()
  @IsInt()
  @Min(1)
  periodMonths!: number;

  @ApiProperty({
    example: 5,
    description: 'Recurring day of month for repayment (1 to 31).',
  })
  @ParseNumber()
  @IsInt()
  @Min(1)
  @Max(31)
  paymentDayOfMonth!: number;

  @ApiProperty({
    type: [RepaymentScheduleItemDto],
    description: 'Detailed installment schedule.',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RepaymentScheduleItemDto)
  schedule!: RepaymentScheduleItemDto[];
}

export class CreateLoanDto {
  @ApiProperty({
    description: 'Client receiving the loan',
    example: '2b8c4b31-6910-4787-b7da-fd35c1bb3203',
  })
  @IsUUID()
  clientId!: string;

  @ApiProperty({ example: 500000 })
  @ParseNumber()
  @IsNumber()
  @Min(0.01)
  amount!: number;

  @ApiProperty({ example: 'Working capital for stock purchase' })
  @IsString()
  @IsNotEmpty()
  purpose!: string;

  @ApiProperty({
    enum: LoanSector,
    example: LoanSector.GENERAL_TRADE,
    description: 'Economic sector the loan belongs to, used for insights.',
  })
  @IsEnum(LoanSector)
  sector!: LoanSector;

  @ApiProperty({
    example: 2.5,
    description: 'Interest rate percentage charged per month.',
  })
  @ParseNumber()
  @IsNumber()
  @Min(0)
  interestRatePercentPerMonth!: number;

  @ApiPropertyOptional({
    enum: RepaymentMethod,
    default: RepaymentMethod.BULLET,
    description:
      'BULLET: interest on the full principal each month, principal repaid at the end (schedule as submitted). DECLINING_BALANCE: equal monthly installments (annuity), interest on the remaining balance; the server generates the schedule and ignores the submitted one.',
  })
  @IsOptional()
  @IsEnum(RepaymentMethod)
  repaymentMethod?: RepaymentMethod;

  @ApiProperty({
    example: 12,
    description: 'Loan term in months.',
  })
  @ParseNumber()
  @IsInt()
  @Min(1)
  termInMonths!: number;

  @ApiProperty({
    example: '2026-06-01',
    description: 'Loan term start date.',
  })
  @ParseDate()
  @IsDate()
  termStartDate!: Date;

  @ApiProperty({
    example: '2026-12-01',
    description: 'Loan term end date.',
  })
  @ParseDate()
  @IsDate()
  termEndDate!: Date;

  @ApiProperty({
    example: 3,
    description:
      'Maximum number of days after completing documents to disburse the loan.',
  })
  @ParseNumber()
  @IsInt()
  @Min(0)
  disbursementWithinDays!: number;

  @ApiProperty({
    example: 'Vehicle',
    description: 'Collateral type.',
  })
  @IsString()
  @IsNotEmpty()
  collateralType!: string;

  @ApiProperty({
    example: 4500000,
    description: `Estimated collateral value. Greater than 0, except for "${COLLATERAL_TYPE_OTHER_SECURITIES}", which may be 0.`,
  })
  @ParseNumber()
  @IsNumber()
  @Min(0)
  @Validate(CollateralValueForType)
  collateralEstimatedValue!: number;

  @ApiProperty({
    example: 'Kigali - Gasabo',
    description: 'Collateral location.',
  })
  @IsString()
  @IsNotEmpty()
  collateralLocation!: string;

  @ApiProperty({
    example: 12,
    description: 'Number of repayment installments.',
  })
  @ParseNumber()
  @IsInt()
  @Min(1)
  repaymentInstallmentsCount!: number;

  @ApiProperty({
    example: 100000,
    description: 'Monthly repayment amount.',
  })
  @ParseNumber()
  @IsNumber()
  @Min(0.01)
  repaymentAmountPerMonth!: number;

  @ApiProperty({
    example: 12,
    description: 'Repayment period in months.',
  })
  @ParseNumber()
  @IsInt()
  @Min(1)
  repaymentPeriodMonths!: number;

  @ApiProperty({
    example: 5,
    description: 'Recurring day number of each month for repayment (1 to 31).',
  })
  @ParseNumber()
  @IsInt()
  @Min(1)
  @Max(31)
  paymentDayOfMonth!: number;

  @ApiProperty({
    example: 2.0,
    description: 'Loan processing fee percentage.',
  })
  @ParseNumber()
  @IsNumber()
  @Min(0)
  loanProcessingFeePercent!: number;

  @ApiProperty({
    example: 1.0,
    description: 'Administrative fee percentage.',
  })
  @ParseNumber()
  @IsNumber()
  @Min(0)
  administrativeFeePercent!: number;

  @ApiProperty({
    example: 0.5,
    description: 'Loan application fee percentage.',
  })
  @ParseNumber()
  @IsNumber()
  @Min(0)
  loanApplicationFeePercent!: number;

  @ApiProperty({
    example: 1.5,
    description: 'Early repayment fee percentage.',
  })
  @ParseNumber()
  @IsNumber()
  @Min(0)
  earlyRepaymentFeePercent!: number;

  @ApiProperty({
    example: 0.2,
    description: 'Default penalty fee percentage per day.',
  })
  @ParseNumber()
  @IsNumber()
  @Min(0)
  defaultPenaltyFeePercentPerDay!: number;

  @ApiProperty({
    example: 'Jane Doe',
    description: 'Spouse full name from spouse consent section.',
  })
  @IsString()
  @IsOptional()
  spouseName?: string;

  @ApiProperty({
    type: RepaymentTermsDto,
    description: 'Repayment schedule or terms captured for the loan',
  })
  @ParseJsonObjectOf(RepaymentTermsDto)
  @IsObject()
  @ValidateNested()
  @Type(() => RepaymentTermsDto)
  repaymentTerms!: RepaymentTermsDto;

  @ApiPropertyOptional({
    description: 'Optional guarantor information captured as structured JSON',
    example: {
      fullName: 'Jane Doe',
      nationalId: '1234567890123456',
      phoneNumber: '+250788000000',
    },
  })
  @IsOptional()
  @ParseJson()
  @IsObject()
  guarantorInfo?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Loan officer comments or assessment notes',
    example: 'Client has been active for 2 years and has regular inflows.',
  })
  @IsOptional()
  @IsString()
  comments?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Optional labels matching the uploaded loan documents.',
    example: ['Loan Application Form', 'Collateral Photo'],
  })
  @IsOptional()
  @ParseStringArray()
  @IsArray()
  @IsString({ each: true })
  documentLabels?: string[];

  @ApiPropertyOptional({
    type: 'array',
    items: {
      type: 'string',
      format: 'binary',
    },
    description:
      'Supporting document files. Pass each file under the field name "documents".',
  })
  @IsOptional()
  @Allow()
  documents?: any[];
}
