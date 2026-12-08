# Architektura Gymigo

React, TypeScript i Vite obsługują mobilny interfejs. FastAPI udostępnia REST pod `/api` i w produkcji serwuje wynik kompilacji frontendu. MongoDB działa w odrębnym kontenerze bez publicznego portu. Wspólny dostęp chroni HTTP Basic za reverse proxy HTTPS. Krótkotrwała sesja wiąże żądania z wybranym profilem, a każdy profil może mieć własny PIN.

## Dane i API

- `users` przechowuje identyfikatory profili i hasze PIN. `user_settings` obejmuje cele, strefę czasową, tryb przerwy oraz ustawienia prywatności i powiadomień.
- `exercises` to wspólny katalog. `user_exercise_settings` zawiera ustawienia konkretnego ćwiczenia dla danego profilu. `workout_templates` przechowuje uporządkowane plany.
- `workouts` przechowuje sesje według profilu i daty. Każde ćwiczenie zawiera nazwę, typ pomiaru, parametry i kopie planowanych serii wraz z rzeczywistymi wynikami. Edycja katalogu ani szablonu nie zmienia sesji. Indeksy obejmują historię według daty i ćwiczenia oraz pojedynczy aktywny trening na profil.
- XP, odznaki i rekordy są wyliczane z ukończonych treningów. Edycje i usunięcia nie pozostawiają nadmiarowych nagród.
- `push_subscriptions` przechowuje subskrypcje urządzeń, a `notification_events` atomowo rezerwuje wysyłkę według unikalnego klucza zdarzenia. `partner_reactions` przechowuje gratulacje.
- `POST /api/session/{profil}` otwiera sesję. Treningi, ćwiczenia, szablony i ustawienia mają zasoby REST. `POST /api/workouts` tworzy sesję z inicjalnymi wartościami, a `PUT /api/workouts/{id}` zapisuje ją warunkowo według numeru wersji. Identyfikator sesji jest trwały w czasie ponawiania. Service worker przechowuje statyczne zasoby, a kolejka w przeglądarce synchronizuje rozpoczęty trening po powrocie połączenia. Konflikt wersji wymaga świadomej decyzji użytkownika.

## Kolejność realizacji

1. Katalog, profile, szablony, sesja treningowa z automatycznym zapisem, historia i wdrożenie.
2. Progresja, statystyki, poziomy, odznaki i przypomnienia Web Push.
3. Eksport, praca bez sieci, współpraca partnerów i personalizacja maskotki.
