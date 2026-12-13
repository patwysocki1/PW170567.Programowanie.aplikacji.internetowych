# Prezentacja projektu UWS — ściąga krok po kroku (co klikać i co mówić)

Ten plik tłumaczy prostym językiem, jak działa Twój projekt **Uczelniana Wypożyczalnia Sprzętu (UWS)** i prowadzi Cię przez cały 5–7 minutowy pokaz na zajęciach zaliczeniowych, wraz z gotowymi odpowiedziami na pytania prowadzącego.

---

## 1. Szybkie wyjaśnienie: „O co właściwie chodzi w tym projekcie?”

### Co to za aplikacja?
To system dla **Uczelnianej Wypożyczalni Sprzętu (UWS)**. Zarządza listą konkretnych egzemplarzy sprzętu na uczelni (laptopy, projektory, aparaty, sprzęt audio, akcesoria). Każdy egzemplarz ma:
- nazwę modelu (`name`),
- unikalny kod QR (`qrCode`, np. `UWS-LAP-014`),
- kategorię (`category`, np. `Laptopy`) — używaną do grupowania w statystykach,
- punkt odbioru (`pickupPoint`, np. `B-104`),
- dzienną stawkę kary za przetrzymanie (`dailyPenaltyRate`, w zł),
- status (`DOSTEPNY`, `WYPOZYCZONY`, `SERWIS`),
- wypożyczającego (`borrower`, wpisywanego gdy status to `WYPOZYCZONY`).

Przy pierwszym starcie na pustej bazie aplikacja sama wrzuca **6 przykładowych egzemplarzy**, żeby od razu było co pokazywać.

### Jak działa tu MVC (najprościej jak się da)?
Wyobraź sobie restaurację:
1. **Model („mózg i magazyn”)** — pliki `src/equipment/equipment.entity.ts` oraz `src/equipment/equipment.service.ts`:
   - Wie, jak wygląda tabela w bazie (`Equipment`).
   - Pilnuje wszystkich reguł: czy kod QR nie jest zdublowany, czy stawka kary mieści się w `1–200`, czy można wypożyczyć albo usunąć sprzęt, i liczy wszystkie statystyki (`stats()`).
   - **Nie ma pojęcia o HTML-u, przeglądarce ani kodach HTTP.**
2. **Kontroler („kelner / łącznik”)** — pliki `src/equipment/equipment.controller.ts` (dla strony WWW) oraz `src/equipment/equipment-api.controller.ts` (dla API JSON):
   - Odbiera żądanie od użytkownika (`@Body()`, `@Param()`), woła odpowiednią metodę w `EquipmentService`, a potem mówi: *„pokaż ten widok EJS”*, *„przekieruj na `/equipment`”* albo *„zwróć JSON i kod 200 / 201 / 400 / 404”*.
   - **Nie ma w sobie żadnych pętli, walidacji ani obliczeń** (tzw. chudy kontroler).
3. **Widok („wygląd”)** — pliki `views/equipment/*.ejs` (plus `views/partials/*.ejs` i `public/style.css`):
   - Dostaje gotowe dane od kontrolera i tylko je wyświetla przez `<%= ... %>` (co przy okazji chroni przed XSS).
   - **Nic nie liczy sam** — nawet procent dostępności i sumę kar dostaje już policzone z `EquipmentService`.
   - **Drugi widok to API JSON** (`/api/equipment`) — korzysta dokładnie z tego samego `EquipmentService`, tylko zamiast HTML oddaje JSON.

### 6 plików, które warto mieć otwarte w edytorze przed pokazem
1. `src/equipment/equipment.entity.ts` — encja (pola tabeli) i stałe (`EQUIPMENT_CATEGORIES`, `EQUIPMENT_STATUSES`).
2. `src/equipment/equipment.service.ts` — cała logika, `validate()`, `rent()`, `returnEquipment()`, `remove()`, `stats()`, `reset()`.
3. `src/equipment/equipment.controller.ts` — kontroler HTML (widoki EJS + PRG).
4. `src/equipment/equipment-api.controller.ts` — kontroler API JSON (`/api/equipment`).
5. `views/equipment/index.ejs` — główna strona katalogu (żeby pokazać, że widok tylko wyświetla).
6. `src/database.config.ts` i `.env.example` — przełączanie SQLite ↔ PostgreSQL bez ruszania kodu.

---

## 2. Checklista przygotowania (5 minut przed prezentacją)

