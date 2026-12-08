# Gymigo – aplikacja do monitorowania treningów

## 1. Cel projektu

Stwórz responsywną aplikację webową do planowania, realizacji i monitorowania treningów oraz budowania regularności treningowej.

Aplikacja przeznaczona jest początkowo dla dwóch osób: Aleksandry i Rafała.

Powinna łączyć funkcjonalność dziennika treningowego z mechanizmami motywacji i gamifikacji inspirowanymi Duolingo.

Priorytety:
- Minimalna liczba kliknięć podczas treningu.
- Maksymalnie kompaktowy interfejs.
- Wygodna obsługa jedną ręką na telefonie.
- Automatyczne zapisywanie danych.
- Monitorowanie progresu.
- Zachęcanie do regularnych treningów.
- Przyjazny, pozytywny charakter aplikacji.

## 2. Technologia i infrastruktura

Preferowany stack technologiczny:
- Backend: Python + FastAPI.
- Frontend: React + TypeScript + Vite.
- Stylowanie: Tailwind CSS.
- Baza danych: MongoDB.
- API: REST.
- Progressive Web App (PWA).
- Docker i Docker Compose.
- Powiadomienia: Web Push API, Service Worker i VAPID.

Aplikacja będzie hostowana na własnym serwerze z wykorzystaniem Portainera i reverse proxy Nginx Proxy Manager.

Przygotuj:
- Dockerfile.
- docker-compose.yml kompatybilny z Portainer Stacks.
- .env.example.
- .dockerignore.
- README.md z instrukcją instalacji.
- Healthcheck.
- Trwały wolumen MongoDB.
- Automatyczną inicjalizację wymaganych kolekcji i użytkowników.

Produkcyjny frontend i backend mogą działać w jednym kontenerze. MongoDB powinno działać w osobnym kontenerze lub być dostępne jako zewnętrzna baza.

Konfiguracja infrastruktury i dane uwierzytelniające powinny być przekazywane przez zmienne środowiskowe. Nie wystawiaj portu MongoDB publicznie.

## 3. Użytkownicy

Aplikacja powinna obsługiwać wielu użytkowników, ale bez rozbudowanego systemu rejestracji.

Domyślni użytkownicy:
- Aleksandra.
- Rafał.

Na stronie startowej wyświetl kafelki użytkowników z imieniem i awatarem.

Zapamiętuj ostatnio wybranego użytkownika na danym urządzeniu. Zapewnij możliwość szybkiego przełączania profili.

Każdy użytkownik posiada niezależne:
- Treningi i historię.
- Szablony treningowe.
- Domyślne ciężary i powtórzenia.
- Ustawienia.
- Cele treningowe.
- Statystyki.
- Rekordy.
- Punkty XP i osiągnięcia.
- Subskrypcje powiadomień.

Jeżeli aplikacja jest dostępna przez Internet, zabezpiecz dostęp prostym uwierzytelnianiem. Opcjonalnie umożliw zabezpieczenie poszczególnych profili kodem PIN.

## 4. Ekran główny

Dashboard powinien zawierać:
- Powitanie użytkownika.
- Aktualną datę.
- Maskotkę z krótkim komunikatem motywacyjnym.
- Postęp realizacji tygodniowego celu treningowego.
- Dni tygodnia z oznaczeniem wykonanych treningów.
- Aktualną serię regularności.
- Poziom i punkty XP.
- Informację o ostatnim treningu.
- Informację o ćwiczeniach gotowych do zwiększenia obciążenia.
- Przycisk rozpoczęcia nowego treningu.
- Przycisk wznowienia treningu, jeśli istnieje niezakończona sesja.

Dolny pasek nawigacyjny:
1. Start.
2. Trening.
3. Historia.
4. Progres.
5. Profil.

## 5. Baza ćwiczeń

Stwórz wspólną, edytowalną bazę ćwiczeń.

