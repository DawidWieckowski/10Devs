---
project: "10Devs"
context_type: greenfield
product_type: web-app
target_scale:
  users: small
timeline_budget:
  mvp_weeks: 3
  hard_deadline: 2027-01-10
  after_hours_only: true
created: 2026-10-15
updated: 2026-10-16
checkpoint:
  current_phase: 8
  phases_completed: [1, 2, 3, 4, 5, 6, 7]
  gray_areas_resolved:
    - topic: access_control
      decision: 'Logowanie e-mailem i hasłem; pracownik ma wspólny dostęp do klientów, umów i faktur; administrator ma wszystkie uprawnienia pracownika i tworzy nowe konta; brak logowania skutkuje HTTP 401.'
  frs_drafted: 11
  quality_check_status: accepted
---

## Vision & Problem Statement

Pracownik obsługujący umowy ubezpieczeniowe ręcznie pilnuje terminów wystawienia faktur, przepisuje dane klientów i kwoty oraz sprawdza zaległości. Powoduje to błędy w fakturach, pominięcie wystawienia faktury i przeoczenie płatności. Klient może również zapomnieć o płatności. Użytkownik potwierdził ten opis problemu i celu projektu.

CRM ma tworzyć faktury według cyklu umowy, umożliwiać oznaczanie wpłat i wyświetlać pracownikowi popup informujący, że pora przypomnieć klientowi o zaległości.

## User & Persona

Głównym odbiorcą jest pracownik obsługujący umowy ubezpieczeniowe. Wprowadza umowę i wskazuje przedmiot ubezpieczenia, obsługuje faktury oraz oznacza je jako zapłacone po wpłynięciu środków.

## Success Criteria

### Primary
- Po zapisaniu przez zalogowanego pracownika umowy zawierającej dane klienta, przedmiot ubezpieczenia, kwotę i cykl płatności system automatycznie tworzy w terminie płatności fakturę z poprawnymi danymi klienta i kwotą.

### Secondary
- Pracownik może podejrzeć najbliższe planowane faktury.

### Guardrails
- System nie tworzy podwójnych faktur dla tej samej umowy za ten sam okres.
- Osoba niezalogowana nie ma dostępu do CRM-u.

Użytkownik wybrał mniejszy pierwszy etap oraz potwierdził jego wykonalność w trzy tygodnie przy ośmiu godzinach pracy tygodniowo. Zatwierdził dodatkową korzyść i oba warunki. Oznaczanie wpłat i wyświetlanie popupów przypominających nie należą do tego etapu.

## User Stories

### US-01: Automatyczne utworzenie faktury z umowy

- **Given** zapisana umowa z klientem, kwotą, datami i cyklem płatności
- **When** nadchodzi termin z harmonogramu
- **Then** system tworzy jeden rekord faktury z danymi klienta i kwotą, który pracownik może sprawdzić, poprawić i zatwierdzić.

#### Acceptance Criteria
- Za dany okres umowy nie powstaje duplikat faktury.
- Brak zatwierdzenia poprzedniej faktury nie blokuje utworzenia kolejnej.
- Po niedostępności system uzupełnia brakujące faktury osobno za każdy okres.
- Poprawienie umowy wpływa wyłącznie na przyszłe faktury.

Użytkownik potwierdził główny scenariusz. Runda sprawdzająca wymagania została zakończona: użytkownik wybrał B dla wszystkich dziesięciu wymagań; wszystkie pozostają bez zmian.

## Functional Requirements

### Dostęp i umowy
- FR-001: Pracownik lub administrator może zalogować się e-mailem i hasłem oraz uzyskać wspólny dostęp do klientów, umów i faktur; wejście bez zalogowania skutkuje HTTP 401. Priority: must-have
  > Socrates: Rozważone zastrzeżenie: Wspólny dostęp może ujawniać pracownikom sprawy, których nie powinni widzieć. Rozstrzygnięcie: Użytkownik wybrał B: bez zastrzeżeń; wymaganie pozostaje bez zmian.
