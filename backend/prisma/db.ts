import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './schema.d.js';
import schema from './schema.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(schema);

export const db = postgres({
  contract,
  url: process.env['DATABASE_URL']!,
});