Każde ćwiczenie powinno posiadać:
- Nazwę.
- Grupę mięśniową.
- Opcjonalną dodatkową grupę mięśniową.
- Typ ćwiczenia.
- Rodzaj sprzętu.
- Opcjonalny opis techniki.
- Opcjonalne zdjęcie, GIF lub link instruktażowy.
- Domyślną liczbę serii.
- Domyślną liczbę powtórzeń lub zakres powtórzeń.
- Domyślny czas odpoczynku.
- Sugerowany krok zwiększenia ciężaru.

Obsługiwane typy pomiarów:
- Ciężar i powtórzenia.
- Powtórzenia bez obciążenia.
- Czas wykonania.
- Czas i dystans.

Użytkownik może tworzyć własne ćwiczenia oraz modyfikować ich parametry. Indywidualne ciężary i ustawienia nie mogą wpływać na dane drugiego użytkownika.

Ćwiczenia używane w historii powinny być archiwizowane zamiast trwale usuwane.

## 6. Szablony treningowe

Użytkownik może tworzyć dowolną liczbę szablonów treningowych.

Przykłady:
- Full Body A.
- Full Body B.
- Góra ciała.
- Dół ciała.
- Push.
- Pull.
- Legs.

Szablon zawiera uporządkowaną listę ćwiczeń wraz z indywidualnymi ustawieniami dotyczącymi serii, powtórzeń, ciężaru i odpoczynku.

Umożliw:
- Dodawanie i usuwanie ćwiczeń.
- Zmianę kolejności ćwiczeń.
- Duplikowanie szablonów.
- Kopiowanie szablonów pomiędzy użytkownikami.
- Tworzenie szablonu na podstawie wykonanego treningu.

Zmiana szablonu nie może modyfikować historycznych ani rozpoczętych treningów.

## 7. Rozpoczynanie treningu

Po wybraniu opcji rozpoczęcia treningu użytkownik może:
- Wybrać istniejący szablon.
- Powtórzyć poprzedni trening.
- Rozpocząć pusty trening i ręcznie dodawać ćwiczenia.

Automatycznie zapisz datę i godzinę rozpoczęcia oraz utwórz sesję treningową w bazie.

Wstępnie uzupełnij planowane ciężary i powtórzenia na podstawie ostatniego zakończonego, porównywalnego wykonania danego ćwiczenia.

Jeżeli brak historii, użyj indywidualnych ustawień użytkownika, następnie ustawień szablonu i ćwiczenia.

Jeżeli nie zdefiniowano ciężaru, pozostaw pole puste.

Podczas treningu użytkownik może dowolnie zmieniać listę ćwiczeń, ich kolejność, ciężary, powtórzenia i liczbę serii.

## 8. Realizacja treningu

Dla każdego ćwiczenia wyświetl:
- Nazwę.
- Wynik z poprzedniego treningu.
- Ewentualną sugestię progresji.
- Listę serii.
- Ciężar i powtórzenia dla każdej serii.
- Status wykonania serii.
- Opcjonalne notatki.
- Timer odpoczynku.

Użytkownik może:
- Edytować parametry każdej serii.
- Oznaczyć serię jako wykonaną.
- Dodawać i usuwać serie.
- Oznaczyć serię jako rozgrzewkową.
- Pominąć ćwiczenie.
- Dodać ćwiczenie w trakcie treningu.
- Przechodzić między ćwiczeniami w dowolnej kolejności.

Po oznaczeniu serii jako wykonanej automatycznie uruchom timer odpoczynku.

Timer można zatrzymać, pominąć lub przedłużyć. Powinien poprawnie obliczać pozostały czas również po zablokowaniu telefonu i ponownym otwarciu aplikacji.

Wprowadzone dane zapisuj automatycznie. Nie wymagaj ręcznego zapisywania po każdym ćwiczeniu.

Wyświetl dyskretny status zapisu:
- Zapisano.
- Zapisywanie.
- Oczekiwanie na połączenie.

