import { ValueTransformer } from 'typeorm';

export const isoDateTransformer: ValueTransformer = {
  to(value?: Date | string | null): string | null | undefined {
    if (value === null || value === undefined) {
      return value;
    }
    return value instanceof Date ? value.toISOString() : value;
  },
  from(value?: string | null): Date | null | undefined {
    if (value === null || value === undefined) {
      return value;
    }
    return new Date(value);
  },
};
