# Weryfikacja aplikacji

Testy używają danych syntetycznych. Nie zawierają dokumentacji ani indywidualnego profilu użytkownika.

Zakres: monitor bólu i brakujące pomiary, walidacja importu, odtworzenie bazy, wspólna edycja serii, zgodność starszego formatu, daty historyczne, niedozwolone nakładanie treningów, kalendarz, zapis po odświeżeniu oraz działanie offline.

Komendy: `npm test`, `npm run build`, `npx playwright test`.

Playwright uruchamia podgląd na porcie 4176. Zmienna `VITE_BASE_PATH=/body-reconstruction/` umożliwia sprawdzenie tego samego podkatalogu co w GitHub Pages. Przed testem należy zbudować aplikację z tą samą zmienną i zakończyć wcześniejszy serwer testowy.

Chromium z emulacją telefonu nie zastępuje testu Safari na rzeczywistym iPhonie. Testy weryfikują zachowanie oprogramowania, nie skuteczność medyczną planu ani progów.

Szablony i migracja: `src/plans.test.ts`, `src/db.test.ts` i `e2e/plans.spec.ts` sprawdzają zmienną liczbę serii, kopię planu w sesji, zamianę bez przenoszenia obciążeń, filtrowanie bazy, tworzenie/kopiowanie/edycję/usunięcie szablonu, import/eksport v2 i aktualizację rzeczywistej bazy IndexedDB v1 bez usuwania starego treningu.

W środowisku chmurowym można użyć zainstalowanego systemowego Chromium przez lokalną konfigurację `.tools/playwright.cloud.config.ts`: `CI=1 npx playwright test --config .tools/playwright.cloud.config.ts`. Emulacja telefonu nie potwierdza działania na fizycznym Safari.

`e2e/update.spec.ts` sprawdza rzeczywistą instalację i aktywację nowej wersji service workera w otwartej aplikacji, zachowanie treningu i planu, ponowne działanie offline oraz stałą obecność przycisku wyłącznie na dole zakładki Dane. Test tymczasowo zmienia wygenerowane pliki `dist` i przywraca je w `finally`; testy uruchamiamy z jednym workerem.

`e2e/pain-charts.spec.ts` sprawdza trzy osobne wykresy, brak danych i pojedynczy punkt, rzeczywiste odstępy dat, luki w pomiarach, obsługę klawiatury i przesuwanie palcem przez zdarzenia dotykowe Chromium (CDP). Testy używają wyłącznie danych syntetycznych. Działanie na fizycznym Safari wymaga sprawdzenia na urządzeniu.

Import starszych kopii: `e2e/legacy-import.spec.ts` i `src/db.test.ts` używają plików z `e2e/fixtures/`, wygenerowanych przez oryginalne eksportery v1 i v2. Testy porównują pomiary i sesje pole po polu po imporcie i ponownym eksporcie v3; dla v2 także własne szablony. W przeglądarce sprawdzają zachowanie po przeładowaniu, wykresy trzech pierwotnych okolic, brak dopisanych ocen góry, notatki oraz wznowienie aktywnego treningu. Pochodzenie syntetycznych kopii opisuje `e2e/fixtures/README.md`.

`e2e/custom-areas.spec.ts` sprawdza ułożenie nazwy i checkboxa w jednym zwartym wierszu, dodawanie obszarów do góry i dołu, odrzucanie powtórzonych nazw, pomiary i wykresy własnych obszarów, ich przenoszenie w kopii v4 oraz wybór góry/dołu przed treningiem. Import obejmuje też oryginalną kopię v3 z zachowaniem wyboru profilu.

Nowy ekran treningu: `src/training.test.ts`, `e2e/training.spec.ts` i `e2e/weight.spec.ts` obejmują zakończenie częściowe bez odhaczania pominiętych serii, pary L/P po usuwaniu i dodawaniu serii, zmianę kolejności, neutralny ciężar nowego ćwiczenia, poprzednie wyniki, kopię danych, zapis notatki bez utraty dokładnych dat oraz utrzymanie fokusu przy wpisywaniu każdej cyfry i przecinka. Symulacja błędu IndexedDB sprawdza widoczny błąd, zachowanie danych w formularzu i ponowienie zapisu. Testy układu obejmują 320, 390 i 1440 px. Dla systemowego Chromium ustaw `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium`. Widoczność klawiatury systemowej sprawdź dodatkowo na rzeczywistym iPhonie.

`src/library.test.ts` i `e2e/upgrade.spec.ts` sprawdzają własne ćwiczenia, pary L/P i neutralne obciążenia, migrowanie biblioteki w kopii v5, odrzucanie niekompletnych kopii przed zmianą bazy, zachowanie identyfikatorów i historii obszarów oraz anulowanie treningu po błędzie zapisu. `src/progression.test.ts` i test przeglądarkowy weryfikują niezależne daty PHT/RDL, zero vs brak danych, pominięte serie, osobne skale, sterowanie klawiaturą/dotykiem, zakres dat i szerokości 320/390/1440 px.