Po przypadkowym zamknięciu aplikacji użytkownik musi mieć możliwość kontynuowania treningu.

## 9. Ocena trudności i progresja

Po wykonaniu ćwiczenia użytkownik może określić jego trudność:

- Łatwo – duży zapas siły.
- Optymalnie – odpowiednie obciążenie.
- Ciężko – niewielki zapas siły.
- Za ciężko – problem z wykonaniem ćwiczenia.
- Ból lub dyskomfort – osobna flaga ostrzegawcza.

Na podstawie oceny oraz wykonanych serii aplikacja powinna sugerować parametry kolejnego treningu.

Reguły:
- Łatwo + wykonany cel: zasugeruj zwiększenie ciężaru lub powtórzeń.
- Optymalnie: pozostaw dotychczasowe parametry.
- Ciężko: nie sugeruj zwiększenia obciążenia.
- Za ciężko: zasugeruj zmniejszenie obciążenia lub powtórzeń.
- Ból lub dyskomfort: nie sugeruj progresji, wyświetl ostrzeżenie.

Jeżeli użytkownik stosuje zakres powtórzeń, zwiększenie ciężaru sugeruj po osiągnięciu górnej granicy zakresu we wszystkich zaplanowanych seriach roboczych, z odpowiednią oceną trudności.

Przykładowy zakres: 8–12 powtórzeń.

Krok zwiększenia ciężaru powinien być konfigurowalny indywidualnie dla ćwiczenia i użytkownika.

Sugestie nie mogą automatycznie zmieniać ciężarów bez akceptacji użytkownika.

Serie rozgrzewkowe i niewykonane nie powinny być uwzględniane w ocenie progresji.

## 10. Zakończenie treningu

Po zakończeniu treningu wyświetl ekran podsumowania zawierający:
- Czas trwania.
- Liczbę wykonanych ćwiczeń.
- Liczbę wykonanych serii.
- Łączną objętość treningową, jeśli dotyczy.
- Zdobyte punkty XP.
- Nowe rekordy osobiste.
- Ćwiczenia gotowe do progresji.
- Postęp tygodniowego celu.
- Opcjonalne notatki i ocenę samopoczucia.
- Komunikat i reakcję maskotki.

Trening może zostać zakończony również wtedy, gdy nie wszystkie planowane ćwiczenia zostały wykonane.

Użytkownik powinien mieć możliwość późniejszej edycji treningu, ręcznego dodania zaległego treningu oraz usunięcia błędnego wpisu.

## 11. Historia treningów

Dostępne dwa tryby wyświetlania:
- Lista chronologiczna.
- Kalendarz miesięczny.

Każdy trening powinien zawierać pełny zapis wykonanych ćwiczeń, serii, parametrów i ocen trudności.

Historyczne treningi muszą być niezależne od późniejszych zmian nazw ćwiczeń, parametrów i szablonów.

Umożliw filtrowanie historii według dat, szablonów i ćwiczeń.

Po wybraniu konkretnego ćwiczenia użytkownik może przejrzeć całą historię jego wykonywania.

## 12. Statystyki i progres

Przygotuj czytelne wykresy i statystyki:
- Liczba treningów w tygodniu, miesiącu i roku.
- Regularność treningowa.
- Łączny czas treningów.
- Liczba wykonanych serii.
- Progres ciężaru dla wybranego ćwiczenia.
- Progres liczby powtórzeń.
- Objętość treningowa.
- Rekordy osobiste.
- Najczęściej trenowane grupy mięśniowe.
- Średnia częstotliwość wykonywania ćwiczeń.

Objętość treningową obliczaj jako sumę ciężaru pomnożonego przez liczbę powtórzeń w wykonanych seriach roboczych, dla ćwiczeń, dla których taki pomiar ma zastosowanie.

Rekordy wykrywaj w obrębie tego samego ćwiczenia i rodzaju pomiaru.

## 13. Gamifikacja

