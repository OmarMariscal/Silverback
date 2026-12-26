import { ApiProperty } from '@nestjs/swagger';
import { InvitacionItemDto } from './invitacion-item.dto';

export class InvitacionesListResponseDto {
  @ApiProperty({ type: () => [InvitacionItemDto] })
  data!: InvitacionItemDto[];
}
