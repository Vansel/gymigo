# Gymigo

Polski dziennik treningowy dla Aleksandry i Rafała. Gymigo zapisuje serie w trakcie treningu, podpowiada progresję i liczy regularność, rekordy oraz XP. Interfejs działa także jako PWA.

## Uruchomienie z Docker Compose lub w Portainerze

1. Skopiuj `.env.example` do `.env` albo dodaj te same zmienne środowiskowe w ustawieniach stosu w Portainerze.
2. Ustaw własną nazwę użytkownika, mocne hasło oraz `GYMIGO_SESSION_SECRET`. Sekret można wygenerować poleceniem `openssl rand -hex 32`.
3. Uruchom `docker compose up -d --build` lub wdroż stos z repozytorium i plikiem `docker-compose.yml`.
4. Sprawdź `docker compose ps` i wykonaj `curl --fail http://127.0.0.1:3000/health`. Po wejściu do aplikacji podaj wspólne dane logowania, a następnie wybierz profil. Osobisty PIN ustawisz w zakładce **Profil**.

Port aplikacji domyślnie jest dostępny na hoście pod `127.0.0.1:3000`. W Nginx Proxy Manager dodaj Proxy Host z certyfikatem TLS i przekierowaniem do portu Gymigo. Jeśli Nginx Proxy Manager działa w oddzielnym kontenerze, dołącz go do współdzielonej sieci Dockera z usługą `gymigo` i kieruj na port `8000` usługi. Możesz również ustawić `GYMIGO_BIND` na prywatny adres hosta widoczny dla proxy. MongoDB działa w prywatnej sieci bez publikowanego portu, a dane są przechowywane w wolumenie `mongo-data`. Dla zewnętrznej bazy ustaw `MONGODB_URI` i `MONGODB_DB`. W produkcji udostępniaj aplikację przez HTTPS.

## Web Push i PWA

Wygeneruj parę kluczy standardowym narzędziem Web Push, np. `npx --yes web-push generate-vapid-keys`. Ustaw `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` i `VAPID_SUBJECT` (np. `mailto:admin@example.org`) oraz zrestartuj aplikację. W profilu włącz przypomnienia, zapisz ustawienia i włącz subskrypcję na urządzeniu. PWA i Web Push wymagają obsługiwanej przeglądarki oraz HTTPS lub lokalnego środowiska deweloperskiego.

W **Profil → Powiadomienia** możesz osobno włączyć przypomnienia o zaplanowanym treningu, końcu odpoczynku między seriami, ukończeniu treningu, dniu regeneracji, nowych osiągnięciach, awansach Gymigo i aktywności partnera. Przypomnienia o treningu i regeneracji mają osobne godziny. Gymigo przypomina o regeneracji w dni bez zaplanowanego treningu, podczas aktywnej przerwy albo po realizacji tygodniowego celu, jeśli tego dnia jeszcze nie trenowano. Powiadomienie z timera między seriami wymaga synchronizacji aktywnego treningu z serwerem.

Po pierwszej wizycie online wersja produkcyjna zapisuje pliki interfejsu w pamięci PWA. Na zalogowanym urządzeniu można kontynuować rozpoczęty trening bez sieci. Po odzyskaniu połączenia Gymigo synchronizuje jedną lokalną wersję treningu. W razie konfliktu pokazuje opcję wczytania wersji z serwera albo zachowania lokalnych zmian. Dopóki zapis nie zostanie potwierdzony, pozostaw dane witryny w przeglądarce.

## Lokalny development

Wymagania obejmują Python 3.12, Node.js 24 i MongoDB 8.

```bash
docker run --rm -d --name gymigo-mongo -p 127.0.0.1:27018:27017 mongo:8.0
python3 -m venv .venv
.venv/bin/python -m pip install --require-hashes -r backend/requirements.txt
PYTHONPATH=backend GYMIGO_DEV=1 MONGODB_URI=mongodb://127.0.0.1:27018 \
  .venv/bin/python -m uvicorn gymigo.main:app --reload --host 127.0.0.1 --port 8009
```

W drugim terminalu:

```bash
cd frontend
npm ci
npm run dev
```

Vite przekierowuje `/api` do backendu na porcie 8009. `GYMIGO_DEV=1` wyłącza wspólne uwierzytelnianie wyłącznie na potrzeby lokalnej pracy. Aby uruchomić wersję z service workerem, wykonaj `cd frontend && npm run build` i używaj adresu backendu. Eksport historii do CSV i JSON jest dostępny w zakładce **Historia**.

## Testy

```bash
.venv/bin/python -m pip install pytest httpx
PYTHONPATH=backend GYMIGO_TEST_MONGO_URI=mongodb://127.0.0.1:27018 .venv/bin/python -m pytest backend/tests
cd frontend
npm run build
```

Testy integracyjne tworzą osobną bazę dla każdego testu i usuwają ją po zakończeniu. Zobacz [architekturę](docs/architecture.md) i [specyfikację](SPECIFICATION.md).