Aplikacja powinna inspirować się mechanizmami motywacyjnymi Duolingo, ale posiadać własny charakter wizualny.

Wprowadź:
- Punkty doświadczenia XP.
- Poziomy użytkownika.
- Tygodniowe cele.
- Serie regularności (streak).
- Odznaki i osiągnięcia.
- Celebrację rekordów osobistych.
- Animacje po zakończeniu treningu.
- Komunikaty motywacyjne.

Przykładowe osiągnięcia:
- Pierwszy trening.
- 10, 25, 50 i 100 treningów.
- Pierwszy rekord osobisty.
- Cztery tygodnie regularnych treningów.
- Realizacja wszystkich celów miesięcznych.
- Powrót po dłuższej przerwie.

Streak powinien bazować na kolejnych tygodniach, w których osiągnięto indywidualny cel treningowy, a nie na codziennym wykonywaniu treningów.

Tydzień trwa od poniedziałku do niedzieli.

Punkty XP powinny premiować regularność i wykonanie treningu, a nie stosowanie coraz większych ciężarów.

Nie przyznawaj ponownie punktów za wielokrotne zapisanie lub edycję tego samego treningu. Po usunięciu treningu odpowiednio przelicz statystyki i osiągnięcia.

Uwzględnij możliwość zaplanowanej przerwy, urlopu lub regeneracji.

## 14. Maskotka

Zaprojektuj oryginalną, sympatyczną maskotkę fitness, która będzie stałym elementem aplikacji.

Maskotka powinna posiadać różne stany emocjonalne:
- Zachęcająca do treningu.
- Podekscytowana rozpoczęciem treningu.
- Kibicująca podczas ćwiczeń.
- Dumna po zakończeniu treningu.
- Świętująca rekord.
- Śpiąca podczas dni odpoczynku.
- Wspierająca po dłuższej przerwie.

Maskotka może występować w formie SVG z prostymi animacjami CSS.

Komunikaty powinny być krótkie, różnorodne, pozytywne i czasami humorystyczne.

Nie stosuj komunikatów zawstydzających ani wywierających presję na trening mimo zmęczenia lub bólu.

## 15. Funkcje wspólne

Dodaj opcjonalny tryb partnerski dla Aleksandry i Rafała.

Funkcjonalności:
- Podgląd realizacji tygodniowego celu drugiej osoby.
- Wspólny cel treningowy.
- Wspólne wyzwania.
- Możliwość wysłania prostej reakcji lub gratulacji.
- Powiadomienia o osiągnięciach drugiej osoby, jeśli użytkownik je włączył.
- Udostępnianie szablonów treningowych.

Każdy użytkownik może zdecydować, które informacje udostępnia.

Nie porównuj użytkowników bezpośrednio pod względem stosowanych ciężarów. Porównuj przede wszystkim regularność i realizację indywidualnych celów.

## 16. Cele i powiadomienia

Każdy użytkownik może skonfigurować:
- Docelową liczbę treningów tygodniowo.
- Opcjonalne dni treningowe.
- Godzinę przypomnień.
- Strefę czasową, domyślnie Europe/Warsaw.
- Rodzaje otrzymywanych powiadomień.
- Tryb przerwy treningowej.

Jeżeli określono konkretne dni treningowe, wysyłaj przypomnienia rano w wybrane dni, o ile trening nie został już wykonany tego dnia.

Jeżeli nie określono dni treningowych, wysyłaj codziennie rano komunikat motywacyjny z informacją o postępie tygodniowym.

Przykłady:
- Masz już 2 z 3 treningów w tym tygodniu. Jeszcze tylko jeden!
- Nowy tydzień, nowa szansa na realizację celu!
- Cel tygodniowy osiągnięty. Czas na zasłużoną regenerację!

Po zrealizowaniu celu nie wysyłaj dalszych przypomnień nakłaniających do dodatkowego treningu.

