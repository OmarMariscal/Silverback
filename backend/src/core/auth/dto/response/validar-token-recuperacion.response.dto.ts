import { ApiProperty } from '@nestjs/swagger';

export class ValidarTokenRecuperacionResponseDto {
  @ApiProperty({ example: true })
  valido!: boolean;
}
