export const Role = {
  ADMIN: 'ADMIN',
  OWNER: 'OWNER',
  STAFF: 'STAFF',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export interface User {
  id: number;
  username: string;
  nik: string;
  email: string;
  nama: string;
  role: Role;
}