1. **Uruchom serwer aplikacji w terminalu:**
   ```bash
   npm run start:dev
   ```
   Poczekaj, aż zobaczysz w terminalu log startowy NestJS (aplikacja słucha na porcie `3000`).
2. **Otwórz przeglądarkę:** wejdź na `http://localhost:3000` (powinno automatycznie przekierować na `http://localhost:3000/equipment`).
3. **Przygotuj Postmana:**
   - Zaimportuj plik `postman/uws-api.postman_collection.json`.
   - Upewnij się, że zmienna kolekcji `baseUrl` ma wartość `http://localhost:3000`.
4. **Sprawdź testy przed pokazem (w drugim oknie terminala):**
   ```bash
   npm test
   ```
   Powinno wypisać `Tests 11 passed (11)`.
5. *(Opcjonalnie — gdyby prowadzący chciał zobaczyć działający PostgreSQL na żywo)*:
   - Uruchom kontener z Postgresa:
     ```bash
     docker run -d --name uws-db -e POSTGRES_USER=uws -e POSTGRES_PASSWORD=uws -e POSTGRES_DB=uws -p 5432:5432 postgres:18
     ```
     *(jeśli kontener już istnieje z poprzednich zajęć: `docker start uws-db`)*.
   - Zmień w pliku `.env` linię `DB_TYPE=sqlite` na `DB_TYPE=postgres` (i upewnij się, że `DATABASE_URL=postgres://uws:uws@localhost:5432/uws` jest odkomentowane), po czym zrestartuj `npm run start:dev`.
   - Na sam koniec w razie potrzeby wrócisz jedną linijką w `.env` z powrotem na `DB_TYPE=sqlite`.

---

## 3. Gotowy scenariusz prezentacji (ok. 5–7 minut)

> Wskazówka: przed samym pokazem możesz kliknąć przycisk **„Przywróć stan początkowy”** na dole strony, żeby mieć czyste 6 rekordów startowych (ID 1–6).

---

### Krok 1: Start, dziedzina i granice MVC (ok. 1 min)

**Co klikasz / pokazujesz:**
- Pokazujesz przeglądarkę na `http://localhost:3000/equipment`.
- Przełączasz się na chwilę do edytora i wskazujesz strukturę folderu `src/equipment/` oraz `views/equipment/`.

**Co mówisz:**
> „Mój projekt to **Uczelniana Wypożyczalnia Sprzętu (UWS)**. System zarządza egzemplarzami sprzętu uczelnianego — każdy ma kod QR, kategorię, punkt odbioru, dzienną stawkę kary i status (`DOSTEPNY`, `WYPOZYCZONY`, `SERWIS`).
>
> Projekt jest zbudowany ściśle według **MVC w NestJS + TypeORM + EJS**:
> - w `equipment.entity.ts` i `equipment.service.ts` jest cały **Model** — tabela w bazie, dane startowe, walidacja, reguły biznesowe i statystyki,
> - w `equipment.controller.ts` i `equipment-api.controller.ts` są chude **Kontrolery** — tylko odbierają żądanie i wybierają widok albo JSON,
> - w `views/equipment/` są **Widoki EJS**, które wyłącznie wyświetlają gotowe dane przez `<%= %>` i nie mają żadnych obliczeń.”

---

### Krok 2: Demo strony HTML — statystyki, walidacja `400`, PRG `302` i edycja (ok. 1,5 min)

**Co klikasz / pokazujesz:**
1. Wskaż górne kafelki ze statystykami na `/equipment` (`Razem: 6`, `Dostępne: 3 (50%)`, `Wypożyczone: 2`, `W serwisie: 1`, `Suma stawek kar: 98 zł/dzień`) oraz listę kategorii poniżej.
2. Zjedź do formularza **„Dodaj nowy sprzęt”**, wpisz celowo błędne dane (np. nazwa `"ab"`, kod QR `"?"`, pusta kategoria, stawka `"0"`) i kliknij **Dodaj**. *(Możesz otworzyć DevTools `F12 -> Network`, żeby było widać status `400`).*
3. Pokaż czerwony box z kilkoma błędami naraz oraz to, że wpisane wcześniej pola zostały zachowane w formularzu.
4. Popraw dane na poprawne, np.:
   - Nazwa modelu: `Mikrofon Shure SM7B`
   - Kod QR: `UWS-AUD-099`
   - Kategoria: `Audio`
   - Punkt odbioru: `C-012`
   - Stawka kary: **`12,5`** *(z polskim przecinkiem!)*
   - Status: `Dostępny`
   Kliknij **Dodaj**. Pokaż, że pozycja dodała się jako `12.5 zł/dzień`, statystyki wzrosły (`Razem: 7`), a w Network było przekierowanie `302 -> /equipment` (PRG).