- FR-002: Pracownik może zapisać w CRM-ie umowę zawartą poza systemem, wskazując klienta, przedmiot ubezpieczenia, kwotę i miesięczny, półroczny albo roczny cykl płatności. Priority: must-have
  > Socrates: Rozważone zastrzeżenie: Obsługa trzech cykli płatności może być zbędna na start. Rozstrzygnięcie: Użytkownik wybrał B: bez zastrzeżeń; wymaganie pozostaje bez zmian.
- FR-003: Pracownik może poprawić zapis umowy w CRM-ie. Priority: must-have
  > Socrates: Rozważone zastrzeżenie: Zmiana harmonogramu przy poprawianiu umowy może powodować niejasności. Rozstrzygnięcie: Użytkownik wybrał B: bez zastrzeżeń; wymaganie pozostaje bez zmian.

### Tworzenie i sprawdzanie faktur
- FR-004: Pracownik może otrzymywać w systemie automatycznie tworzone w terminach płatności faktury z danymi klienta i kwotą z umowy, również gdy poprzednie faktury nie zostały zatwierdzone. Priority: must-have
  > Socrates: Rozważone zastrzeżenie: Uzupełnianie zaległości po niedostępności może utworzyć wiele rekordów naraz. Rozstrzygnięcie: Użytkownik wybrał B: bez zastrzeżeń; wymaganie pozostaje bez zmian.
- FR-005: Pracownik może poprawić bezpośrednio niezatwierdzoną fakturę. Priority: must-have
  > Socrates: Rozważone zastrzeżenie: Ręcznie poprawiona faktura może różnić się od umowy. Rozstrzygnięcie: Użytkownik wybrał B: bez zastrzeżeń; wymaganie pozostaje bez zmian.
- FR-006: Pracownik może ponownie wygenerować niezatwierdzoną fakturę z aktualnego zapisu umowy, zastępując poprzednią wersję i tracąc jej ręczne poprawki, bez tworzenia duplikatu za ten sam okres. Priority: must-have
  > Socrates: Rozważone zastrzeżenie: Ponowne generowanie usuwa ręczne poprawki. Rozstrzygnięcie: Użytkownik wybrał B: bez zastrzeżeń; wymaganie pozostaje bez zmian.
- FR-007: Pracownik może zatwierdzić poprawność wygenerowanej faktury. Priority: must-have
  > Socrates: Rozważone zastrzeżenie: Pracownik może zatwierdzić własny błąd. Rozstrzygnięcie: Użytkownik wybrał B: bez zastrzeżeń; wymaganie pozostaje bez zmian.

### Anulowanie i historia
- FR-008: Pracownik może anulować zatwierdzoną fakturę i utworzyć nową za ten sam okres umowy, zachowując anulowany dokument w historii oraz powiązanie nowej faktury z anulowaną jako jej zastępstwa. Priority: must-have
  > Socrates: Rozważone zastrzeżenie: Anulowanie i zastępowanie faktur rozbudowuje pierwszy etap. Rozstrzygnięcie: Użytkownik wybrał B: bez zastrzeżeń; wymaganie pozostaje bez zmian.

### Zarządzanie kontami
- FR-011: Administrator może tworzyć konta pracowników i korzystać ze wszystkich uprawnień pracownika. Priority: must-have
  > Socrates: Rozważone zastrzeżenie: dodatkowa rola i tworzenie kont zwiększają zakres pierwszej wersji. Rozstrzygnięcie: użytkownik pozostawia tworzenie kont przez administratora w MVP.

### Kopiowanie umów
- FR-010: Pracownik może na żądanie utworzyć kopię umowy od wybranej daty i edytować jej dane. Priority: must-have
  > Socrates: Rozważone zastrzeżenie: Kopiowanie może prowadzić do nakładających się umów. Rozstrzygnięcie: Użytkownik wybrał B: bez zastrzeżeń; wymaganie pozostaje bez zmian.

