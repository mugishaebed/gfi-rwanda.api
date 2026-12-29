import { ApiProperty } from '@nestjs/swagger';
import { IsDate, IsEnum, IsInt, IsNumber, Max, Min } from 'class-validator';
import { RepaymentMethod } from '../../generated/prisma/enums';
import { ParseDate, ParseNumber } from '../../common/dto-transforms';

/** Inputs for previewing a repayment schedule before a loan is created. */
export class SchedulePreviewDto {
  @ApiProperty({
    enum: RepaymentMethod,
    example: RepaymentMethod.DECLINING_BALANCE,
  })
  @IsEnum(RepaymentMethod)
  repaymentMethod!: RepaymentMethod;

  @ApiProperty({ example: 1000000 })
  @ParseNumber()
  @IsNumber()
  @Min(0.01)
  amount!: number;

  @ApiProperty({ example: 5 })
  @ParseNumber()
  @IsNumber()
  @Min(0)
  interestRatePercentPerMonth!: number;

  @ApiProperty({ example: 4 })
  @ParseNumber()
  @IsInt()
  @Min(1)
  termInMonths!: number;

  @ApiProperty({ example: '2026-01-10' })
  @ParseDate()
  @IsDate()
  termStartDate!: Date;

  @ApiProperty({ example: 10 })
  @ParseNumber()
  @IsInt()
  @Min(1)
  @Max(31)
  paymentDayOfMonth!: number;
}
