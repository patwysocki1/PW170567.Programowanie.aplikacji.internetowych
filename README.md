# Uczelniana Wypożyczalnia Sprzętu (UWS)

Projekt zaliczeniowy z przedmiotu **Programowanie aplikacji internetowych MVC** (prowadzący: Piotr Węgrzyn).  
Dziedzina aplikacji jest spójna z dokumentacją projektową UWS (`architektura.md`): system zarządza katalogiem egzemplarzy sprzętu uczelnianego oznaczonych unikalnymi kodami QR, punktami odbioru, stawkami kar za zwłokę oraz cyklem wypożyczeń i zwrotów.

---

## Architektura MVC i stack technologiczny

- **Runtime i język:** Node.js + TypeScript
- **Backend (M + C):** NestJS + TypeORM
- **Widok HTML (V):** EJS + statyczne style w `public/style.css`
- **Drugi widok (V):** API JSON (`/api/equipment`) korzystające z tego samego serwisu `EquipmentService`
- **Bazy danych:** SQLite (`better-sqlite3`, domyślnie) oraz PostgreSQL (`pg`), przełączane wyłącznie przez plik `.env`
- **Testy:** Vitest + `unplugin-swc` na bazie SQLite w pamięci (`:memory:`)

### Granice warstw MVC

- **Model (`src/equipment/equipment.entity.ts`, `src/equipment/equipment.service.ts`):** przechowuje definicję encji, komunikację z repozytorium TypeORM, dane startowe (`onModuleInit`), pojedynczą metodę walidacji `validate(input, ignoreId?)`, reguły biznesowe wypożyczania/zwrotów/usuwania oraz wyliczanie statystyk.
- **Kontrolery (`src/equipment/equipment.controller.ts`, `src/equipment/equipment-api.controller.ts`, `src/app.controller.ts`):** chude kontrolery bez pętli, bez walidacji i bez logiki biznesowej — odbierają dane z żądania, wywołują `EquipmentService` i wybierają odpowiedź (widok EJS, przekierowanie PRG `302`, status `400`/`404` albo JSON).
- **Widoki (`views/equipment/*.ejs`, `views/partials/*.ejs`):** prezentują wyłącznie dane przekazane przez kontroler za pomocą `<%= %>`, bez obliczeń i reguł domenowych.

---

## Encja główna `Equipment`

| Pole | Typ TS / SQL | Opis |
|---|---|---|
| `id` | `number` (`PrimaryGeneratedColumn`) | Klucz główny nadawany przez bazę |
| `name` | `string` (`varchar(100)`) | Nazwa modelu sprzętu (3–100 znaków) |
| `qrCode` | `string` (`varchar(40)`, `unique`) | Unikalny kod QR egzemplarza (np. `UWS-LAP-014`) |
| `category` | `string` (`varchar(40)`) | Pole do grupowania: `Laptopy`, `Projektory`, `Aparaty`, `Audio`, `Akcesoria` |
| `pickupPoint` | `string` (`varchar(40)`) | Punkt odbioru na uczelni (np. `B-104`, `A-201`, `C-012`) |
| `dailyPenaltyRate` | `number` (`real`) | Dzienna stawka kary za zwłokę w zł (1–200). Typ `real` zapewnia zwrot liczby (nie tekstu) w PostgreSQL |
| `status` | `EquipmentStatus` (`varchar(20)`) | Status egzemplarza: `DOSTEPNY`, `WYPOZYCZONY`, `SERWIS` |
| `borrower` | `string \| null` (`varchar(80)`, `nullable`) | Dane wypożyczającego (wymagane dla statusu `WYPOZYCZONY`) |

Przy pierwszym uruchomieniu na pustej bazie metoda `onModuleInit()` zapisuje **6 rekordów startowych** (m.in. laptopy, projektor, aparat, zestaw audio, tablet graficzny). Lista pobierana przez `findAll()` jest zawsze sortowana po `order: { id: 'ASC' }`.

---

## Reguły biznesowe i statystyki (w serwisie)