### Dodatkowy podgląd
- FR-009: Pracownik może podejrzeć najbliższe planowane faktury. Priority: nice-to-have
  > Socrates: Rozważone zastrzeżenie: Dodatkowy ekran podglądu odciąga od podstawowego przepływu. Rozstrzygnięcie: Użytkownik wybrał B: bez zastrzeżeń; pozostaje opcjonalne (nice-to-have).

Priorytet nice-to-have podglądu odpowiada zatwierdzonemu dodatkowemu kryterium sukcesu; nie jest warunkiem ukończenia podstawowego przepływu.

## Non-Functional Requirements

- Osoba niezalogowana nie ma dostępu do CRM-u.

Użytkownik nie zgłosił dodatkowych wymagań jakościowych. Przykładowe wymagania dotyczące urządzeń, czasu otwierania widoków i granicznego czasu tworzenia faktur nie zostały przyjęte.

## Business Logic

System tworzy jeden rekord faktury na każdy termin wynikający z cyklu umowy, od daty zawarcia do daty zakończenia włącznie, niezależnie od zatwierdzenia wcześniejszych faktur, i uzupełnia brakujące rekordy po przerwie w działaniu.

Terminy wyznacza data zawarcia umowy oraz wybrany cykl: miesięczny, półroczny lub roczny. Jeśli w docelowym miesiącu brakuje pierwotnego dnia, termin przypada na ostatni dzień tego miesiąca; następne okresy nadal odnoszą się do pierwotnej daty. Każdy zaległy okres otrzymuje osobną fakturę. Dane klienta i kwota pochodzą z zapisu umowy. Zmiany umowy wpływają tylko na przyszłe faktury.

Pracownik może poprawić niezatwierdzony rekord albo zastąpić go wersją wygenerowaną z aktualnej umowy, tracąc wcześniejsze ręczne poprawki. Może zatwierdzić poprawność faktury. Zatwierdzoną fakturę może anulować i utworzyć powiązane zastępstwo za ten sam okres. Anulowany rekord pozostaje w historii; zastępstwo nie stanowi niepowiązanego duplikatu. Użytkownik potwierdził regułę oraz zasady obsługi faktur.

## Access Control

Pracownik loguje się e-mailem i hasłem. W MVP istnieją role pracownika i administratora. Wszyscy pracownicy mają wspólny dostęp do wszystkich klientów, umów i faktur. Administrator ma wszystkie uprawnienia pracownika oraz tworzy nowe konta pracowników. Użytkownik potwierdził ten model dostępu.

Konta pracowników tworzy administrator. Wejście do CRM-u bez zalogowania skutkuje odpowiedzią HTTP 401. Pierwsze konto administratora zostanie utworzone podczas tworzenia systemu. Logowanie: admin@example.test. Początkowe hasło wskazane przez użytkownika: [REDACTED: set privately], z możliwością późniejszej zmiany.

## Non-Goals

- Oznaczanie częściowych i pełnych wpłat oraz przypomnienia o płatnościach nie należą do pierwszej wersji; użytkownik odłożył je na kolejny etap.
- Pobieranie PDF-ów i wysyłanie faktur klientom nie należą do pierwszej wersji; faktura jest rekordem w CRM-ie.
- Role inne niż pracownik i administrator oraz ograniczanie dostępu do przypisanych spraw nie należą do pierwszej wersji; administrator dodatkowo tworzy konta, a obie role mają wspólny dostęp do spraw.
- Automatyczne odnawianie umów nie należy do pierwszej wersji; pracownik tworzy kopię umowy na żądanie.
- Podgląd najbliższych faktur pozostaje opcjonalny i nie warunkuje ukończenia MVP.

Użytkownik zatwierdził całą powyższą listę.

## Open Questions

Nie pozostały nierozstrzygnięte pytania z dotychczasowej sesji. Pierwszy administrator jest tworzony podczas tworzenia systemu i loguje się adresem admin@example.test oraz początkowym hasłem [REDACTED: set privately], z możliwością późniejszej zmiany.
CRM wyświetla pracownikowi popup informujący, że pora przypomnieć klientowi o płatności, co miesiąc od daty utworzenia faktury, jeżeli faktura jest nieopłacona. System nie wysyła przypomnienia e-mailem do klienta. Przypomnienia pozostają poza MVP.

