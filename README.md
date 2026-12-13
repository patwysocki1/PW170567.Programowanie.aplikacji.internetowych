# Uczelniana Wypożyczalnia Sprzętu (UWS)

Projekt zaliczeniowy z przedmiotu **Programowanie aplikacji internetowych MVC** (prowadzący: Piotr Węgrzyn).  
Dziedzina aplikacji jest spójna z dokumentacją projektową UWS (`architektura.md`): system zarządza katalogiem egzemplarzy sprzętu uczelnianego oznaczonych unikalnymi kodami QR, punktami odbioru, stawkami kar za zwłokę oraz cyklem wypożyczeń i zwrotów.

---

## 1. Cel projektu i zakres wymagań

Celem projektu jest zbudowanie kompletnej aplikacji serwerowej w architekturze **MVC (Model–View–Controller)** z wyraźnym rozdziałem warstw (*Separation of Concerns*), obsługą dwóch widoków na wspólnym Modelu (strony HTML w EJS oraz API JSON), przełączalnym źródłem danych (SQLite / PostgreSQL) oraz automatycznymi testami logiki domenowej.

### Zrealizowane wymagania funkcjonalne
- Przegląd katalogu egzemplarzy (`GET /equipment`, `GET /api/equipment`) oraz szczegółów pojedynczego egzemplarza (`GET /equipment/:id`, `GET /api/equipment/:id`).
- Dodawanie nowego sprzętu z wielopolową walidacją po stronie Modelu (`POST /equipment`, `POST /api/equipment`).
- Edycja istniejącego sprzętu z zachowaniem unikalności kodu QR dla innych rekordów (`GET/POST /equipment/:id/edit`, `PUT /api/equipment/:id`).
- Cykl wypożyczenia i zwrotu egzemplarza z wymuszaniem reguł domenowych (`POST .../rent`, `POST .../return`).
- Usuwanie sprzętu z blokadą dla egzemplarzy aktualnie wypożyczonych (`POST /equipment/:id/delete`, `DELETE /api/equipment/:id`).
- Wyliczanie statystyk katalogu w czasie rzeczywistym (`stats()` — stany liczbowe, procent dostępności, rozkład kategorii, suma i średnia stawek kar).
- Przywracanie stanu początkowego bazy z resetem sekwencji identyfikatorów (`POST /equipment/reset`, `POST /api/equipment/reset`).

### Zrealizowane wymagania niefunkcjonalne
- **Ścisłe granice MVC:** logika biznesowa, walidacja i komunikacja z bazą wyłącznie w serwisie; chude kontrolery; pasywne widoki EJS.
- **Wzorzec PRG (Post/Redirect/Get):** każda operacja modyfikująca stan w interfejsie HTML używa `POST` i po sukcesie przekierowuje (`302`), co zapobiega ponownemu wysłaniu formularza przy odświeżeniu strony.
- **Bezpieczeństwo widoków (ochrona przed XSS):** wszystkie dane w szablonach EJS są renderowane przez `<%= ... %>` (automatyczne escapowanie HTML).
- **Konfiguracja poza kodem:** wybór silnika bazy danych (SQLite / PostgreSQL) wyłącznie przez plik `.env`, bez modyfikacji kodu domenowego i widoków.
- **Testowalność:** zestaw 11 testów automatycznych w Vitest na izolowanej bazie SQLite w pamięci (`':memory:'`).

---

## 2. Architektura MVC, stack technologiczny i struktura projektu

### Stack technologiczny
- **Runtime i język:** Node.js + TypeScript (`~6.0.2`)
- **Backend (M + C):** NestJS (`^12.0.1`) + TypeORM (`^0.3.20`) + `@nestjs/config` (`^12.1.0`)
- **Widok HTML (V):** EJS (`^7.0.2`) + statyczne style w `public/style.css`
- **Drugi widok (V):** REST API JSON (`/api/equipment`) współdzielące ten sam `EquipmentService`
- **Bazy danych:** SQLite (`better-sqlite3` `^12.0.0`, domyślnie) oraz PostgreSQL (`pg` `^8.20.0`)
- **Testy:** Vitest (`^5.1.0`) + `unplugin-swc` (`^2.0.0`) + `@nestjs/testing`

