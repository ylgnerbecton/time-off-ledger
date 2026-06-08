import { SelectQueryBuilder } from 'typeorm';

export interface ICursorPage<TEntity> {
  items: TEntity[];
  hasNextPage: boolean;
  nextCursor: string | null;
}

export function encodeCursor(id: string): string {
  return Buffer.from(id, 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string): string {
  return Buffer.from(cursor, 'base64url').toString('utf8');
}

export async function paginateByCursor<TEntity extends { id: string }>(
  queryBuilder: SelectQueryBuilder<TEntity>,
  alias: string,
  limit: number,
  cursor?: string,
): Promise<ICursorPage<TEntity>> {
  if (cursor) {
    queryBuilder.andWhere(`${alias}.id < :cursorId`, {
      cursorId: decodeCursor(cursor),
    });
  }

  const rows = await queryBuilder
    .orderBy(`${alias}.id`, 'DESC')
    .limit(limit + 1)
    .getMany();

  const hasNextPage = rows.length > limit;
  const items = hasNextPage ? rows.slice(0, limit) : rows;
  const nextCursor = hasNextPage
    ? encodeCursor(items[items.length - 1].id)
    : null;

  return { items, hasNextPage, nextCursor };
}
