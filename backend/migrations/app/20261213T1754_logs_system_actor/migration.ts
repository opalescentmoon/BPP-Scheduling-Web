#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2c53474802e35d71c005d616389e45dcae645dd8e0e84506fc8ccf0e3321763b/contract';
import endContract from '../../snapshots/2c53474802e35d71c005d616389e45dcae645dd8e0e84506fc8ccf0e3321763b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/7d9bb8e7a9047ccabd1d296928b5d1e6cc1a1a7caf739b2e93eaed6556ead5e0/contract';
import startContract from '../../snapshots/7d9bb8e7a9047ccabd1d296928b5d1e6cc1a1a7caf739b2e93eaed6556ead5e0/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Logs',
        column: col('actorType', 'text', {
          notNull: true,
          default: lit('USER'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.dropNotNull({ schema: 'public', table: 'Logs', column: 'userId' }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Logs',
        constraint: 'Logs_actorType_check_22fc4720',
        expression: sql`"actorType" IN ('USER', 'SYSTEM')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