### Przepływ danych i granice warstw

```mermaid
flowchart LR
  Browser["Przeglądarka (HTML / PRG)"] -->|"GET / POST"| HtmlCtrl["EquipmentController + AppController"]
  Postman["Klient HTTP / Postman (JSON)"] -->|"GET / POST / PUT / DELETE"| ApiCtrl["EquipmentApiController"]
  HtmlCtrl -->|"renderuje dane (EJS)"| Views["Widoki EJS (views/) + style.css"]
  HtmlCtrl -->|"wywołuje metody"| Service["EquipmentService (Model: reguły, walidacja, statystyki)"]
  ApiCtrl -->|"wywołuje te same metody"| Service
  Service -->|"Repository dla Equipment"| TypeORM["TypeORM + databaseConfig (.env)"]
  TypeORM -->|"DB_TYPE=sqlite"| SQLite["SQLite (uws.sqlite / :memory:)"]
  TypeORM -->|"DB_TYPE=postgres"| Postgres["PostgreSQL (DATABASE_URL)"]
```

| Warstwa | Pliki | Odpowiedzialność | Czego świadomie nie robi |
|---|---|---|---|
| **Model (M)** | `src/equipment/equipment.entity.ts`, `src/equipment/equipment.service.ts` | Definicja encji i typów, repozytorium TypeORM, 6 rekordów startowych (`onModuleInit`), `reset()`, pojedyncza metoda `validate(input, ignoreId?)`, reguły wypożyczenia/zwrotu/usuwania oraz `stats()`. | Nie zna adresów URL, kodów HTTP, `Response` Expressa ani szablonów HTML. |
| **Kontroler (C)** | `src/app.controller.ts`, `src/equipment/equipment.controller.ts`, `src/equipment/equipment-api.controller.ts` | Odbiera `@Body()` i `@Param('id', ParseIntPipe)`, deleguje operację do `EquipmentService`, dobiera odpowiedź: render widoku EJS, przekierowanie `302`, status `400`/`404` lub odpowiedź JSON (`200`/`201`/`204`/`400`/`404`). | Nie ma pętli biznesowych, list dozwolonych wartości, walidacji pól ani bezpośrednich zapytań do bazy. |
| **Widok (V)** | `views/equipment/*.ejs`, `views/partials/*.ejs`, `public/style.css` | Prezentuje dane przekazane przez kontroler za pomocą `<%= %>`, wyświetla komunikaty błędów i zachowuje wartości formularzy po błędzie `400`. | Nie wykonuje obliczeń domenowych, nie wywołuje serwisu i nie porównuje reguł biznesowych. |

### Struktura plików projektu

```text
.
├── .env.example                          # Szablon zmiennych środowiskowych (SQLite / PostgreSQL)
├── .gitignore                            # Wykluczenia z Gita (.env, *.sqlite, dist/, node_modules/)
├── nest-cli.json                         # Konfiguracja Nest CLI (sourceRoot: src)
├── package.json                          # Zależności i skrypty npm (start, build, test)
├── tsconfig.json / tsconfig.build.json   # Konfiguracja kompilatora TypeScript
├── vitest.config.ts                      # Konfiguracja Vitest + unplugin-swc (globals: true)
├── postman/
│   └── uws-api.postman_collection.json   # Kolekcja 13 żądań API dla Postmana
├── public/
│   └── style.css                         # Arkusz stylów dla widoków EJS
├── views/
│   ├── partials/
│   │   ├── header.ejs                    # Nagłówek strony, nawigacja i podpięcie style.css
│   │   └── footer.ejs                    # Stopka aplikacji
│   └── equipment/
│       ├── index.ejs                     # Katalog, statystyki, akcje i formularz dodawania
│       ├── show.ejs                      # Szczegóły egzemplarza i akcje stanowe
│       └── edit.ejs                      # Formularz edycji egzemplarza
└── src/
    ├── main.ts                           # Bootstrap NestJS, konfiguracja EJS i plików statycznych
    ├── app.module.ts                     # Główny moduł: ConfigModule przed TypeOrmModule
    ├── app.controller.ts                 # Przekierowanie "/" -> "/equipment"
    ├── database.config.ts                # Fabryka konfiguracji TypeORM z process.env
    └── equipment/
        ├── equipment.entity.ts           # Encja Equipment, stałe domenowe i typy wyników
        ├── equipment.module.ts           # Moduł spajający encję, serwis i oba kontrolery
        ├── equipment.service.ts          # Logika biznesowa, walidacja, seed i statystyki
        ├── equipment.controller.ts       # Kontroler HTML (widoki EJS + PRG)
        ├── equipment-api.controller.ts   # Kontroler API JSON (/api/equipment)
        └── equipment.service.spec.ts     # Testy jednostkowe/integracyjne serwisu (SQLite :memory:)
```