## Seed idea

> chcialbym zbudowac strone z crm ktory bedzie zbieral dane klientow, bedzie mial mozliwosc wystawiania faktur, propozycje wystawiania kolejnych faktur na podstawie poprzednich i przypomnienia o zaplatach

Projekt powstaje od zera, zgodnie z potwierdzeniem użytkownika.

## Planning context

Użytkownik korzysta z agentów do prostych zadań programistycznych oraz code review. Ukończył stronę korzystającą z API do sprawdzania poprawności NIP krajów Grupy Wyszehradzkiej. Chce nauczyć się tworzenia oprogramowania przy użyciu agentów AI.

Dostępny czas: 8 godzin tygodniowo. Docelowy termin ukończenia: 10 stycznia 2027.

Pierwszy etap obejmuje zapis umowy i automatyczne utworzenie faktury w terminie płatności. Oznaczanie wpłat i przypomnienia należą do dalszej wizji. Charakter dokumentu (prototyp lub dokument do rzeczywistego użycia) pozostaje do ustalenia.

## Captured workflow — details to refine

Pracownik wpisuje umowę i zaznacza, co zostało ubezpieczone. Zależnie od przedmiotu ubezpieczenia płatności są miesięczne, półroczne albo roczne. W terminie płatności w systemie ma pojawić się faktura z poprawnymi danymi klienta i kwotą do zapłaty. Po wpłynięciu środków pracownik może oznaczyć fakturę jako zapłaconą. Jeżeli faktura pozostaje nieopłacona, CRM ma co miesiąc od jej utworzenia wyświetlać pracownikowi popup informujący, że pora przypomnieć klientowi o płatności. Ustalono popup dla pracownika co miesiąc od daty utworzenia faktury, jeżeli pozostaje nieopłacona; funkcja dotyczy kolejnego etapu.

## Confirmed invoice lifecycle decisions

Pracownik sprawdza i zatwierdza poprawność faktur, a nie umów. Umowa jest zawierana ręcznie poza CRM-em; jej zapis w systemie może być poprawiany. Brak zatwierdzenia poprzedniej faktury nie blokuje tworzenia kolejnych zgodnie z harmonogramem.

Niezatwierdzoną fakturę można poprawić bezpośrednio lub wygenerować ponownie z aktualnego zapisu umowy. Ponowne generowanie zastępuje wcześniejszą wersję i usuwa ręczne poprawki. Po zatwierdzeniu faktury zamiast edycji lub ponownego generowania pracownik może ją anulować i stworzyć nową. Anulowana faktura pozostaje w historii. Nowa faktura jest z nią powiązana jako zastępstwo za ten sam okres umowy. Użytkownik potwierdził te zasady.

## Recovery and deferred payments

Po przywróceniu działania po niedostępności system automatycznie tworzy wszystkie brakujące faktury zgodnie z harmonogramem, bez duplikatów. Każdy zaległy okres otrzymuje osobną fakturę: jeżeli minęły trzy terminy płatności, powstają trzy faktury. Użytkownik potwierdził to zachowanie.

Użytkownik wskazał również potrzebę oznaczania faktury jako częściowo opłaconej. Po doprecyzowaniu zakresu zgodził się pozostawić oznaczanie częściowego i pełnego opłacenia oraz przypomnienia na kolejny etap. Nie należą do pierwszej wersji.

## Confirmed schedule and renewal rules

Umowa jest rekordem zawierającym datę zawarcia i datę zakończenia. Pierwsza faktura powstaje w dniu zawarcia umowy. Kolejne powstają co miesiąc, pół roku albo rok, zgodnie z cyklem umowy. Terminy wynikają z pierwotnej daty zawarcia: gdy w docelowym miesiącu brakuje danego dnia, termin przypada na ostatni dzień tego miesiąca, bez przesuwania pierwotnego dnia dla następnych okresów. Przykład zatwierdzony przez użytkownika: dla 31 stycznia w cyklu miesięcznym termin lutowy przypada na ostatni dzień lutego, a marcowy na 31 marca.

