import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty({ example: 'Senha@123' })
  @IsString()
  currentPassword: string;

  @ApiProperty({ example: 'NovaSenha@456' })
  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: 'A nova senha deve conter letras e números' })
  newPassword: string;
}
