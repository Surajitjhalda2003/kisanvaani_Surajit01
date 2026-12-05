import type { Row } from '../database/csv';
import { tables } from '../database/data';

export type Role = 'farmer' | 'field_officer' | 'expert' | 'admin';
export type Language = 'en' | 'hi' | 'mr' | 'te' | 'ta';

export interface Principal {
  role: Role;
  id: string;
  name: string;
  language: Language;
  district?: string;
}

const LANGUAGES: Language[] = ['en', 'hi', 'mr', 'te', 'ta'];
const STAFF_ROLES: Record<string, Role> = {
  field_officer: 'field_officer',
  expert: 'expert',
  admin: 'admin',
};

// Sample accounts for the sign-in screen. Replace with real authentication before production use.
const DEMO_ACCOUNT_IDS = [
  'F0001',
  'F0007',
  'F0012',
  'F0023',
  'F0033',
  'F0035',
  'S001',
  'S005',
  'S101',
  'S104',
  'S900',
];

export function farmerRecord(farmerId: string): Row | null {
  return tables().farmers.find((row) => row.farmer_id === farmerId) ?? null;
}

export function staffRecord(staffId: string): Row | null {
  return tables().staff.find((row) => row.staff_id === staffId) ?? null;
}

export function principalFor(id: string): Principal | null {
  const farmer = farmerRecord(id);
  if (farmer) {
    const preferred = farmer.preferred_language as Language;
    return {
      role: 'farmer',
      id,
      name: farmer.name,
      language: LANGUAGES.includes(preferred) ? preferred : 'en',
      district: farmer.district,
    };
  }

  const staff = staffRecord(id);
  const role = staff ? STAFF_ROLES[staff.role] : undefined;
  if (staff && role) {
    return {
      role,
      id,
      name: staff.name,
      language: 'en',
      district: staff.district || undefined,
    };
  }
  return null;
}

export function canViewFarmer(principal: Principal, farmerId: string): boolean {
  if (principal.role === 'farmer') return principal.id === farmerId;
  if (principal.role === 'field_officer') return farmerRecord(farmerId)?.district === principal.district;
  return false;
}

export function demoAccounts(): Principal[] {
  return DEMO_ACCOUNT_IDS.map(principalFor).filter((principal): principal is Principal => principal !== null);
}
