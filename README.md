# Body Reconstruction

Osobisty dziennik aktywności: zapis serii, monitoring samopoczucia, historia oraz kalendarz miesięczny. React + TypeScript + Vite, lokalna baza IndexedDB/Dexie.

## Prywatność

- Repozytorium i interfejs są publiczne. Nie zawierają indywidualnej dokumentacji medycznej ani danych użytkownika.
- Początkowe dawki są neutralnym szablonem (0 kg dodatkowego obciążenia). Własne wartości wpisuje się w aplikacji; nie są wysyłane do GitHuba.
- Wpisy przechowuje przeglądarka na urządzeniu. Brak konta, synchronizacji, analityki i serwera danych.
- Baza lokalna i eksport JSON **nie są szyfrowane hasłem**. Nie publikuj eksportów ani nie przechowuj rzeczywistych wpisów na współdzielonym profilu przeglądarki.
- Dokumenty prywatne, eksporty, katalog narzędzi i dane testów są wyłączone z Git. Do hostingu trafia wyłącznie katalog `dist`.
- Zmiana adresu strony, telefonu lub przeglądarki oznacza inną lokalną bazę. Kopie JSON umożliwiają ręczne przeniesienie danych.

## Uruchomienie lokalne

Node.js 22.12 lub nowszy LTS:

```powershell
npm ci
npm run build
npm run preview -- --port 4173
```

Otwórz http://localhost:4173. Na komputerze, na którym przygotowano projekt, można też użyć `powershell -ExecutionPolicy Bypass -File .\START.ps1`. Tryb programistyczny: `npm run dev`.

## GitHub Pages

Workflow `.github/workflows/pages.yml` testuje i buduje aplikację z bazą `/body-reconstruction/`, następnie zapisuje sam wynik w gałęzi `gh-pages` i zleca natywną budowę Pages. Konfiguracja repozytorium: **Settings → Pages → Source: Deploy from a branch → gh-pages → /(root)**. Publikacja uruchamia się po zmianach gałęzi main lub ręcznie w Actions. Plik `.nojekyll` wyłącza przetwarzanie gotowych plików przez Jekyll.

Darmowy GitHub Pages wymaga publicznego repozytorium. Adres docelowy: https://michalbaldyga.github.io/body-reconstruction/ — sam zapis adresu w dokumentacji nie potwierdza udanego wdrożenia; sprawdź wynik workflow.

Na iPhonie otwórz adres HTTPS w Safari → Udostępnij → Dodaj do ekranu początkowego. Po pierwszym pobraniu aplikacja obsługuje pracę offline. Przycisk „Odśwież aplikację” w sekcji Ustawienia → Dane sprawdza aktualizację, aktywuje nową wersję offline i przeładowuje aplikację bez kasowania lokalnej bazy. Wymaga internetu; podczas zapisu danych jest niedostępny. Przed odrzuceniem otwartego formularza pojawia się potwierdzenie. Zachowanie na rzeczywistym Safari wymaga sprawdzenia na urządzeniu.

## Korzystanie