Powiadomienia powinny działać również przy zamkniętej aplikacji, o ile urządzenie i przeglądarka obsługują Web Push.

Zaimplementuj harmonogram powiadomień po stronie serwera. Zapewnij zapobieganie duplikatom oraz poprawną obsługę zmian czasu.

Subskrypcje powiadomień przypisuj do użytkownika i urządzenia.

## 17. Interfejs użytkownika

Projektuj zgodnie z podejściem mobile-first.

Wymagania:
- Pełna responsywność.
- Jasny i ciemny motyw.
- Interfejs w języku polskim.
- Duże, łatwo dostępne elementy dotykowe.
- Kompaktowe formularze.
- Minimalna liczba przejść między ekranami.
- Czytelne oznaczenia kolorystyczne.
- Klawiatura numeryczna przy wprowadzaniu ciężarów i powtórzeń.
- Obsługa przecinka i kropki jako separatora dziesiętnego.
- Subtelne animacje.
- Brak zbędnych okien modalnych.
- Obsługa systemowego ustawienia ograniczonych animacji.

Najważniejszy ekran to ekran aktywnego treningu. Użytkownik powinien móc wykonać cały trening bez konieczności opuszczania tego ekranu.

## 18. Model danych MongoDB

Zaprojektuj strukturę obejmującą co najmniej kolekcje:
- users
- exercises
- user_exercise_settings
- workout_templates
- workouts
- user_settings
- achievements
- xp_events
- push_subscriptions
- notification_events

Każdy trening powinien zawierać snapshot ćwiczeń oraz ich parametrów z momentu rozpoczęcia treningu.

Przechowuj osobno parametry planowane i rzeczywiście wykonane.

Statusy treningu:
- in_progress
- completed
- cancelled

Przechowuj daty w UTC i prezentuj je zgodnie ze strefą czasową użytkownika.

Dodaj indeksy wspierające wyszukiwanie treningów według użytkownika, daty i ćwiczenia.

Waliduj dane po stronie backendu i zapewnij izolację danych użytkowników.

## 19. PWA i niezawodność

Aplikacja powinna być instalowalna na telefonie jako PWA, posiadać własną ikonę i manifest oraz działać przez HTTPS.

Zapewnij lokalne przechowywanie niezapisanych zmian w przypadku utraty połączenia.

Docelowo umożliw realizację rozpoczętego treningu w trybie offline i synchronizację danych po odzyskaniu połączenia.

Mechanizm synchronizacji nie może powodować duplikowania treningów, serii, rekordów ani punktów XP.

Dodaj eksport historii treningowej do JSON i CSV.

## 20. Etapy implementacji

### Etap 1 – MVP
- Infrastruktura Docker i MongoDB.
- Profile użytkowników i zabezpieczenie dostępu.
- Baza ćwiczeń.
- Szablony treningowe.
- Realizacja treningów i automatyczny zapis.
- Ocena trudności i sugestie progresji.
- Timer odpoczynku.
- Historia treningów i kalendarz.
- Podstawowe statystyki.
- Responsywny interfejs PWA.
- Podstawowa maskotka.

### Etap 2 – motywacja
- Punkty XP.
- Poziomy.
- Streak.
- Osiągnięcia.
- Rekordy osobiste.
- Powiadomienia push.
- Rozbudowane animacje maskotki.
- Wykresy progresu.

### Etap 3 – rozszerzenia
- Tryb partnerski.
- Wspólne wyzwania.
- Pełny tryb offline.
- Zaawansowane statystyki.
- Eksport danych.
- Dodatkowe rodzaje aktywności.

## 21. Wymagania dotyczące implementacji

Przed rozpoczęciem implementacji:
1. Przygotuj architekturę projektu.
2. Zaprojektuj modele danych i API.
3. Przygotuj strukturę katalogów.
4. Zaplanuj etapy implementacji.
5. Zapisz ustalenia w dokumentacji projektu.

