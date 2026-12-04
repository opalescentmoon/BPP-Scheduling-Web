export type Role = 'ADMIN' | 'OWNER' | 'STAFF'

export interface User{
    id: string;
    username: string;
    nama: string;
    role: Role;
}