---

## 3. Model danych — encja `Equipment` i dane startowe

Główna encja [`Equipment`](src/equipment/equipment.entity.ts) przechowuje ewidencję pojedynczych egzemplarzy sprzętu uczelnianego:

| Pole | Typ TS | Typ / ograniczenie SQL | Rola domenowa i zasady |
|---|---|---|---|
| `id` | `number` | `PrimaryGeneratedColumn` | Klucz główny nadawany automatycznie przez bazę. |
| `name` | `string` | `varchar(100)` | Nazwa modelu sprzętu (3–100 znaków). |
| `qrCode` | `string` | `varchar(40)`, `unique` | Unikalny kod QR egzemplarza (4–40 znaków, `[A-Z0-9-]`, np. `UWS-LAP-014`). |
| `category` | `string` | `varchar(40)` | **Pole do grupowania** w statystykach (`EQUIPMENT_CATEGORIES`). |
| `pickupPoint` | `string` | `varchar(40)` | Punkt odbioru na uczelni (2–40 znaków, np. `B-104`, `A-201`, `C-012`). |
| `dailyPenaltyRate` | `number` | `real` | **Pole liczbowe:** dzienna stawka kary w zł (1–200). Użyto `real` zamiast `decimal`, aby PostgreSQL zwracał typ `number`, a nie tekst. |
| `status` | `EquipmentStatus` | `varchar(20)`, default `'DOSTEPNY'` | Status cyklu życia egzemplarza (`EQUIPMENT_STATUSES`). |
| `borrower` | `string \| null` | `varchar(80)`, `nullable` | Dane wypożyczającego (wymagane dla `WYPOZYCZONY`, czyszczone przy innych statusach). |

### Stałe słownikowe w `equipment.entity.ts`
- **`EQUIPMENT_CATEGORIES`:** `'Laptopy'`, `'Projektory'`, `'Aparaty'`, `'Audio'`, `'Akcesoria'`
- **`EQUIPMENT_STATUSES`:** `'DOSTEPNY'`, `'WYPOZYCZONY'`, `'SERWIS'`
- **`EQUIPMENT_STATUS_LABELS`:** mapa etykiet dla widoku (`Dostępny`, `Wypożyczony`, `Serwis`)

### Dane startowe, sortowanie i `reset()`
- Przy pierwszym uruchomieniu na pustej bazie metoda `onModuleInit()` w [`EquipmentService`](src/equipment/equipment.service.ts) sprawdza `count()` i zapisuje **6 rekordów startowych** (2 laptopy, projektor, aparat, zestaw audio, tablet graficzny — w różnych statusach: 3 dostępne, 2 wypożyczone, 1 w serwisie).
- Lista pobierana przez `findAll()` jest zawsze sortowana rosnąco po identyfikatorze (`order: { id: 'ASC' }`).
- Metoda `reset()` czyści tabelę i przywraca licznik ID (`TRUNCATE TABLE "equipment" RESTART IDENTITY` dla PostgreSQL oraz `clear()` + usunięcie wpisu z `sqlite_sequence` dla SQLite), a następnie ponownie zapisuje 6 rekordów startowych.

---

## 4. Walidacja, reguły biznesowe i statystyki

