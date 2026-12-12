import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Equipment } from './equipment.entity';
import { EquipmentService } from './equipment.service';

describe('EquipmentService (SQLite :memory:)', () => {
  let moduleRef: TestingModule;
  let service: EquipmentService;

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [Equipment],
          synchronize: true,
        }),
        TypeOrmModule.forFeature([Equipment]),
      ],
      providers: [EquipmentService],
    }).compile();

    service = moduleRef.get(EquipmentService);
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  it('zwraca wyzerowane statystyki i średnią null dla pustej bazy', async () => {
    const stats = await service.stats();

    expect(stats).toEqual({
      total: 0,
      available: 0,
      rented: 0,
      inService: 0,
      availabilityPercent: 0,
      byCategory: [],
      totalDailyPenaltyRate: 0,
      averageDailyPenaltyRate: null,
    });
  });

  it('liczy statystyki katalogu, sortuje kategorie malejąco (przy remisie alfabetycznie) i sumuje stawki real', async () => {
    await service.create({
      name: 'Laptop Dell Latitude 5440',
      qrCode: 'UWS-LAP-001',
      category: 'Laptopy',
      pickupPoint: 'B-104',
      dailyPenaltyRate: 15,
      status: 'DOSTEPNY',
    });
    await service.create({
      name: 'Laptop Lenovo ThinkPad T14',
      qrCode: 'UWS-LAP-002',
      category: 'Laptopy',
      pickupPoint: 'B-104',
      dailyPenaltyRate: 12.5,
      status: 'WYPOZYCZONY',
      borrower: 'Anna Nowak',
    });
    await service.create({
      name: 'Mikrofon Rode Wireless',
      qrCode: 'UWS-AUD-001',
      category: 'Audio',
      pickupPoint: 'C-012',
      dailyPenaltyRate: 10.25,
      status: 'DOSTEPNY',
    });
    await service.create({
      name: 'Aparat Sony A6400',
      qrCode: 'UWS-CAM-001',
      category: 'Aparaty',
      pickupPoint: 'C-012',
      dailyPenaltyRate: 20,
      status: 'SERWIS',
    });

    const stats = await service.stats();

    expect(stats.total).toBe(4);
    expect(stats.available).toBe(2);
    expect(stats.rented).toBe(1);
    expect(stats.inService).toBe(1);
    expect(stats.availabilityPercent).toBe(50);
    expect(stats.totalDailyPenaltyRate).toBe(57.75);
    expect(stats.averageDailyPenaltyRate).toBe(14.44);
    expect(stats.byCategory).toEqual([
      { category: 'Laptopy', count: 2 },
      { category: 'Aparaty', count: 1 },
      { category: 'Audio', count: 1 },
    ]);
  });

  it('akceptuje polski przecinek w stawce kary i normalizuje kod QR na wielkie litery', async () => {
    const result = await service.create({
      name: 'Tablet Wacom Intuos Pro',
      qrCode: ' uws-akc-010 ',
      category: 'Akcesoria',
      pickupPoint: 'b-104',
      dailyPenaltyRate: '12,5',
      status: 'DOSTEPNY',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.equipment.qrCode).toBe('UWS-AKC-010');
      expect(result.equipment.pickupPoint).toBe('B-104');
      expect(result.equipment.dailyPenaltyRate).toBe(12.5);
    }
  });

  it('odrzuca błędne dane i zwraca wszystkie komunikaty błędów naraz', async () => {
    const result = await service.create({
      name: 'ab',
      qrCode: 'x?',
      category: 'Inna',
      pickupPoint: 'A',
      dailyPenaltyRate: '0',
      status: 'WYPOZYCZONY',
      borrower: '',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBe(6);
    }
  });

  it('pilnuje unikalności kodu QR z ignorowaniem wielkości liter oraz obsługuje ignoreId przy edycji', async () => {
    const first = await service.create({
      name: 'Laptop Dell 1',
      qrCode: 'UWS-LAP-100',
      category: 'Laptopy',
      pickupPoint: 'B-104',
      dailyPenaltyRate: 15,
    });
    const second = await service.create({
      name: 'Laptop Dell 2',
      qrCode: 'UWS-LAP-200',
      category: 'Laptopy',
      pickupPoint: 'B-104',
      dailyPenaltyRate: 15,
    });

    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    const duplicateCreate = await service.create({
      name: 'Laptop Duplikat',
      qrCode: 'uws-lap-100',
      category: 'Laptopy',
      pickupPoint: 'B-104',
      dailyPenaltyRate: 15,
    });
    expect(duplicateCreate.ok).toBe(false);

    const sameQrUpdate = await service.update(first.equipment.id, {
      name: 'Laptop Dell 1 po edycji',
      qrCode: 'UWS-LAP-100',
      category: 'Laptopy',
      pickupPoint: 'B-104',
      dailyPenaltyRate: 18,
      status: 'DOSTEPNY',
    });
    expect(sameQrUpdate.ok).toBe(true);

    const collidingUpdate = await service.update(second.equipment.id, {
      name: 'Laptop Dell 2',
      qrCode: 'uws-lap-100',
      category: 'Laptopy',
      pickupPoint: 'B-104',
      dailyPenaltyRate: 15,
      status: 'DOSTEPNY',
    });
    expect(collidingUpdate.ok).toBe(false);
  });

  it('wypożycza dostępny sprzęt i zapisuje wypożyczającego', async () => {
    const created = await service.create({
      name: 'Projektor Epson',
      qrCode: 'UWS-PRJ-010',
      category: 'Projektory',
      pickupPoint: 'A-201',
      dailyPenaltyRate: 20,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const rented = await service.rent(
      created.equipment.id,
      'Jan Kowalski (s170567)',
    );

    expect(rented.ok).toBe(true);
    if (rented.ok) {
      expect(rented.equipment.status).toBe('WYPOZYCZONY');
      expect(rented.equipment.borrower).toBe('Jan Kowalski (s170567)');
    }
  });

  it('nie pozwala wypożyczyć sprzętu, który jest już wypożyczony', async () => {
    const created = await service.create({
      name: 'Projektor Epson',
      qrCode: 'UWS-PRJ-011',
      category: 'Projektory',
      pickupPoint: 'A-201',
      dailyPenaltyRate: 20,
      status: 'WYPOZYCZONY',
      borrower: 'Anna Nowak',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const rentedAgain = await service.rent(created.equipment.id, 'Jan Kowalski');

    expect(rentedAgain.ok).toBe(false);
    if (!rentedAgain.ok) {
      expect(rentedAgain.errors[0]).toContain('już wypożyczony');
    }
  });

  it('nie pozwala wypożyczyć sprzętu znajdującego się w serwisie', async () => {
    const created = await service.create({
      name: 'Aparat Sony',
      qrCode: 'UWS-CAM-015',
      category: 'Aparaty',
      pickupPoint: 'C-012',
      dailyPenaltyRate: 25,
      status: 'SERWIS',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const rented = await service.rent(created.equipment.id, 'Jan Kowalski');

    expect(rented.ok).toBe(false);
    if (!rented.ok) {
      expect(rented.errors[0]).toContain('w serwisie');
    }
  });

  it('przywraca dostępność po zwrocie i odrzuca zwrot sprzętu niebędącego wypożyczonym', async () => {
    const created = await service.create({
      name: 'Mikrofon Rode',
      qrCode: 'UWS-AUD-020',
      category: 'Audio',
      pickupPoint: 'C-012',
      dailyPenaltyRate: 10,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const invalidReturn = await service.returnEquipment(created.equipment.id);
    expect(invalidReturn.ok).toBe(false);

    await service.rent(created.equipment.id, 'Student UWS');
    const returned = await service.returnEquipment(created.equipment.id);

    expect(returned.ok).toBe(true);
    if (returned.ok) {
      expect(returned.equipment.status).toBe('DOSTEPNY');
      expect(returned.equipment.borrower).toBeNull();
    }
  });

  it('blokuje usunięcie wypożyczonego sprzętu, ale usuwa sprzęt dostępny i w serwisie', async () => {
    const rentedItem = await service.create({
      name: 'Laptop Wypożyczony',
      qrCode: 'UWS-LAP-301',
      category: 'Laptopy',
      pickupPoint: 'B-104',
      dailyPenaltyRate: 15,
      status: 'WYPOZYCZONY',
      borrower: 'Anna Nowak',
    });
    const availableItem = await service.create({
      name: 'Laptop Dostępny',
      qrCode: 'UWS-LAP-302',
      category: 'Laptopy',
      pickupPoint: 'B-104',
      dailyPenaltyRate: 15,
      status: 'DOSTEPNY',
    });
    const serviceItem = await service.create({
      name: 'Laptop Serwis',
      qrCode: 'UWS-LAP-303',
      category: 'Laptopy',
      pickupPoint: 'B-104',
      dailyPenaltyRate: 15,
      status: 'SERWIS',
    });

    expect(rentedItem.ok && availableItem.ok && serviceItem.ok).toBe(true);
    if (!rentedItem.ok || !availableItem.ok || !serviceItem.ok) return;

    const removeRented = await service.remove(rentedItem.equipment.id);
    expect(removeRented.ok).toBe(false);
    if (!removeRented.ok) {
      expect(removeRented.errors[0]).toContain('Nie można usunąć wypożyczonego');
    }

    const removeAvailable = await service.remove(availableItem.equipment.id);
    const removeService = await service.remove(serviceItem.equipment.id);
    expect(removeAvailable.ok).toBe(true);
    expect(removeService.ok).toBe(true);
  });

  it('przywraca stan początkowy bazy po zmianach i resetuje identyfikatory', async () => {
    const added = await service.create({
      name: 'Dodany sprzęt tymczasowy',
      qrCode: 'UWS-AKC-999',
      category: 'Akcesoria',
      pickupPoint: 'B-104',
      dailyPenaltyRate: 19,
    });
    expect(added.ok).toBe(true);
    if (!added.ok) return;

    await service.rent(added.equipment.id, 'Tester Reset');
    await service.returnEquipment(added.equipment.id);
    await service.remove(added.equipment.id);

    await service.create({
      name: 'Drugi sprzęt przed resetem',
      qrCode: 'UWS-AUD-888',
      category: 'Audio',
      pickupPoint: 'C-012',
      dailyPenaltyRate: 12,
    });

    const resetItems = await service.reset();
    const stats = await service.stats();

    expect(resetItems).toHaveLength(6);
    expect(resetItems[0].id).toBe(1);
    expect(resetItems[0].qrCode).toBe('UWS-LAP-014');
    expect(resetItems[0].status).toBe('DOSTEPNY');
    expect(stats.total).toBe(6);
    expect(stats.available).toBe(3);
    expect(stats.rented).toBe(2);
    expect(stats.inService).toBe(1);
  });
});