1. **Jedna metoda walidacji (`validate(input, ignoreId?)`):** używana zarówno przy dodawaniu (`create`), jak i edycji (`update`). Zbiera wszystkie błędy naraz, obsługuje polski przecinek w stawce kary (np. `12,5` -> `12.5`) oraz pilnuje unikalności kodu QR bez rozróżniania wielkości liter.
2. **Reguła wypożyczenia (`rent`):** nie można wypożyczyć sprzętu, który ma status `WYPOZYCZONY` ani `SERWIS`.
3. **Reguła zwrotu (`returnEquipment`):** można zwrócić wyłącznie sprzęt o statusie `WYPOZYCZONY` (przywraca status `DOSTEPNY` i czyści `borrower`).
4. **Reguła usuwania (`remove`):** nie można usunąć sprzętu o statusie `WYPOZYCZONY` (najpierw trzeba przyjąć zwrot).
5. **Statystyki (`stats`):** wylicza `total`, `available`, `rented`, `inService`, `availabilityPercent`, `byCategory` (grupowanie po `category`, malejąco według liczby egzemplarzy), `totalDailyPenaltyRate` (suma stawek kar) oraz `averageDailyPenaltyRate`.

---

## Tabela adresów (HTML i API JSON)

### Widok HTML (wzorzec PRG — Post/Redirect/Get, zmiany stanu wyłącznie przez `POST`)

| Metoda | URL | Co robi | Odpowiedź |
|---|---|---|---|
| `GET` | `/` | Przekierowanie na katalog | `302` -> `/equipment` |
| `GET` | `/equipment` | Lista sprzętu, statystyki i formularz dodawania | `200` (`equipment/index`) |
| `POST` | `/equipment` | Dodanie nowego sprzętu z walidacją | `302` -> `/equipment` lub `400` z błędami i zachowanymi polami |
| `GET` | `/equipment/:id` | Szczegóły egzemplarza | `200` (`equipment/show`) lub `404` |
| `GET` | `/equipment/:id/edit` | Formularz edycji egzemplarza | `200` (`equipment/edit`) lub `404` |
| `POST` | `/equipment/:id/edit` | Zapis zmian po edycji | `302` -> `/equipment/:id`, `400` z błędami lub `404` |
| `POST` | `/equipment/:id/rent` | Wypożyczenie egzemplarza | `302` -> `/equipment`, `400` (reguła) lub `404` |
| `POST` | `/equipment/:id/return` | Zwrot egzemplarza | `302` -> `/equipment`, `400` (reguła) lub `404` |
| `POST` | `/equipment/:id/delete` | Usunięcie egzemplarza | `302` -> `/equipment`, `400` (reguła) lub `404` |
| `POST` | `/equipment/reset` | Przywrócenie 6 rekordów startowych i reset ID | `302` -> `/equipment` |

### Drugi widok: API JSON (`/api/equipment`)

| Metoda | URL | Co robi | Odpowiedź |
|---|---|---|---|
| `GET` | `/api/equipment` | Lista wszystkich egzemplarzy | `200 OK` (JSON) |
| `GET` | `/api/equipment/stats` | Statystyki katalogu (zdefiniowane przed `:id`) | `200 OK` (JSON) |
| `GET` | `/api/equipment/:id` | Szczegóły jednego egzemplarza | `200 OK` lub `404 Not Found` |
| `POST` | `/api/equipment` | Dodanie egzemplarza | `201 Created` lub `400 Bad Request` |
| `PUT` | `/api/equipment/:id` | Edycja egzemplarza | `200 OK`, `400 Bad Request` lub `404 Not Found` |
| `POST` | `/api/equipment/:id/rent` | Wypożyczenie egzemplarza | `200 OK`, `400 Bad Request` lub `404 Not Found` |
| `POST` | `/api/equipment/:id/return` | Zwrot egzemplarza | `200 OK`, `400 Bad Request` lub `404 Not Found` |
| `DELETE` | `/api/equipment/:id` | Usunięcie egzemplarza | `204 No Content`, `400 Bad Request` lub `404 Not Found` |
| `POST` | `/api/equipment/reset` | Przywrócenie 6 rekordów startowych i reset ID | `200 OK` (JSON) |