### Jedna wspólna walidacja (`validate(input, ignoreId?)`)
Zarówno dodawanie (`create`), jak i edycja (`update`) korzystają z tej samej prywatnej metody `validate(input, ignoreId?)` w `EquipmentService`. Walidator zbiera **wszystkie błędy naraz** (zamiast przerywać na pierwszym błędzie) i przy edycji pomija sprawdzany rekord dzięki parametrowi `ignoreId`.

| Pole | Normalizacja przed sprawdzeniem | Warunek poprawności | Komunikat błędu |
|---|---|---|---|
| `name` | `trim()` | Długość 3–100 znaków | `Nazwa sprzętu musi mieć od 3 do 100 znaków.` |
| `qrCode` | `trim().toUpperCase()` | Długość 4–40, znaki `A-Z`, `0-9`, `-` | `Kod QR musi mieć od 4 do 40 znaków i zawierać wyłącznie litery, cyfry oraz myślniki (np. UWS-LAP-025).` |
| `qrCode` (unikalność) | porównanie `toLowerCase()`, z pominięciem `ignoreId` | Brak innego rekordu o takim samym kodzie | `Egzemplarz o takim kodzie QR już istnieje.` |
| `category` | `trim()` | Wartość z `EQUIPMENT_CATEGORIES` | `Kategoria musi być jedną z: Laptopy, Projektory, Aparaty, Audio, Akcesoria.` |
| `pickupPoint` | `trim().toUpperCase()` | Długość 2–40 znaków | `Punkt odbioru musi mieć od 2 do 40 znaków (np. B-104).` |
| `dailyPenaltyRate` | `trim().replace(',', '.')` (obsługa polskiego przecinka) | Liczba skończona z przedziału `1..200`, zaokrąglona do `0.01` | `Dzienna stawka kary musi być liczbą od 1 do 200 zł.` |
| `status` | `trim().toUpperCase()`, domyślnie `'DOSTEPNY'` | Wartość z `EQUIPMENT_STATUSES` | `Status musi być jednym z: DOSTEPNY, WYPOZYCZONY, SERWIS.` |
| `borrower` | `trim()` lub `null` | Dla `WYPOZYCZONY` wymagane 2–80 znaków; dla pozostałych ustawiane na `null` | `Dla wypożyczonego sprzętu należy podać wypożyczającego (2–80 znaków).` |

### Reguły biznesowe cyklu życia sprzętu
1. **Wypożyczenie (`rent(id, borrowerInput?)`):**
   - Blokuje wypożyczenie egzemplarza o statusie `WYPOZYCZONY` (*„Nie można wypożyczyć sprzętu, który jest już wypożyczony.”*) oraz `SERWIS` (*„Nie można wypożyczyć sprzętu znajdującego się w serwisie.”*).
   - Jeśli podano `borrowerInput`, wymaga 2–80 znaków; przy pustym polu wpisuje domyślnie `'Student UWS'`.
2. **Zwrot (`returnEquipment(id)`):**
   - Przyjmuje zwrot wyłącznie dla egzemplarzy o statusie `WYPOZYCZONY` (inaczej błąd: *„Można zwrócić wyłącznie sprzęt o statusie WYPOZYCZONY.”*).
   - Zmienia status na `DOSTEPNY` i zeruje pole `borrower` na `null`.
3. **Usuwanie (`remove(id)`):**
   - Blokuje usunięcie egzemplarza o statusie `WYPOZYCZONY` (*„Nie można usunąć wypożyczonego sprzętu. Najpierw przyjmij zwrot.”*).
   - Zezwala na usunięcie egzemplarzy `DOSTEPNY` oraz `SERWIS`.

### Statystyki (`stats()`)
Metoda `stats()` wylicza w Modelu obiekt `EquipmentStats`:
- `total`, `available`, `rented`, `inService` — liczebność katalogu oraz poszczególnych statusów,
- `availabilityPercent` — procent dostępnego sprzętu (`Math.round((available / total) * 100)`, `0` dla pustej bazy),
- `byCategory` — lista `{ category, count }` posortowana malejąco po liczbie egzemplarzy, a przy remisie alfabetycznie (`localeCompare(..., 'pl')`),
- `totalDailyPenaltyRate` — suma dziennych stawek kar wszystkich egzemplarzy (zaokrąglona do 2 miejsc po przecinku),
- `averageDailyPenaltyRate` — średnia stawka kary (`null`, gdy katalog jest pusty).