5. Kliknij nazwę dodanego sprzętu, żeby wejść w szczegóły (`/equipment/7`), a potem **Edytuj** -> zmień np. nazwę i kliknij **Zapisz zmiany** (wraca na stronę szczegółów).

**Co mówisz:**
> „Na górze widać statystyki policzone w `EquipmentService.stats()`.
>
> Kiedy wyślę formularz z kilkoma błędami naraz, jedna metoda `validate()` w serwisie zbiera wszystkie komunikaty błędów jednocześnie, kontroler zwraca status `400` i ponownie renderuje widok z zachowaniem tego, co wpisałem.
>
> Walidacja akceptuje też polski przecinek — `12,5` zamienia się na `12.5` i zapisuje w bazie. Po udanym zapisie działa wzorzec **PRG (Post/Redirect/Get)** — `POST` kończy się przekierowaniem `302`, więc odświeżenie strony nie zdubluje wpisu. Edycja korzysta z tej samej metody `validate(input, ignoreId?)`, dzięki czemu nie blokuje własnego kodu QR przy zapisie.”

---

### Krok 3: Reguły biznesowe na żywo (ok. 1 min)

**Co klikasz / pokazujesz:**
1. Wróć na `/equipment`. Przy dodanym dostępnym sprzęcie wpisz w pole `Wypożyczający` np. `Jan Kowalski` i kliknij **Wypożycz** (`POST /equipment/:id/rent`).
2. Pokaż, że status zmienił się na żółtą plakietkę `Wypożyczony`, widać `Wypożyczający: Jan Kowalski`, a przy tym rekordzie zamiast przycisku *Wypożycz* pojawił się przycisk *Zwróć*.
3. Teraz przy tym samym (wypożyczonym) sprzęcie kliknij czerwony przycisk **Usuń** (`POST /equipment/:id/delete`).
4. Pokaż czerwony komunikat błędu na górze: *„Nie można usunąć wypożyczonego sprzętu. Najpierw przyjmij zwrot.”*
5. Kliknij **Zwróć** (`POST /equipment/:id/return`), pokaż powrót do `Dostępny` i usunięcie wypożyczającego, a następnie kliknij **Usuń** — teraz sprzęt zostaje usunięty.

**Co mówisz:**
> „Wszystkie reguły cyklu życia sprzętu siedzą w serwisie, nie w kontrolerze ani w widoku:
> - nie można wypożyczyć sprzętu, który już jest wypożyczony albo jest w serwisie,
> - nie można usunąć sprzętu o statusie `WYPOZYCZONY` — najpierw trzeba przyjąć zwrot (`returnEquipment`), który przywraca status `DOSTEPNY` i czyści pole wypożyczającego.
> Wszystkie zmiany stanu idą wyłącznie przez `POST`, nigdy przez `GET`.”

---

### Krok 4: Drugi widok — API JSON w Postmanie (ok. 1–1,5 min)

**Co klikasz / pokazujesz:**
1. Przełącz się na Postmana (kolekcja `UWS - Uczelniana Wypozyczalnia Sprzetu API`).
2. Wyślij po kolei kilka kluczowych żądań:
   - **2. Statystyki katalogu (`GET /api/equipment/stats`)** -> `200 OK` (zwróć uwagę na identyczne liczby jak na stronie HTML).
   - **4. Brakujący sprzęt id=999 (`GET /api/equipment/999`)** -> `404 Not Found`.
   - **5. Dodaj sprzęt (`POST /api/equipment`)** -> `201 Created` oraz **6. Błąd walidacji (`POST /api/equipment`)** -> `400 Bad Request` z listą błędów.
   - **8. Wypożycz (`POST .../7/rent`)** -> `200 OK`, potem **10. Próba usunięcia wypożyczonego (`DELETE .../7`)** -> `400 Bad Request`.
   - **13. Przywróć stan początkowy (`POST /api/equipment/reset`)** -> `200 OK` (czyści bazę testową i przywraca 6 startowych rekordów z ID 1–6).
