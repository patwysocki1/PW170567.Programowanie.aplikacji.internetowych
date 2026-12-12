import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CategoryStat,
  CreateEquipmentInput,
  DeleteEquipmentResult,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
  Equipment,
  EquipmentResult,
  EquipmentStats,
  EquipmentStatus,
} from './equipment.entity';

type ValidationResult =
  | {
      ok: true;
      data: {
        name: string;
        qrCode: string;
        category: string;
        pickupPoint: string;
        dailyPenaltyRate: number;
        status: EquipmentStatus;
        borrower: string | null;
      };
    }
  | { ok: false; errors: string[] };

@Injectable()
export class EquipmentService implements OnModuleInit {
  constructor(
    @InjectRepository(Equipment)
    private readonly equipmentRepo: Repository<Equipment>,
  ) {}

  private seedInitialData(): Promise<Equipment[]> {
    return this.equipmentRepo.save([
      {
        name: 'Laptop Dell Latitude 5440',
        qrCode: 'UWS-LAP-014',
        category: 'Laptopy',
        pickupPoint: 'B-104',
        dailyPenaltyRate: 15,
        status: 'DOSTEPNY',
        borrower: null,
      },
      {
        name: 'Laptop Lenovo ThinkPad T14',
        qrCode: 'UWS-LAP-019',
        category: 'Laptopy',
        pickupPoint: 'B-104',
        dailyPenaltyRate: 15,
        status: 'WYPOZYCZONY',
        borrower: 'Anna Nowak (s170201)',
      },
      {
        name: 'Projektor Epson EB-FH06',
        qrCode: 'UWS-PRJ-003',
        category: 'Projektory',
        pickupPoint: 'A-201',
        dailyPenaltyRate: 20,
        status: 'DOSTEPNY',
        borrower: null,
      },
      {
        name: 'Aparat Sony Alpha A6400',
        qrCode: 'UWS-CAM-007',
        category: 'Aparaty',
        pickupPoint: 'C-012',
        dailyPenaltyRate: 25.5,
        status: 'WYPOZYCZONY',
        borrower: 'Marek Zieliński (s170312)',
      },
      {
        name: 'Zestaw audio Rode Wireless GO II',
        qrCode: 'UWS-AUD-011',
        category: 'Audio',
        pickupPoint: 'C-012',
        dailyPenaltyRate: 10,
        status: 'DOSTEPNY',
        borrower: null,
      },
      {
        name: 'Tablet graficzny Wacom Intuos Pro',
        qrCode: 'UWS-AKC-002',
        category: 'Akcesoria',
        pickupPoint: 'B-104',
        dailyPenaltyRate: 12.5,
        status: 'SERWIS',
        borrower: null,
      },
    ]);
  }

  async onModuleInit(): Promise<void> {
    if ((await this.equipmentRepo.count()) > 0) return;
    await this.seedInitialData();
  }

  async reset(): Promise<Equipment[]> {
    if (this.equipmentRepo.manager.connection.options.type === 'postgres') {
      await this.equipmentRepo.query(
        'TRUNCATE TABLE "equipment" RESTART IDENTITY',
      );
    } else {
      await this.equipmentRepo.clear();
      try {
        await this.equipmentRepo.query(
          "DELETE FROM sqlite_sequence WHERE name = 'equipment'",
        );
      } catch {
        // Tabela sqlite_sequence nie istnieje, dopóki nie użyto AUTOINCREMENT
      }
    }

    return await this.seedInitialData();
  }

  findAll(): Promise<Equipment[]> {
    return this.equipmentRepo.find({ order: { id: 'ASC' } });
  }

  findOne(id: number): Promise<Equipment | null> {
    return this.equipmentRepo.findOneBy({ id });
  }

  // Pojedyncza metoda walidacji współdzielona przez create() i update()
  private async validate(
    input: CreateEquipmentInput,
    ignoreId?: number,
  ): Promise<ValidationResult> {
    const name = String(input.name ?? '').trim();
    const qrCode = String(input.qrCode ?? '').trim().toUpperCase();
    const category = String(input.category ?? '').trim();
    const pickupPoint = String(input.pickupPoint ?? '').trim().toUpperCase();
    const rateText = String(input.dailyPenaltyRate ?? '')
      .trim()
      .replace(',', '.');
    const rawStatus = String(input.status ?? '').trim().toUpperCase();
    const status = (rawStatus || 'DOSTEPNY') as EquipmentStatus;
    const rawBorrower = String(input.borrower ?? '').trim();

    const errors: string[] = [];

    if (name.length < 3 || name.length > 100) {
      errors.push('Nazwa sprzętu musi mieć od 3 do 100 znaków.');
    }

    if (qrCode.length < 4 || qrCode.length > 40 || !/^[A-Z0-9-]+$/.test(qrCode)) {
      errors.push(
        'Kod QR musi mieć od 4 do 40 znaków i zawierać wyłącznie litery, cyfry oraz myślniki (np. UWS-LAP-025).',
      );
    } else {
      const existing = await this.equipmentRepo.find();
      const duplicate = existing.some(
        (item) =>
          item.id !== ignoreId &&
          item.qrCode.toLowerCase() === qrCode.toLowerCase(),
      );
      if (duplicate) {
        errors.push('Egzemplarz o takim kodzie QR już istnieje.');
      }
    }

    if (!EQUIPMENT_CATEGORIES.includes(category as (typeof EQUIPMENT_CATEGORIES)[number])) {
      errors.push(
        `Kategoria musi być jedną z: ${EQUIPMENT_CATEGORIES.join(', ')}.`,
      );
    }

    if (pickupPoint.length < 2 || pickupPoint.length > 40) {
      errors.push('Punkt odbioru musi mieć od 2 do 40 znaków (np. B-104).');
    }

    const parsedRate = rateText === '' ? Number.NaN : Number(rateText);
    if (!Number.isFinite(parsedRate) || parsedRate < 1 || parsedRate > 200) {
      errors.push('Dzienna stawka kary musi być liczbą od 1 do 200 zł.');
    }

    if (!EQUIPMENT_STATUSES.includes(status)) {
      errors.push(
        `Status musi być jednym z: ${EQUIPMENT_STATUSES.join(', ')}.`,
      );
    }

    let borrower: string | null = rawBorrower || null;
    if (status === 'WYPOZYCZONY') {
      if (!borrower || borrower.length < 2 || borrower.length > 80) {
        errors.push(
          'Dla wypożyczonego sprzętu należy podać wypożyczającego (2–80 znaków).',
        );
      }
    } else {
      borrower = null;
    }

    if (errors.length > 0) {
      return { ok: false, errors };
    }

    return {
      ok: true,
      data: {
        name,
        qrCode,
        category,
        pickupPoint,
        dailyPenaltyRate: Math.round(parsedRate * 100) / 100,
        status,
        borrower,
      },
    };
  }

