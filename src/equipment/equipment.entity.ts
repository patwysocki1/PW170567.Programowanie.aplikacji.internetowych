import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export const EQUIPMENT_CATEGORIES = [
  'Laptopy',
  'Projektory',
  'Aparaty',
  'Audio',
  'Akcesoria',
] as const;

export const EQUIPMENT_STATUSES = [
  'DOSTEPNY',
  'WYPOZYCZONY',
  'SERWIS',
] as const;

export type EquipmentCategory = (typeof EQUIPMENT_CATEGORIES)[number];
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

export const EQUIPMENT_STATUS_LABELS: Record<EquipmentStatus, string> = {
  DOSTEPNY: 'Dostępny',
  WYPOZYCZONY: 'Wypożyczony',
  SERWIS: 'Serwis',
};

// Dane z formularza HTML zawsze przychodzą jako tekst, a z API jako JSON.
export interface CreateEquipmentInput {
  name?: string;
  qrCode?: string;
  category?: string;
  pickupPoint?: string;
  dailyPenaltyRate?: string | number;
  status?: string;
  borrower?: string | null;
}

export type EquipmentResult =
  | { ok: true; equipment: Equipment }
  | { ok: false; errors: string[]; notFound?: boolean };

export type DeleteEquipmentResult =
  | { ok: true }
  | { ok: false; errors: string[]; notFound?: boolean };

export interface CategoryStat {
  category: string;
  count: number;
}

export interface EquipmentStats {
  total: number;
  available: number;
  rented: number;
  inService: number;
  availabilityPercent: number;
  byCategory: CategoryStat[];
  totalDailyPenaltyRate: number;
  averageDailyPenaltyRate: number | null;
}

@Entity()
export class Equipment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 40, unique: true })
  qrCode: string;

  @Column({ type: 'varchar', length: 40 })
  category: string;

  @Column({ type: 'varchar', length: 40 })
  pickupPoint: string;

  // Typ real (zamiast decimal), aby PostgreSQL zwracał liczbę, a nie tekst
  @Column({ type: 'real' })
  dailyPenaltyRate: number;

  @Column({ type: 'varchar', length: 20, default: 'DOSTEPNY' })
  status: EquipmentStatus;

  @Column({ type: 'varchar', length: 80, nullable: true })
  borrower: string | null;
}