3. Na chwilę pokaż w edytorze plik `src/equipment/equipment-api.controller.ts`.

**Co mówisz:**
> „Drugi widok to REST API JSON pod `/api/equipment` w `EquipmentApiController`. Korzysta dokładnie z tego samego `EquipmentService`, więc wszystkie reguły walidacji, statystyki i blokady wypożyczeń są identyczne jak na stronie HTML — bez duplikowania ani jednej linii logiki.
>
> Zwracam tylko uwagę na kolejność tras: `GET /api/equipment/stats` jest zdefiniowane przed `GET /api/equipment/:id`, żeby `ParseIntPipe` nie próbował parsować słowa `stats` jako liczby. API odpowiada właściwymi kodami HTTP: `200`, `201`, `204`, `400` i `404`.”

---

### Krok 5: Przełączanie SQLite ↔ PostgreSQL przez `.env` (ok. 1 min)

**Co klikasz / pokazujesz:**
- Otwórz w edytorze `src/database.config.ts`, `src/app.module.ts`, `.env.example` i `.gitignore`.
- *(Jeśli wcześniej przygotowałeś działający PostgreSQL, możesz tu zademonstrować restart na `DB_TYPE=postgres` i odświeżyć stronę oraz Postmana.)*

**Co mówisz:**
> „Domyślnie aplikacja działa na pliku SQLite (`uws.sqlite`), ale przełączenie na PostgreSQL odbywa się wyłącznie przez zmianę zmiennych środowiskowych w `.env` — bez zmiany kodu w `src/equipment/` ani w `views/`.
>
> W `AppModule` najpierw ładuje się `ConfigModule.forRoot()`, a dopiero potem `TypeOrmModule.forRootAsync({ useFactory: databaseConfig })`. W encji stawka kary ma typ `real` zamiast `decimal`, żeby PostgreSQL zwracał ją jako liczbę (`number`), a nie tekst. Plik `.env` oraz pliki `*.sqlite` są oczywiście w `.gitignore`, a w repozytorium jest tylko szablon `.env.example`.”

---

### Krok 6: Testy automatyczne w Vitest (ok. 30 s)

**Co klikasz / pokazujesz:**
- Otwórz terminal i uruchom:
  ```bash
  npm test
  ```
- Otwórz na chwilę `src/equipment/equipment.service.spec.ts` (górne linie z `TypeOrmModule.forRoot` na `':memory:'`).

**Co mówisz:**
> „Na koniec testy automatyczne w Vitest. Uruchamiają prawdziwy `EquipmentService` na bazie SQLite w pamięci (`:memory:`), więc testy są szybkie i niezależne od lokalnego pliku bazy.
>
> Mam 11 testów sprawdzających m.in. przypadek brzegowy pustej bazy w `stats()`, sortowanie kategorii przy remisie, polski przecinek, zwracanie wszystkich błędów walidacji naraz, działanie `ignoreId`, blokady wypożyczenia, zwrotu i usuwania oraz `reset()`. Wszystkie 11 testów przechodzi na zielono.”

---

## 4. Ściągawka na pytania prowadzącego (Q&A)

1. **Gdzie masz granice warstw MVC? Czy widok lub kontroler czegoś nie liczy?**  
   Cała logika, statystyki i reguły siedzą w `EquipmentService`. Kontrolery (`EquipmentController` i `EquipmentApiController`) tylko parsują parametry (`@Body()`, `@Param('id', ParseIntPipe)`), wywołują serwis i wybierają widok, redirect albo wyjątek HTTP. Widoki `.ejs` tylko wyświetlają gotowe zmienne przez `<%= %>`.

2. **Dlaczego używasz `<%= ... %>` zamiast `<%- ... %>`?**  
   `<%= %>` automatycznie escapuje znaki specjalne HTML (`<`, `>`, `&`), więc gdyby ktoś wpisał w nazwie sprzętu np. `<script>alert(1)</script>`, przeglądarka wyświetli to jako zwykły tekst i nie wykona skryptu (ochrona przed XSS). `<%- %>` służy tylko do bezpiecznego dołączania szablonów częściowych (`include('../partials/header')`).

