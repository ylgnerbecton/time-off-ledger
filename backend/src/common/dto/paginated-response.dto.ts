import { ApiProperty } from '@nestjs/swagger';

export class PageInfoDTO {
  @ApiProperty({ example: true })
  hasNextPage: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'MDE5MGY4ZjAtMDAwMC03MDAwLTgwMDAtMDAwMDAwMDAwMDAw',
  })
  nextCursor: string | null;

  @ApiProperty({ example: 20 })
  limit: number;
}

export class PaginatedResponseDTO<TItem> {
  items: TItem[];
  pageInfo: PageInfoDTO;
}
