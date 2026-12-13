#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/1917c0f1dccf82871f3c756ef77c112fd654e791cf629da3ba750f2d46e98610/contract';
import startContract from '../../snapshots/1917c0f1dccf82871f3c756ef77c112fd654e791cf629da3ba750f2d46e98610/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/7d9bb8e7a9047ccabd1d296928b5d1e6cc1a1a7caf739b2e93eaed6556ead5e0/contract';
import endContract from '../../snapshots/7d9bb8e7a9047ccabd1d296928b5d1e6cc1a1a7caf739b2e93eaed6556ead5e0/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  lit,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropDefault({
        schema: 'public',
        table: 'Schedules',
        column: 'status',
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'Schedules',
        column: 'status',
        type: 'text',
        using: sql`CASE WHEN "status" THEN 'COMPLETED' ELSE 'SCHEDULED' END`,
      }),
      this.setDefault({
        schema: 'public',
        table: 'Schedules',
        column: col('status', 'text', {
          default: lit('SCHEDULED'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Schedules',
        constraint: 'Schedules_status_check_beb51119',
        expression: sql`"status" IN ('SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