3. **Co to jest PRG (Post/Redirect/Get) i gdzie to widać?**  
   Po każdym udanym `POST` (dodanie, edycja, wypożyczenie, zwrot, usunięcie, reset) serwer zwraca przekierowanie `302` na adres `GET` (np. `/equipment`), zamiast od razu renderować HTML. Dzięki temu naciśnięcie F5 w przeglądarce odświeża bezpieczny `GET`, a nie wysyła formularza drugi raz. Przy błędach walidacji zwracany jest status `400` i formularz z zachowanymi danymi (`values`).

4. **Dlaczego usuwanie, wypożyczanie i zwrot są na `POST`, a nie na `GET`?**  
   Żądania `GET` mają być bezpieczne i tylko odczytywać dane. Gdyby np. `/equipment/1/delete` działało na `GET`, samo wpisanie linku w pasek adresu albo prefetch przeglądarki usunęłoby rekord z bazy. W HTML używamy formularzy `<form method="post">`, a w API REST dodatkowo `PUT` i `DELETE`.

5. **Po co jest drugi parametr `ignoreId` w `validate(input, ignoreId?)`?**  
   Metoda `validate()` pilnuje unikalności kodu QR. Przy edycji istniejącego sprzętu jego własny rekord w bazie ma już ten sam kod QR — bez `ignoreId` nie dałoby się zapisać edycji bez zmiany kodu QR. Dzięki `item.id !== ignoreId` walidator ignoruje edytowany rekord, ale dalej blokuje kolizję z każdym innym egzemplarzem.

6. **Dlaczego `GET /api/equipment/stats` musi być przed `GET /api/equipment/:id`?**  
   NestJS dopasowuje trasy od góry. Gdyby `:id` było pierwsze, żądanie `/api/equipment/stats` trafiłoby do `@Get(':id')` z `ParseIntPipe`, który odrzuciłby napis `"stats"` jako niepoprawną liczbę (`400 Bad Request`).

7. **Po co w kontrolerze jest `ParseIntPipe`?**  
   Automatycznie zamienia parametr `:id` z tekstu na liczbę (`number`), a jeśli ktoś poda w URL np. `/equipment/abc`, od razu zwraca `400 Bad Request`, zanim jeszcze zapytamy bazę danych.

8. **Dlaczego pole `dailyPenaltyRate` ma w encji typ `real`, a nie `decimal`?**  
   Sterownik `pg` (PostgreSQL) zwraca kolumny `decimal`/`numeric` jako tekst (`string`), żeby nie tracić precyzji dziesiętnej — wtedy w JSON lub obliczeniach mogłaby wyjść konkatenacja zamiast dodawania. Typ `real` jest mapowany w obu bazach (SQLite i PostgreSQL) na liczbę JS (`number`), dzięki czemu statystyki i JSON zachowują się identycznie.

9. **Dlaczego w `AppModule` `ConfigModule.forRoot()` stoi przed `TypeOrmModule.forRootAsync()`?**  
   `ConfigModule.forRoot()` wczytuje plik `.env` do `process.env`. Gdyby był za TypeORM albo nie używano by `forRootAsync` z `useFactory: databaseConfig`, funkcja `databaseConfig()` wykonałaby się zanim `.env` zostałby wczytany i zawsze wpadałaby w domyślny SQLite.

10. **Dlaczego w testach (`equipment.service.spec.ts`) tworzysz dane przez `service.create()`, skoro serwis ma `onModuleInit()` z 6 rekordami?**  
    Metoda `.compile()` w `Test.createTestingModule()` nie uruchamia cyklu życia modułu (`onModuleInit()`), więc baza `:memory:` w każdym teście startuje całkowicie pusta. To jest zaleta: testy mogą przetestować pustą bazę (np. `stats()` zwracające `averageDailyPenaltyRate: null`) i przygotować dokładnie takie dane, jakich potrzebuje dany scenariusz.

11. **Czemu nie ma w repozytorium pliku `.env` i `uws.sqlite`?**  
   Plik `.env` może zawierać hasła do bazy danych, a `uws.sqlite` to lokalny plik roboczy bazy — oba są w `.gitignore`. Zamiast `.env` w repozytorium jest bezpieczny szablon `.env.example`.

12. **Co dokładnie robi przycisk „Przywróć stan początkowy” (`reset()`)?**  
   Czyści tabelę `equipment`, resetuje licznik klucza głównego (`RESTART IDENTITY` w PostgreSQL lub `sqlite_sequence` w SQLite) i ponownie wstawia 6 rekordów startowych z ID od 1 do 6. Przydaje się zarówno podczas testów w Postmanie, jak i przy pokazie projektu.