### Kolekcja Postmana

Gotowa kolekcja znajduje się w repozytorium w pliku [`postman/uws-api.postman_collection.json`](postman/uws-api.postman_collection.json). Zawiera zmienną `baseUrl = http://localhost:3000` oraz komplet 13 żądań testujących listę, statystyki, szczegóły (`200` i `404`), dodawanie (`201` i `400`), edycję `PUT`, wypożyczenie (`200` i `400`), próbę usunięcia wypożyczonego sprzętu (`400`), zwrot (`200`), usunięcie (`204`) oraz reset stanu początkowego (`200`).

---

## Baza danych

Wybór bazy danych odbywa się wyłącznie przez zmienne środowiskowe w pliku `.env` (wzór w [`.env.example`](.env.example)), wczytywane przez `ConfigModule.forRoot()` przed `TypeOrmModule.forRootAsync({ useFactory: databaseConfig })` w `src/app.module.ts` i `src/database.config.ts`. Pliki `.env` oraz `*.sqlite` są wykluczone z Gita w `.gitignore`.

### Tryb domyślny: SQLite

```dotenv
DB_TYPE=sqlite
SQLITE_DATABASE=uws.sqlite
```

Aplikacja tworzy lokalny plik `uws.sqlite` automatycznie przy pierwszym uruchomieniu.

### Przełączenie na PostgreSQL

1. **Opcja A — Docker (jak na zajęciach):**

```bash
docker run -d --name uws-db \
  -e POSTGRES_USER=uws \
  -e POSTGRES_PASSWORD=uws \
  -e POSTGRES_DB=uws \
  -p 5432:5432 \
  postgres:18
```

2. **Opcja B — lokalny serwer PostgreSQL (`psql`):**

```sql
CREATE USER uws WITH PASSWORD 'uws';
CREATE DATABASE uws OWNER uws;
```

3. Ustaw w pliku `.env`:

```dotenv
DB_TYPE=postgres
DATABASE_URL=postgres://uws:uws@localhost:5432/uws
```

---

## Uruchomienie

```bash
npm install
cp .env.example .env
npm run start:dev
```

Po uruchomieniu aplikacja jest dostępna pod adresem `http://localhost:3000` (przekierowanie na `/equipment`), a API JSON pod `http://localhost:3000/api/equipment`.

---

## Testy

```bash
npm test
```

Testy w `src/equipment/equipment.service.spec.ts` uruchamiają rzeczywisty `EquipmentService` na bazie SQLite w pamięci (`':memory:'`) i weryfikują:

1. Statystyki na pustej bazie (`total: 0`, `byCategory: []`, `averageDailyPenaltyRate: null`).
2. Zliczanie statusów, procent dostępności, grupowanie i sortowanie kategorii (przy remisie alfabetycznie) oraz sumę/średnią stawek `real`.
3. Obsługę polskiego przecinka (`12,5` -> `12.5`) i normalizację kodu QR / punktu odbioru.
4. Zwracanie wszystkich błędów walidacji naraz.
5. Unikalność kodu QR bez rozróżniania wielkości liter i działanie `ignoreId` podczas edycji.
6. Wypożyczenie dostępnego sprzętu (`DOSTEPNY` -> `WYPOZYCZONY`).
7. Blokadę wypożyczenia sprzętu już wypożyczonego (`WYPOZYCZONY`).
8. Blokadę wypożyczenia sprzętu w serwisie (`SERWIS`).
9. Zwrot wypożyczonego sprzętu oraz odrzucenie zwrotu dla sprzętu dostępnego.
10. Blokadę usunięcia sprzętu wypożyczonego przy jednoczesnym zezwoleniu na usunięcie sprzętu dostępnego i w serwisie.
11. Przywrócenie stanu początkowego (`reset()`) — 6 rekordów startowych oraz reset licznika ID.
