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

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && LANGUAGES.some((language) => language === value);
}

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
  'S102',
  'S103',
  'S104',
  'S900',
];
const DEMO_ACCOUNT_FALLBACK: Record<string, Principal> = {
  F0001: { role: 'farmer', id: 'F0001', name: 'Ramesh Patel', language: 'hi', district: 'Indore' },
  F0007: { role: 'farmer', id: 'F0007', name: 'Shivraj Patidar', language: 'hi', district: 'Indore' },
  F0012: { role: 'farmer', id: 'F0012', name: 'Vaishali Shinde', language: 'mr', district: 'Nashik' },
  F0023: { role: 'farmer', id: 'F0023', name: 'Venkatesh Rao', language: 'te', district: 'Warangal' },
  F0033: { role: 'farmer', id: 'F0033', name: 'Senthil Kumar', language: 'ta', district: 'Thanjavur' },
  F0035: { role: 'farmer', id: 'F0035', name: 'Palanisamy Gounder', language: 'ta', district: 'Thanjavur' },
  S001: { role: 'field_officer', id: 'S001', name: 'Field Officer Indore', language: 'en', district: 'Indore' },
  S005: { role: 'field_officer', id: 'S005', name: 'Field Officer Warangal', language: 'en', district: 'Warangal' },
  S101: { role: 'expert', id: 'S101', name: 'Dr. Anjali Mishra', language: 'en' },
  S102: { role: 'expert', id: 'S102', name: 'Dr. K. Ramakrishnan', language: 'ta' },
  S103: { role: 'expert', id: 'S103', name: 'Neha Kulkarni', language: 'hi' },
  S104: { role: 'expert', id: 'S104', name: 'Arvind Rao', language: 'en' },
  S900: { role: 'admin', id: 'S900', name: 'Platform Admin', language: 'en' },
};

export function farmerRecord(farmerId: string): Row | null {
  return tables().farmers.find((row) => row.farmer_id === farmerId) ?? null;
}

export function staffRecord(staffId: string): Row | null {
  return tables().staff.find((row) => row.staff_id === staffId) ?? null;
}

export function principalFor(id: string): Principal | null {
  if (DEMO_ACCOUNT_FALLBACK[id]) return DEMO_ACCOUNT_FALLBACK[id];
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