- Plany: własne szablony (np. Lower A / Lower B), kopiowanie, kolejność ćwiczeń, 1–10 serii, powtórzenia, ciężar i notatki. Dotychczasowy zestaw pozostaje jako „Plan początkowy”.
- Góra: gotowy edytowalny plan z 7 ćwiczeniami: Hammer Chest Press, Incline Bench Row, Biceps Curl, jednostronny Triceps Pushdown, External Rotation, Y-Raises i Wall Slides. Po 2 serie, odpowiednio 10/10/10/12/10/8/8 powtórzeń. Ciężary początkowe są neutralne (0 kg); wpisz własne wartości przed treningiem. Opisy wyjaśniają, czy ciężar dotyczy strony, jednego hantla czy całości. Plan można też utworzyć przyciskiem „Utwórz plan góry (7 ćwiczeń)” po imporcie starszej kopii.
- Ustawienia / Obszary: zwarta lista monitorowanych okolic dołu i góry (nazwa po lewej, checkbox po prawej) oraz dodawanie własnych obszarów z nazwą i częścią ciała. Własne obszary są zapisywane lokalnie i dołączane do kopii JSON v6. Domyślnie zaznaczone są trzy dotychczasowe okolice oraz szyja (MOS), piersiowy i czworoboczny. Dostępne są też bark, biceps, triceps, obie strony łokcia i nadgarstek / przedramię. Wybór zmienia dziennik, pulpit, wykresy i monitor po treningu; odznaczenie nie usuwa pomiarów. Historia pokazuje wszystkie zapisane okolice. Przy edycji dnia oceny ukrytych okolic są zachowywane, a brak pomiaru pozostaje brakiem, nie zerem.
- Baza: 49 ćwiczeń dołu i góry ciała z wyszukiwarką i filtrem sprzętu. Ćwiczenia z gumą mają pole notatki na opis oporu; ćwiczenia jednostronne opisują powtórzenia na stronę.
- Trening: szybki start z planu lub własnego zestawu. Zwarta tabela „Seria / Poprzednio / kg / Powt. / ✓”, zwijane ćwiczenia, dodawanie i usuwanie serii oraz ćwiczeń, zmiana kolejności i notatki w trakcie sesji. Zapis działa w tle bez wyłączania pola po wpisaniu cyfry; pole dziesiętne przyjmuje kropkę i przecinek. Zakończenie niepełnego treningu wymaga potwierdzenia, zachowuje oznaczenia pominiętych serii i pokazuje podsumowanie bez czasu treningu. Monitor bólu otwiera się przyciskiem „Jak się dziś czujesz?”. Wybór szablonu i modyfikacje dotyczą tylko tej sesji; zamiana jest dostępna również po rozpoczęciu. Nowe ćwiczenie po zamianie ma puste obciążenie i powtórzenia — nie przenosimy kilogramów z innej maszyny. Wpisy serii dla obu kończyn są wspólne; rozpoczętą sesję można wznowić.
- Każda sesja zachowuje własną kopię planu. Edycja lub usunięcie szablonu nie zmienia historii. Obciążenia ustawia się ręcznie. Przed rozpoczęciem można wybrać z listy górę lub dół ciała w monitorze bólu po ostatnim ukończonym treningu: check-in przed treningiem z tego samego dnia i poranne wpisy z dwóch kolejnych dni (około 24 i 48 h). Braki są oznaczone jako brak danych. Odstęp między treningami jest widoczny, ale nie blokuje rozpoczęcia ani zapisu.
- Monitor / Historia: listy pomiarów i treningów, dodawanie wcześniejszych treningów, edycja i usuwanie zapisów oraz filtr według ćwiczenia. W widoku Monitor / Ból osobne wykresy liniowe bólu dla okolic z pomiarami (wybrany zakres: 7, 30, 90 dni lub cała historia, skala 0–10; pozioma linia średniej z dostępnych pomiarów danej okolicy) pozwalają odczytywać datę, godzinę i wartość przesunięciem palca, myszą lub strzałkami. Odstępy na osi odpowiadają dniom; linia przerywana oznacza lukę w pomiarach.
- Kalendarz: zielona kropka oznacza ukończony trening, pomarańczowa pomiar, obwódka trening w trakcie. Wybrany dzień otwiera formularze.
- Dziennik: codzienna ocena z datą, godziną i kontekstem. Wpisy można poprawić lub usunąć.
- Zegar HSR: konfigurowalne przygotowanie, trzy fazy (Ruch 1 / Zatrzymanie / Ruch 2), powtórzenia, serie i przerwy. Wartość 0 pomija fazę; co najmniej jedna faza musi trwać dłużej niż 0 s. Piknięcia co sekundę lub cisza, pauza i wznowienie, automatyczny zapis ustawień na urządzeniu. Odliczanie trwa po zmianie zakładki aplikacji, ale nie jest wznawiane po zamknięciu lub przeładowaniu strony. Przygotowanie tylko przed pierwszą serią, bez przerwy po ostatniej. Zegar nie zapisuje wykonanych serii w dzienniku treningu. Podczas używania pozostaw aplikację na ekranie; dźwięk i podtrzymywanie ekranu na rzeczywistym iPhonie wymagają próby na urządzeniu. Nazwane konfiguracje HSR (np. RDL i Wspięcia) zapisują się w bazie i wchodzą do pełnej kopii JSON v6. Można je wczytywać jednym przyciskiem, aktualizować i usuwać. Bieżące ustawienia bez nazwy pozostają zapisane tylko w tej przeglądarce.
- Ustawienia / Dane: eksport JSON v6 obejmuje treningi, pomiary, szablony, własne ćwiczenia (w tym archiwum), nazwane konfiguracje HSR i wybór monitorowanych okolic. Import przyjmuje również stare kopie v1–v5 i wymaga potwierdzenia zastąpienia całej bazy. Aktualizacja zachowuje istniejące pomiary i treningi. Starsze wpisy zachowują przypisanie do pierwotnych trzech okolic.