System tworzy faktury do daty zakończenia umowy włącznie. Faktura, której planowany termin przypada dokładnie na datę zakończenia, powstaje; późniejsze nie powstają.

Pracownik może na żądanie utworzyć kolejną taką samą umowę od wybranej daty, z możliwością edycji. Użytkownik wybrał ręczne kopiowanie zamiast automatycznego proponowania kopii.

W dalszym etapie przy wyświetlaniu popupów przypominających pracownikowi system ma brać pod uwagę datę utworzenia faktury. Nie należy utożsamiać jej z planowanym terminem harmonogramu przy uzupełnianiu faktur po przerwie działania.

## Confirmed document scope

W pierwszej wersji faktura jest wyłącznie rekordem widocznym w CRM-ie z danymi klienta i kwotą. Pobieranie dokumentu i przekazywanie go klientowi nie należą do tego etapu.

Poprawienie umowy wpływa tylko na przyszłe faktury. Istniejące rekordy pozostają bez zmian; niezatwierdzoną fakturę pracownik może osobno poprawić lub wygenerować ponownie. Użytkownik potwierdził tę zasadę.

## Product framing

Pierwsza wersja jest aplikacją webową dla mniej niż dziesięciu pracowników. Według użytkownika zasady działania pozostałyby takie same przy stukrotnie większej liczbie użytkowników; dodatkowe role i uprawnienia mogą zostać rozważone w przyszłości.

Projekt jest realizowany po godzinach, przy budżecie ośmiu godzin tygodniowo. Uzgodniono trzytygodniowy pierwszy etap oraz docelowy termin ukończenia 10 stycznia 2027.

## Access model amendment

Użytkownik rozszerzył wcześniejszy model jednej roli: administrator tworzy konta pracowników i ma wszystkie uprawnienia pracownika. Brak zalogowania skutkuje HTTP 401. Nowe ustalenie zastępuje wcześniejsze odłożenie wszystkich dodatkowych ról na przyszłość. Pozostałe ograniczenia ról i przypisywanie spraw nadal pozostają poza MVP.

## Quality cross-check

- Kontrola dostępu: obecna. Pracownik i administrator logują się e-mailem i hasłem; administrator tworzy konta. Brak logowania skutkuje HTTP 401.
- Reguła biznesowa: obecna jako jedno zdanie, uzupełnione zatwierdzonymi zasadami harmonogramu i cyklu faktury.
- Notatki projektu: obecne, z trybem greenfield i checkpointem.
- Budżet pierwszego etapu: uzgodnione trzy tygodnie przy ośmiu godzinach tygodniowo. To budżet planistyczny, nie gwarancja ukończenia. Użytkownik potwierdził pozostawienie obsługi kont administratora w MVP.
- Granice MVP: obecne i zatwierdzone; zaktualizowane o rolę administratora.
- Zachowanie istniejącego systemu: nie dotyczy projektu budowanego od zera.

Kontrola zakończona bez braków w wymaganych elementach. Pytania dotyczące pierwszego konta administratora oraz harmonogramu i kanału przypomnień zostały rozstrzygnięte w późniejszym uzupełnieniu notatek. Jedenaście wymagań zostało przejrzanych z użytkownikiem. Notatki są gotowe jako wejście do /10x-prd.

## Open questions update

Pierwszy administrator powstaje podczas tworzenia systemu i loguje się adresem admin@example.test. Początkowe hasło wskazane przez użytkownika: [REDACTED: set privately], z możliwością późniejszej zmiany. CRM wyświetla pracownikowi popup informujący, że pora przypomnieć klientowi o płatności, co miesiąc od daty utworzenia nieopłaconej faktury. Popup zastępuje e-mail do klienta. Przypomnienia pozostają poza MVP. Oba pytania zostały rozstrzygnięte.