  async create(input: CreateEquipmentInput): Promise<EquipmentResult> {
    const checked = await this.validate(input);
    if (!checked.ok) return checked;

    const equipment = await this.equipmentRepo.save(
      this.equipmentRepo.create(checked.data),
    );
    return { ok: true, equipment };
  }

  async update(
    id: number,
    input: CreateEquipmentInput,
  ): Promise<EquipmentResult> {
    const item = await this.findOne(id);
    if (!item) {
      return {
        ok: false,
        notFound: true,
        errors: [`Brak sprzętu o id ${id}.`],
      };
    }

    const checked = await this.validate(input, id);
    if (!checked.ok) return checked;

    Object.assign(item, checked.data);
    const equipment = await this.equipmentRepo.save(item);
    return { ok: true, equipment };
  }

  async rent(id: number, borrowerInput?: string): Promise<EquipmentResult> {
    const item = await this.findOne(id);
    if (!item) {
      return {
        ok: false,
        notFound: true,
        errors: [`Brak sprzętu o id ${id}.`],
      };
    }

    if (item.status === 'WYPOZYCZONY') {
      return {
        ok: false,
        errors: ['Nie można wypożyczyć sprzętu, który jest już wypożyczony.'],
      };
    }

    if (item.status === 'SERWIS') {
      return {
        ok: false,
        errors: ['Nie można wypożyczyć sprzętu znajdującego się w serwisie.'],
      };
    }

    const trimmedBorrower = String(borrowerInput ?? '').trim();
    if (
      trimmedBorrower.length > 0 &&
      (trimmedBorrower.length < 2 || trimmedBorrower.length > 80)
    ) {
      return {
        ok: false,
        errors: ['Dane wypożyczającego muszą mieć od 2 do 80 znaków.'],
      };
    }

    item.status = 'WYPOZYCZONY';
    item.borrower = trimmedBorrower || 'Student UWS';
    const equipment = await this.equipmentRepo.save(item);
    return { ok: true, equipment };
  }

  async returnEquipment(id: number): Promise<EquipmentResult> {
    const item = await this.findOne(id);
    if (!item) {
      return {
        ok: false,
        notFound: true,
        errors: [`Brak sprzętu o id ${id}.`],
      };
    }

    if (item.status !== 'WYPOZYCZONY') {
      return {
        ok: false,
        errors: ['Można zwrócić wyłącznie sprzęt o statusie WYPOZYCZONY.'],
      };
    }

    item.status = 'DOSTEPNY';
    item.borrower = null;
    const equipment = await this.equipmentRepo.save(item);
    return { ok: true, equipment };
  }

  async remove(id: number): Promise<DeleteEquipmentResult> {
    const item = await this.findOne(id);
    if (!item) {
      return {
        ok: false,
        notFound: true,
        errors: [`Brak sprzętu o id ${id}.`],
      };
    }

    if (item.status === 'WYPOZYCZONY') {
      return {
        ok: false,
        errors: [
          'Nie można usunąć wypożyczonego sprzętu. Najpierw przyjmij zwrot.',
        ],
      };
    }

    await this.equipmentRepo.delete(id);
    return { ok: true };
  }

  async stats(): Promise<EquipmentStats> {
    const items = await this.equipmentRepo.find();
    const total = items.length;
    const available = await this.equipmentRepo.countBy({ status: 'DOSTEPNY' });
    const rented = await this.equipmentRepo.countBy({ status: 'WYPOZYCZONY' });
    const inService = await this.equipmentRepo.countBy({ status: 'SERWIS' });

    const categoryCounts = new Map<string, number>();
    let penaltySum = 0;

    for (const item of items) {
      categoryCounts.set(
        item.category,
        (categoryCounts.get(item.category) ?? 0) + 1,
      );
      penaltySum += Number(item.dailyPenaltyRate);
    }

    const byCategory: CategoryStat[] = Array.from(categoryCounts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort(
        (a, b) =>
          b.count - a.count || a.category.localeCompare(b.category, 'pl'),
      );

    const totalDailyPenaltyRate = Math.round(penaltySum * 100) / 100;
    const averageDailyPenaltyRate = total
      ? Math.round((penaltySum / total) * 100) / 100
      : null;

    return {
      total,
      available,
      rented,
      inService,
      availabilityPercent: total ? Math.round((available / total) * 100) : 0,
      byCategory,
      totalDailyPenaltyRate,
      averageDailyPenaltyRate,
    };
  }
}
