import { BeforeInsert, CreateDateColumn, PrimaryColumn } from 'typeorm';
import { uuidv7 } from 'uuidv7';
import { isoDateTransformer } from '../transformers/iso-date.transformer';

export abstract class BaseEntity {
  @PrimaryColumn({ type: 'text' })
  id: string;

  @CreateDateColumn({ type: 'datetime', transformer: isoDateTransformer })
  createdAt: Date;

  @BeforeInsert()
  protected assignIdentifier(): void {
    if (!this.id) {
      this.id = uuidv7();
    }
  }
}