---

## 5. Tabela adresów (HTML i API JSON)

### Widok HTML (wzorzec PRG — zmiany stanu wyłącznie przez `POST`)

| Metoda | URL | Co robi | Odpowiedź |
|---|---|---|---|
| `GET` | `/` | Przekierowanie na katalog sprzętu | `302` -> `/equipment` |
| `GET` | `/equipment` | Lista sprzętu, statystyki i formularz dodawania | `200` (`equipment/index`) |
| `POST` | `/equipment` | Dodanie nowego sprzętu z walidacją | `302` -> `/equipment` lub `400` z błędami i zachowanymi polami |
| `GET` | `/equipment/:id` | Szczegóły egzemplarza (`ParseIntPipe`) | `200` (`equipment/show`) lub `404` |
| `GET` | `/equipment/:id/edit` | Formularz edycji egzemplarza | `200` (`equipment/edit`) lub `404` |
| `POST` | `/equipment/:id/edit` | Zapis zmian po edycji | `302` -> `/equipment/:id`, `400` z błędami i zachowanymi polami lub `404` |
| `POST` | `/equipment/:id/rent` | Wypożyczenie egzemplarza | `302` -> `/equipment`, `400` (reguła biznesowa) lub `404` |
| `POST` | `/equipment/:id/return` | Zwrot egzemplarza | `302` -> `/equipment`, `400` (reguła biznesowa) lub `404` |
| `POST` | `/equipment/:id/delete` | Usunięcie egzemplarza | `302` -> `/equipment`, `400` (reguła biznesowa) lub `404` |
| `POST` | `/equipment/reset` | Przywrócenie 6 rekordów startowych i reset ID | `302` -> `/equipment` |

### Drugi widok: API JSON (`/api/equipment`)

> [!NOTE]
> Trasa `GET /api/equipment/stats` jest zdefiniowana przed `GET /api/equipment/:id`, aby NestJS nie próbował przekazać słowa `"stats"` do `ParseIntPipe`.

| Metoda | URL | Co robi | Odpowiedź |
|---|---|---|---|
| `GET` | `/api/equipment` | Lista wszystkich egzemplarzy | `200 OK` (JSON) |
| `GET` | `/api/equipment/stats` | Statystyki katalogu | `200 OK` (JSON) |
| `GET` | `/api/equipment/:id` | Szczegóły jednego egzemplarza | `200 OK` lub `404 Not Found` |
| `POST` | `/api/equipment` | Dodanie egzemplarza | `201 Created` lub `400 Bad Request` |
| `PUT` | `/api/equipment/:id` | Edycja egzemplarza | `200 OK`, `400 Bad Request` lub `404 Not Found` |
| `POST` | `/api/equipment/:id/rent` | Wypożyczenie egzemplarza | `200 OK`, `400 Bad Request` lub `404 Not Found` |
| `POST` | `/api/equipment/:id/return` | Zwrot egzemplarza | `200 OK`, `400 Bad Request` lub `404 Not Found` |
| `DELETE` | `/api/equipment/:id` | Usunięcie egzemplarza | `204 No Content`, `400 Bad Request` lub `404 Not Found` |
| `POST` | `/api/equipment/reset` | Przywrócenie 6 rekordów startowych i reset ID | `200 OK` (JSON) |

### Przykładowe żądania i odpowiedzi API JSON

1. **`GET /api/equipment/stats` (`200 OK` na 6 rekordach startowych):**

```json
{
  "total": 6,
  "available": 3,
  "rented": 2,
  "inService": 1,
  "availabilityPercent": 50,
  "byCategory": [
    { "category": "Laptopy", "count": 2 },
    { "category": "Akcesoria", "count": 1 },
    { "category": "Aparaty", "count": 1 },
    { "category": "Audio", "count": 1 },
    { "category": "Projektory", "count": 1 }
  ],
  "totalDailyPenaltyRate": 98,
  "averageDailyPenaltyRate": 16.33
}
```

