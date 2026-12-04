import { IsEmail, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class SignUpDto {
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  username!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  nama!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(100)
  password!: string;
}

export class SignInDto {
  @IsString()
  username!: string;

  @IsString()
  password: string;
}