Stosuj modularny kod, czytelne nazewnictwo i rozdzielenie logiki biznesowej od interfejsu.

Przygotuj testy automatyczne obejmujące szczególnie:
- Obliczanie progresji.
- Zachowanie historycznych danych po zmianie szablonu.
- Automatyczny zapis i wznawianie treningu.
- Izolację danych użytkowników.
- Obliczanie tygodniowych celów.
- Naliczanie XP.
- Zapobieganie duplikatom powiadomień.

Unikaj nadmiernie skomplikowanej architektury, mikroserwisów oraz płatnych usług zewnętrznych. Aplikacja powinna być możliwa do samodzielnego utrzymania na niewielkim serwerze.

Gymigo – od małego szczurka do szczurzej bestii 🐀
Gymigo byłby nie tylko nazwą aplikacji, ale również imieniem szczurka, który rozwija się razem z użytkownikiem. Im bardziej regularnie trenujesz, tym bardziej zmienia się jego wygląd, odblokowują się nowe akcesoria, stroje i animacje.

Każde z Was miałoby własnego Gymigo, którego można personalizować.
1. Poziomy i ewolucja szczurka
Proponuję osiem głównych rang. Nazwy pozostawiłbym w języku angielskim, żeby miały charakter gry.
Ranga	Nazwa	Wymagane XP	Wygląd szczurka
1	Baby Rat	0	Mały, pulchny, niepozorny szczurek.
2	Rookie Rat	150	Opaska sportowa i pierwsze małe hantle.
3	Gym Rat	500	Sportowa koszulka, pierwsze widoczne mięśnie.
4	Buff Rat	1 000	Rozbudowane bicepsy, koszulka bez rękawów.
5	Iron Rat	2 000	Potężne ramiona, pas treningowy i sztanga.
6	Beast Rat	3 500	Muskularna sylwetka, groźna, ale zabawna mina.
7	Titan Rat	6 000	Ogromny szczur kulturysta ze złotym medalem.
8	Ratzilla	10 000	Przesadnie umięśniona, legendarna szczurza bestia.

Wszystkie szczurki powinny mieć ten sam charakterystyczny wygląd: szare futerko, duże różowe uszy, długi ogonek, wyraziste oczy i zabawne miny. Nawet najbardziej umięśniony Ratzilla powinien pozostać sympatyczny.
Koncepcja graficzna ewolucji
Styl kolorowej gry mobilnej, zbliżony charakterem do Duolingo i Tamagotchi. Osiem postaci w dwóch rzędach po cztery, od Baby Rat do Ratzilla. Każda postać pokazana w całości, oddzielona od pozostałych, bez napisów i zbędnego tła, tak aby później można było wykorzystać ją jako osobny element interfejsu.
2. System zdobywania XP
Aktywność	XP
Zakończenie treningu	+50
Wykonanie całego zaplanowanego treningu	+10
Nowy rekord osobisty	+10
Realizacja tygodniowego celu	+100
Cztery tygodnie regularnych treningów	+200
Powrót po dłuższej przerwie	+50