2. **`POST /api/equipment` (`201 Created`):**

Żądanie:
```json
{
  "name": "Mikrofon Shure SM7B",
  "qrCode": "UWS-AUD-099",
  "category": "Audio",
  "pickupPoint": "C-012",
  "dailyPenaltyRate": 18.5,
  "status": "DOSTEPNY"
}
```
Odpowiedź (`201 Created`):
```json
{
  "id": 7,
  "name": "Mikrofon Shure SM7B",
  "qrCode": "UWS-AUD-099",
  "category": "Audio",
  "pickupPoint": "C-012",
  "dailyPenaltyRate": 18.5,
  "status": "DOSTEPNY",
  "borrower": null
}
```

3. **`POST /api/equipment` z błędnymi danymi (`400 Bad Request`):**

```json
{
  "message": [
    "Nazwa sprzętu musi mieć od 3 do 100 znaków.",
    "Kod QR musi mieć od 4 do 40 znaków i zawierać wyłącznie litery, cyfry oraz myślniki (np. UWS-LAP-025).",
    "Kategoria musi być jedną z: Laptopy, Projektory, Aparaty, Audio, Akcesoria.",
    "Punkt odbioru musi mieć od 2 do 40 znaków (np. B-104).",
    "Dzienna stawka kary musi być liczbą od 1 do 200 zł."
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

4. **`DELETE /api/equipment/2` dla wypożyczonego sprzętu (`400 Bad Request`):**

```json
{
  "message": [
    "Nie można usunąć wypożyczonego sprzętu. Najpierw przyjmij zwrot."
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

### Kolekcja Postmana
Gotowa kolekcja znajduje się w pliku [`postman/uws-api.postman_collection.json`](postman/uws-api.postman_collection.json). Zawiera zmienną `baseUrl = http://localhost:3000` oraz komplet 13 żądań:
1. `Lista sprzętu (GET 200)` — `GET /api/equipment`
2. `Statystyki katalogu (GET 200)` — `GET /api/equipment/stats`
3. `Szczegóły sprzętu id=1 (GET 200)` — `GET /api/equipment/1`
4. `Brakujący sprzęt id=999 (GET 404)` — `GET /api/equipment/999`
5. `Dodaj sprzęt (POST 201)` — `POST /api/equipment`
6. `Błąd walidacji przy dodawaniu (POST 400)` — `POST /api/equipment`
7. `Edytuj sprzęt id=7 (PUT 200)` — `PUT /api/equipment/7`
8. `Wypożycz sprzęt id=7 (POST 200)` — `POST /api/equipment/7/rent`
9. `Ponowne wypożyczenie id=7 (POST 400)` — `POST /api/equipment/7/rent`
10. `Próba usunięcia wypożyczonego id=7 (DELETE 400)` — `DELETE /api/equipment/7`
11. `Zwrot sprzętu id=7 (POST 200)` — `POST /api/equipment/7/return`
12. `Usunięcie dostępnego sprzętu id=7 (DELETE 204)` — `DELETE /api/equipment/7`
13. `Przywróć stan początkowy (POST 200)` — `POST /api/equipment/reset`

---

## 6. Baza danych (SQLite i PostgreSQL przez `.env`)

Wybór bazy danych odbywa się wyłącznie przez zmienne środowiskowe w pliku `.env` (wzór w [`.env.example`](.env.example)), wczytywane przez `ConfigModule.forRoot()` przed `TypeOrmModule.forRootAsync({ useFactory: databaseConfig })` w [`src/app.module.ts`](src/app.module.ts) i [`src/database.config.ts`](src/database.config.ts). Pliki `.env` oraz `*.sqlite` są wykluczone z Gita w [`.gitignore`](.gitignore).

### Tryb domyślny: SQLite

```dotenv
DB_TYPE=sqlite
SQLITE_DATABASE=uws.sqlite
```

Aplikacja tworzy lokalny plik `uws.sqlite` automatycznie przy pierwszym uruchomieniu (bez instalacji zewnętrznego serwera bazy).

### Przełączenie na PostgreSQL (bez zmian w kodzie)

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

Po restarcie aplikacji (`npm run start:dev`) TypeORM tworzy tabelę `equipment` w PostgreSQL, zapisuje 6 rekordów startowych, a strona HTML i API JSON działają na tym samym kodzie bez zmian w `src/equipment/` oraz `views/`.

---

## 7. Uruchomienie i skrypty npm

```bash
npm install
cp .env.example .env
npm run start:dev
```

Po uruchomieniu aplikacja jest dostępna pod adresem `http://localhost:3000` (przekierowanie na `/equipment`), a API JSON pod `http://localhost:3000/api/equipment`.

| Skrypt | Polecenie | Zastosowanie |
|---|---|---|
| `npm run start:dev` | `nest start --watch` | Tryb deweloperski z automatycznym przeładowaniem |
| `npm run build` | `nest build` | Kompilacja TypeScript do katalogu `dist/` |
| `npm start` | `nest start` | Jednorazowe uruchomienie aplikacji |
| `npm run start:prod` | `node dist/main` | Uruchomienie skompilowanej wersji z `dist/` |
| `npm test` | `vitest run` | Jednorazowe uruchomienie testów automatycznych |
| `npm run test:watch` | `vitest` | Uruchomienie testów w trybie obserwowania zmian |

---

## 8. Testy automatyczne

```bash
npm test
```

Testy w [`src/equipment/equipment.service.spec.ts`](src/equipment/equipment.service.spec.ts) (konfiguracja w [`vitest.config.ts`](vitest.config.ts)) uruchamiają rzeczywisty `EquipmentService` w `Test.createTestingModule` na izolowanej bazie SQLite w pamięci (`':memory:'`). Przed każdym testem tworzona jest czysta baza (`compile()` nie wywołuje `onModuleInit()`, więc dane testowe są jawnie tworzone w testach), a po teście zamykana (`moduleRef.close()`).

| Lp. | Obszar | Co weryfikuje test |
|---|---|---|
| 1 | Statystyki (brzegowy) | Wyzerowane statystyki i `averageDailyPenaltyRate: null` na pustej bazie |
| 2 | Statystyki i typ `real` | Zliczanie statusów, `availabilityPercent`, sortowanie `byCategory` malejąco (przy remisie alfabetycznie po polsku), sumę i średnią stawek `real` |
| 3 | Walidacja i normalizacja | Akceptacja polskiego przecinka (`12,5` -> `12.5`), normalizacja `qrCode` i `pickupPoint` na wielkie litery |
| 4 | Walidacja wielu pól | Zbieranie i zwracanie wszystkich 6 komunikatów błędów naraz |
| 5 | Unikalność QR i `ignoreId` | Wykrywanie duplikatu QR bez rozróżniania wielkości liter przy `create()` i `update()`, zezwolenie na zachowanie własnego kodu dzięki `ignoreId` |
| 6 | Reguła wypożyczenia | Wypożyczenie dostępnego sprzętu (`DOSTEPNY` -> `WYPOZYCZONY`) i zapisanie wypożyczającego |
| 7 | Reguła wypożyczenia (blokada) | Odrzucenie wypożyczenia sprzętu już mającego status `WYPOZYCZONY` |
| 8 | Reguła wypożyczenia (serwis) | Odrzucenie wypożyczenia sprzętu będącego w statusie `SERWIS` |
| 9 | Reguła zwrotu | Przywrócenie statusu `DOSTEPNY` i wyczyszczenie `borrower` oraz odrzucenie zwrotu sprzętu niewypożyczonego |
| 10 | Reguła usuwania | Blokada usunięcia sprzętu `WYPOZYCZONY` przy jednoczesnym zezwoleniu na usunięcie sprzętu `DOSTEPNY` i `SERWIS` |
| 11 | Reset stanu początkowego | Przywrócenie 6 rekordów startowych przez `reset()` oraz reset licznika ID (`id === 1`) |

**Wynik uruchomienia (`npm test`):** `Test Files 1 passed (1)`, `Tests 11 passed (11)`.
