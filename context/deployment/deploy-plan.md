# Pierwsze wdrożenie startera na Cloudflare Workers Free

## Cel i zakres

Opublikować obecną aplikację Astro z działającym logowaniem przez istniejący projekt Supabase `https://dqkngyrwwiairikhrgtk.supabase.co`.

- Worker: `10-devs`, bezpłatny adres `workers.dev`.
- Dostęp: wyłącznie wcześniej utworzone konta.
- Zachować Astro, React, TypeScript i adapter Cloudflare.
- Faktury, harmonogram, role administratora, własna domena i automatyczne wdrożenia pozostają poza tym etapem.
- Nie aktywować płatnych usług.

## Przygotowanie aplikacji

1. W konfiguracji Workera zmienić nazwę ze starterowej na `10-devs`. Zachować istniejący entrypoint, zasoby statyczne i kompatybilność Node.
2. Ujednolicić zakończenia linii do LF i utrwalić tę zasadę dla plików tekstowych. Aktualny lint zgłasza 1086 błędów, w widocznym wyniku głównie dotyczących CRLF. Usunąć pozostałe błędy blokujące kontrolę bez wyłączania reguł.
3. Zamknąć rejestrację:
   - `GET /auth/signup` przekierowuje do `/auth/signin`.
   - `POST /api/auth/signup` zwraca HTTP 403 bez wywołania Supabase.
   - Usunąć odnośniki zachęcające do rejestracji.
   - Zachować obecne logowanie, wylogowanie i przekierowanie niezalogowanego użytkownika z `/dashboard`.
4. Dostosować test smoke do logowania istniejącym kontem. Dane testowe pobierać ze zmiennych środowiskowych; test nie tworzy ani nie usuwa użytkowników.
5. Uzgodnić dokumentację stacku z decyzją infrastrukturalną: celem są Workers, nie Pages. Zapisać instrukcję wdrożenia i odzyskiwania w dokumentacji projektu.

## Konfiguracja usług i publikacja

1. Podczas realizacji wykonać `npm.cmd exec -- wrangler login` i sprawdzić konto. Jeśli dostępnych będzie kilka kont, uzyskać wskazanie właściwego przed publikacją.
2. W dedykowanym projekcie Supabase wyłączyć publiczną rejestrację. Przygotować potwierdzone konto testowe przez panel Supabase.
3. Skonfigurować `SUPABASE_URL` i klucz klienta Supabase jako sekrety środowiska Workera. Nie używać klucza `service_role`. Dane wprowadzać lokalnie lub przez panel, bez zapisywania wartości w repozytorium, czacie i logach.
4. Sprawdzić, czy nazwa `10-devs` nie wskazuje istniejącego wdrożenia. W przypadku kolizji przerwać przed nadpisaniem.
5. Wykonać lokalne kontrole i build, następnie `wrangler deploy --dry-run`. Sprawdzić wygenerowane bindingi i ich zgodność z Free; nie dodawać niepotrzebnych usług.
6. Opublikować przygotowany artefakt przez `npm.cmd exec -- wrangler deploy`. Ustawić dokładny adres HTTPS aplikacji jako Site URL w Supabase.
7. Zapisać URL, identyfikator wdrożonej wersji, wyniki kontroli oraz procedurę wycofania.

## Kontrole i kryteria odbioru

Przed publikacją muszą przejść:

- `npm.cmd run lint`
- `npm.cmd exec -- astro check` — obecnie przechodzi: 0 błędów i ostrzeżeń.
- `npm.cmd run build`
- test zamkniętej rejestracji i test logowania istniejącym kontem.

Po publikacji potwierdzić:

- Strona główna oraz formularz logowania zwracają HTTP 200.
- Niezalogowany użytkownik nie otwiera dashboardu.
- Błędne hasło nie tworzy sesji.
- Poprawne logowanie umożliwia dostęp do dashboardu, także po odświeżeniu.
- Wylogowanie odbiera dostęp do dashboardu.
- Rejestracja jest zablokowana w aplikacji i Supabase.
- Logi nie zawierają sekretów; podczas prób nie występują błędy limitów CPU.

## Ograniczenia i odzyskiwanie

- Pierwsze wdrożenie jest publikacją startera, nie gotowego CRM-u.
- Korzystamy z obecnego lockfile; bez zbiorczego aktualizowania zależności. Aktualny audyt zależności należy przejrzeć przed publikacją pod kątem ryzyk dotyczących wdrażanych funkcji.
- Przy pierwszej publikacji nie istnieje poprzednia wersja do rollbacku. Jeśli kontrola ujawni problem z dostępem lub sekretami, wyłączyć publiczny adres nowego Workera do czasu naprawy.
- Kolejne wdrożenia można wycofywać do zapisanej wersji. Ten etap nie wykonuje migracji bazy danych.
- Zakończenie prac wymaga działającego URL i potwierdzonego przepływu logowania. Sama kompilacja nie wystarcza.