Szczurek nie powinien tracić poziomu ani mięśni podczas przerwy w treningach.
3. Hasła motywacyjne
Poranne przypomnienia
- „Wstawaj, szczurze! Żelazo stygnie!”
- „Ser sam się nie podniesie!”
- „Szczurze bicepsy same nie urosną.”
- „Mniej scrollowania, więcej pakowania!”
- „Nie po to masz ogon, żeby się nim podpierać na kanapie.”
- „Z kanapowego szczurka w siłownianego potwora!”
- „Kawa, śniadanie, pakowanie.”
- „Dzień dobry, przyszła bestio!”
Podczas treningu
- „Ależ Ci rosną te szczurze łapy!”
- „Jeszcze jedno! Dla sera!”
- „Ogon do góry, ciężary w górę!”
- „Czuję zapach progresu!”
- „Tak właśnie rodzi się Ratzilla.”
- „Lekko? Szczurze, chyba czas na większe ciężary!”
- „Technika ponad ego, młody szczurze.”
- „Nawet mój ogon jest pod wrażeniem.”
Po zakończonym treningu
- „Szczurze, ale to było dobre!”
- „Trening zaliczony. Ser zasłużony.”
- „Kolejny krok do szczurzej dominacji!”
- „Dzisiejsza misja: wykonana.”
- „Oficjalnie jesteś mniej kanapowy niż wczoraj.”
- „Bicepsy dziękują, ogon klaszcze!”
- „Jestem z Ciebie dumny, człowieku.”
Gdy brakuje treningów do tygodniowego celu
- „2/3 treningów. Jeszcze jeden i jesteśmy w serowym raju!”
- „Jeden trening dzieli Cię od szczurzego triumfu.”
- „Tydzień jeszcze się nie skończył. Mamy szansę!”
- „Cel tygodniowy w zasięgu łapek!”
- „Nie musisz być idealny. Wystarczy regularny szczurek.”
Dni regeneracji
- „Dzisiaj rośniemy, jutro pakujemy.”
- „Nawet Ratzilla czasami odpoczywa.”
- „Tryb regeneracji: aktywny.”
- „Mięśnie rosną podczas odpoczynku. Szczur zatwierdza.”
- „Dzisiaj tylko ser, sen i regeneracja.”
Wspólna motywacja Aleksandry i Rafała
- „Dwa szczury, jeden cel!”
- „Aleksandra właśnie zakończyła trening. Szczurza moc rośnie!”
- „Rafał zdobył nowy rekord. Szczurze gratulacje!”
- „Szczurza drużyna jest nie do zatrzymania!”
- „Razem pakujecie, razem ewoluujecie.”
- „Wasza szczurza ekipa wykonała 100% tygodniowego planu!”
4. Szczurze osiągnięcia
🐀

First Squeak
Pierwszy ukończony trening.

🧀

Cheese Collector
10 ukończonych treningów.

🔥

Rat on Fire
4 tygodnie z osiągniętym celem.

💪

Rat Power
Pierwszy rekord osobisty.

🏋️

Iron Addiction
50 ukończonych treningów.

💯

Century Rat
100 ukończonych treningów.

❤️

Rat Couple
Oboje zrealizowaliście tygodniowy cel.

👑

Rat Royalty
Osiągnięcie najwyższej rangi.

🧟

Rat Resurrection
Powrót do treningów po minimum 14 dniach przerwy.

💎

Unbreakable Rat
12 tygodni regularnych treningów.


5. Szczurzy sklep
Dodałbym drugą walutę, niezależną od XP – Cheese Coins 🧀.

Za zdobyty ser można odblokowywać elementy wyglądu szczurka:
- Opaski sportowe, okulary przeciwsłoneczne i czapki.
- Koszulki i bluzy.
- Złote hantle.
- Pasy kulturystyczne.
- Peleryny superbohatera.
- Korony.
- Kolory futerka.
- Tatuaże.
- Wyposażenie własnej miniaturowej siłowni.
XP odpowiada za rozwój postaci, a ser za jej personalizację.
6. Reakcje szczurka na aktywność
Sytuacja	Reakcja Gymigo
Rano przed treningiem	Ziewa i pije kawę.
Rozpoczęcie treningu	Zakłada opaskę sportową.
Ukończenie serii	Kibicuje z podniesionymi łapkami.
Przerwa między seriami	Pije z shakera.
Zwiększenie ciężaru	Napina bicepsy.
Nowy rekord	Skacze, pojawia się konfetti.
Zakończenie treningu	Je kawałek sera.
Dzień odpoczynku	Śpi pod kołdrą.
Awans na nową rangę	Przechodzi animowaną ewolucję.
Trening po długiej przerwie	Cieszy się na widok użytkownika.
Wspólny sukces pary	Dwa szczurki przybijają piątkę.