Aplikacja pokazuje zapisane pomiary bólu bez automatycznych sugestii progresji lub regresji. Decyzję o obciążeniu podejmuje użytkownik.

## Testowanie

```powershell
npm test
npm run build
npx playwright install chromium
npx playwright test
```

Test wersji z podkatalogiem GitHub Pages:

```powershell
$env:VITE_BASE_PATH = '/body-reconstruction/'
npm run build
npx playwright test
```

Po teście usuń zmienną poleceniem `Remove-Item Env:VITE_BASE_PATH`, aby wrócić do lokalnej ścieżki głównej. Szczegóły w [TESTOWANIE.md](TESTOWANIE.md).

### Nawigacja i historia

Menu zawiera Trening (bieżący trening i Plany), Monitor (Porównanie, Ból, Historia, Dziennik i Kalendarz), Zegar HSR i Ustawienia (Obszary, Ćwiczenia, Dane). Start prowadzi do Treningu.

Historia domyślnie obejmuje ostatnie 30 dni i po 10 pomiarów / treningów. Niezależne limity list: 10, 25, 50 lub wszystkie. Limit listy nie ogranicza wykresu ani średniej; zakres dat dotyczy obu list i wykresów. Braki pomiarów nie są liczone jako zero.

Przy otwarciu aplikacji i wyborze szablonu ćwiczenia otrzymują ciężar, powtórzenia i liczbę serii z ostatniego ukończonego treningu zawierającego to ćwiczenie. Ciężar i powtórzenia pobierane są z pierwszej wykonanej serii; całkowicie pominięte ćwiczenia nie zastępują ostatniego wykonania. Można je zmienić przed startem i w trakcie sesji. „Zaznacz wszystko” znajduje się w menu „•••” i jest dostępne po uzupełnieniu powtórzeń. Serie lewej i prawej strony pozostają wspólnym wpisem w interfejsie i oddzielnymi rekordami w kopii danych.

Zegar obsługuje dwie kończyny jednocześnie lub jedną na raz. W trybie jednostronnym każda seria obejmuje dwie strony rozdzielone ustawianą przerwą (domyślnie 10 s), a długa przerwa następuje dopiero po drugiej stronie. Po ostatniej serii nie ma długiej przerwy.

Aktualizacja pobiera pliki z pominięciem pamięci HTTP, aby nowy pakiet offline nie zawierał starej strony z cache przeglądarki. W Ustawieniach widoczny jest identyfikator wersji; gdy nie ma nowego wydania, przycisk wyświetla potwierdzenie zamiast przeładowywać tę samą wersję.

### Weryfikacja nowego treningu

`e2e/weight.spec.ts` sprawdza każdą wpisaną cyfrę i separator dziesiętny: zachowanie fokusu, tożsamość elementu DOM, brak zdarzeń blur i zapis po odświeżeniu, osobno w trybie dotykowym i komputerowym. `e2e/training.spec.ts` obejmuje niepełny trening, zmiany struktury sesji, poprzednie wyniki, błąd pamięci z ponowieniem zapisu, eksport/import oraz szerokości 320, 390 i 1440 px. Widoczność rzeczywistej klawiatury systemowej iOS wymaga sprawdzenia na iPhonie; testy Chromium sprawdzają fokus pola.

