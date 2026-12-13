#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/1917c0f1dccf82871f3c756ef77c112fd654e791cf629da3ba750f2d46e98610/contract';
import endContract from '../../snapshots/1917c0f1dccf82871f3c756ef77c112fd654e791cf629da3ba750f2d46e98610/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'Availabilities',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('keterangan', 'text', {
            notNull: true,
            default: lit(''),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('professionId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('status', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('tanggal', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('tanggalSelesai', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('waktuMulai', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1' },
          }),
          col('waktuSelesai', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Clients',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nama', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Logs',
        columns: [
          col('aktivitas', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('dataSebelum', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('dataSesudah', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('professionId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('scheduleId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('waktuPerubahan', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Professions',
        columns: [
          col('bidangKeahlian', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('jenisProfesi', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('nama', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Professions_bidangKeahlian_check_4169e30f',
            sql`"bidangKeahlian" IN ('TERAPIS_PERILAKU', 'TERAPIS_PEDAGOGI', 'PSIKOLOG_PENDIDIKAN', 'PSIKOLOG_KLINIS_ANAK_DAN_REMAJA', 'PSIKOLOG_REMAJA_DAN_DEWASA')`,
          ),
          checkExpression(
            'Professions_jenisProfesi_check_c12ad2c8',
            sql`"jenisProfesi" IN ('ADMIN', 'OWNER', 'TERAPIS', 'PSIKOLOG')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Rooms',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('namaRuangan', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Schedules',
        columns: [
          col('clientId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('professionId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('roomId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('serviceId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('status', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('tanggal', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('waktuMulai', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1' },
          }),
          col('waktuSelesai', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Services',
        columns: [
          col('deksripsi', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('namaLayanan', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Users',
        columns: [
          col('anonymizedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('isActive', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('nama', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('nik', 'character varying(16)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 16 } },
          }),
          col('password', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('role', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('username', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('Users_role_check_ed1d0885', sql`"role" IN ('ADMIN', 'OWNER', 'STAFF')`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Professions',
        constraint: 'Professions_userId_key',
        columns: ['userId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Users',
        constraint: 'Users_username_key',
        columns: ['username'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Users',
        constraint: 'Users_nik_key',
        columns: ['nik'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Users',
        constraint: 'Users_email_key',
        columns: ['email'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Availabilities',
        index: 'Availabilities_professionId_idx_3000e629',
        columns: ['professionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Logs',
        index: 'Logs_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Schedules',
        index: 'Schedules_clientId_idx_153a9a49',
        columns: ['clientId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Schedules',
        index: 'Schedules_professionId_idx_3000e629',
        columns: ['professionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Schedules',
        index: 'Schedules_roomId_idx_fe51d647',
        columns: ['roomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Schedules',
        index: 'Schedules_serviceId_idx_b5d9acbf',
        columns: ['serviceId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Availabilities',
        foreignKey: {
          name: 'Availabilities_professionId_fkey',
          columns: ['professionId'],
          references: { schema: 'public', table: 'Professions', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Logs',
        foreignKey: {
          name: 'Logs_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'Users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Professions',
        foreignKey: {
          name: 'Professions_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'Users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Schedules',
        foreignKey: {
          name: 'Schedules_clientId_fkey',
          columns: ['clientId'],
          references: { schema: 'public', table: 'Clients', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Schedules',
        foreignKey: {
          name: 'Schedules_professionId_fkey',
          columns: ['professionId'],
          references: { schema: 'public', table: 'Professions', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Schedules',
        foreignKey: {
          name: 'Schedules_roomId_fkey',
          columns: ['roomId'],
          references: { schema: 'public', table: 'Rooms', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Schedules',
        foreignKey: {
          name: 'Schedules_serviceId_fkey',
          columns: ['serviceId'],
          references: { schema: 'public', table: 'Services', columns: ['id'] },
        },
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'Availabilities' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'Clients' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'Logs' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'Professions' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'Rooms' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'Schedules' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'Services' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'Users' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
