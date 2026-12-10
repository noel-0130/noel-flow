import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateProjectDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9]{1,9}$/, {
    message:
      'key must be 2-10 alphanumeric characters starting with a letter',
  })
  key?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}