Przy użyciu systemowego Chromium można ustawić `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` na jego ścieżkę. Bez tej zmiennej Playwright korzysta ze swojej standardowej instalacji.

### Biblioteka ćwiczeń, obszary i wykres porównawczy

W wyszukiwarce ćwiczeń przycisk „Dodaj własne ćwiczenie” otwiera formularz nazwy, sprzętu, opisu, wykonania jedno-/obustronnego i znaczenia kilogramów. Nowe ćwiczenie ma neutralny ciężar 0 kg. Biblioteka jest zapisywana lokalnie w IndexedDB; sesja zachowuje własną kopię definicji ćwiczenia. Kopia JSON v6 przenosi również bibliotekę; import nadal przyjmuje wersje 1–5. Import sprawdza definicje i odwołania przed zastąpieniem danych.

„Anuluj trening” jest widoczne obok zakończenia sesji. Po potwierdzeniu usuwa rozpoczęty trening, również gdy ostatni zapis serii się nie powiódł. Najpierw czeka na zakończenie kolejki zapisów, aby anulowana sesja nie została zapisana ponownie.

Ustawienia obszarów obsługują edycję nazwy i części ciała oraz usunięcie z bieżącej listy z zachowaniem historii. Dotyczy to także obszarów wbudowanych. Usunięty obszar można przywrócić; identyfikatory nie są ponownie używane. Co najmniej jeden obszar musi pozostać monitorowany.

W Monitorze karta „Ciężar i ból” pozwala niezależnie wybrać dowolne ćwiczenie (np. RDL) i obszar (np. PHT). Lewa skala to kg, prawa to ból 0–10. Punkt ciężaru jest maksimum z wykonanych serii zakończonej sesji; dotknięcie punktu pokazuje powtórzenia i serie. Ból pochodzi wyłącznie z Dziennika, bez ocen podczas ćwiczeń. Dane zachowują własne daty; brak wpisu nie jest zerem. Linie można wyłączać oddzielnie, a zakres historii obejmuje obie. Pomiary usuniętego obszaru można obejrzeć, wybierając pozycję oznaczoną „archiwum”.

Wszystkie zakładki oraz monitor otwierany w treningu korzystają ze wspólnej palety, typografii i kontrolek. Czcionki systemowe działają również offline.


### Szybszy zapis i porządek w widokach

- Pola ciężaru i powtórzeń zachowują fokus podczas wpisywania; klawisz Enter / Dalej przenosi do kolejnego widocznego pola. Przycisk „Zastosuj serię N do kolejnych” kopiuje ciężar i powtórzenia z ostatnio wybranego wiersza, pomijając każdą serię z choć jedną wykonaną stroną. Nie oznacza kolejnych serii jako wykonane.
- Dziennik ma przyciski 0–10 zamiast list rozwijanych. Wystarczy ocenić jeden obszar. Zero to ocena bez bólu; pominięcie nie tworzy pomiaru. Edycja zachowuje oceny obszarów ukrytych w ustawieniach.
- Monitor otwiera Porównanie ciężaru wybranego ćwiczenia i bólu niezależnie wybranego obszaru. Ból pokazuje tylko obszary z pomiarami w zakresie. Historia zawiera listy wpisów, a nie wykresy.
- Ostatni plan, ćwiczenie i obszar wykresu, filtr ćwiczenia w historii oraz zakres dat są zapamiętywane lokalnie. Brak lub uszkodzenie preferencji nie blokuje aplikacji. Preferencje widoku nie są częścią kopii zdrowotnych danych.
- Ustawienia / Ćwiczenia pozwalają tworzyć, edytować, archiwizować i przywracać własne ćwiczenia. Archiwum ukrywa je przy dodawaniu nowych pozycji; istniejące plany nadal działają, a historyczne sesje zachowują swoje definicje i parametry.
