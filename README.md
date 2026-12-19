# Gra w Słowa

Polskojęzyczna gra słowna jako **instalowalna PWA** (mobile-first, iPhone/Android). Łącz sąsiadujące litery na planszy, odgaduj hasła i przechodź kolejne poziomy (w trybie normalnym jest ich **30**, a w nowym trybie **Bardzo trudny** — kolejne **30**). Gra działa w pełni **offline** po pierwszym wczytaniu, a postęp zapisuje się na urządzeniu (`localStorage`).

Strona: <https://dasiuss.github.io/GraWSlowa/>

## Zasady gry

- Plansza ma **3 kolumny** dla 6 i 9 liter (6 liter = 3×2, 9 liter = 3×3), dla 12 liter — **4 kolumny × 3 wiersze** (4×3), a dla 16 liter — **4 kolumny × 4 wiersze** (4×4, tryb Bardzo trudny).
- Słowo układasz, **przeciągając palcem** (lub myszą) po kafelkach sąsiadujących **tylko bokiem** — 4 kierunki, bez przekątnych. Każdy kafelek może być użyty w słowie najwyżej raz. Puszczenie zatwierdza słowo; minimum to 3 litery.
- Powrót na poprzedni kafelek cofa ostatnią literę; przypadkowe muśnięcie wcześniejszego kafelka jest ignorowane.
- **Błędne słowo** (spoza listy poziomu): delikatny czerwony sygnał i lekkie bujnięcie kafelków (maks. 2 px, 1°), neutralny komunikat **„Nie tego słowa szukaliśmy”** (pojawia się przy przycisku podpowiedzi, nie zasłaniając kafelków) i wyczyszczenie ścieżki — bez żadnej dodatkowej kary.
- **Odgadnięte hasło** trafia do pól u góry, liczniki użytych kafelków spadają o 1, a kafelek z licznikiem 0 znika (zachowując swoje miejsce w siatce — pozostałe kafelki nie zmieniają pozycji). Odgadnięcie nie wyświetla żadnego toastu, żeby nic nie zasłaniało planszy.
- Pola haseł są **pogrupowane rosnąco wg długości** i ułożone **jedno pod drugim**. Puste pole to wyłącznie **placeholdery — tyle pustych kratek, ile liter ma hasło** (bez napisów), a **wszystkie kratki mają jednakową wielkość**, również 12-literowe. Na bardzo niskich ekranach (np. 320×480), gdy w jednej kolumnie plansza byłaby zbyt mała, pola przechodzą na **2 równe kolumny wyrównane jak w tabelce** (hasła 7-literowe i dłuższe zajmują całą szerokość).
- **Podpowiedź** jest **nielimitowana**: każde kliknięcie odsłania kolejną literę pierwszego nieodgadniętego hasła (najkrótsze po kolei, a w obrębie długości — w kolejności pól). Odsłonięcie ostatniej litery **automatycznie zalicza hasło** (liczniki spadają, zera znikają). Jeśli gracz odgadnie hasło wcześniej, podpowiedź przechodzi do następnego.
- Poziomy są **liniowe** (brak wyboru poziomów). Po zamknięciu/odświeżeniu gra wraca do bieżącego poziomu (poziom zaczyna się od nowa). Poziomy 1–29 kończą się ekranem gratulacji z przyciskiem **„Dalej”**, poziom 30 — ekranem końcowym z przyciskiem **„Zagraj od nowa”**.
- **Ustawienia**: wybór poziomu trudności (Normalny / Trudny / Bardzo trudny), wyciszenie dźwięków (syntezowanych w WebAudio, bez plików audio) oraz reset postępu z potwierdzeniem.
- **Poziom trudności**:
  - **Normalny** — cała gra od poziomu 1 (30 poziomów, 202 hasła),
  - **Trudny** — przenosi od razu do **poziomu 20**, gdzie zaczynają się wyłącznie plansze 12-kafelkowe (poziomy 20–30, 11 poziomów, 76 haseł). Po ukończeniu całości „Zagraj od nowa” zaczyna ponownie od poziomu 20. Powrót z trybu trudnego na normalny przywraca poziom, na którym gracz skończył tryb normalny. Reset postępu w trybie trudnym wraca do poziomu 20 (i czyści zapamiętany poziom powrotu).
  - **Bardzo trudny** — 30 nowych poziomów z własną numeracją 1–30, planszami naprzemiennie **9, 12, 16** liter (10 każdego rozmiaru, wymiary 3×3, 4×3, 4×4) i **wyłącznie hasłami dłuższymi niż 6 liter** (7–16). Ma **własny, niezależny postęp** (`gra-w-slowa:progress-very-hard:v1`), startuje od swojego poziomu 1, ma osobny reset i własne ekrany gratulacji/końca (30 poziomów, 163 hasła). Przełączanie między trybami nie nadpisuje postępów Normalnego ani Trudnego. Opis w ustawieniach: „30 poziomów, plansze 9/12/16 liter (3×3, 4×3, 4×4), słowa >6 liter (7–16)”.

## Poziomy (30)

Kolejność plansz: **2× 6 liter** (samouczek), **8× 9 liter**, potem przeplatanie **12, 9, 9** (poziomy 11–19), a od **poziomu 20** wyłącznie plansze **12-kafelkowe** (4×3).

| Poziom | Plansza | Kafelki | Haseł | Hasła wg długości | Polskie znaki |
| ------ | ------- | ------- | ----- | ----------------- | ------------- |
| 1 | 3×2 | 6 | 5 | kot, sok, tok · kosz, stos | — |
| 2 | 3×2 | 6 | 6 | dar, gra, ród · grad, gród · ogród | ó |
| 3 | 3×3 | 9 | 7 | dać, los, lud, pić · opis, udać · opisać | ć |
| 4 | 3×3 | 9 | 8 | żal, żar, sól, róg · góra, róża, żart · straż | ó, ż |
| 5 | 3×3 | 9 | 7 | bór, bar, bok · kark, kran, bank, rana | ó |
| 6 | 3×3 | 9 | 6 | łan, lek, łuk · kuna, lina, mina | ł |
| 7 | 3×3 | 9 | 6 | cud, dół · dach, duch, mgła · gmach | ó, ł |
| 8 | 3×3 | 9 | 6 | drut, kruk, ręka, druk, rura, tura | ę |
| 9 | 3×3 | 9 | 8 | osa, pas, tor · pora, port, tort, tost · stopa | — |
| 10 | 3×3 | 9 | 6 | darń, rada, smar, smak · brama, skarb | ń |
| 11 | 4×3 | 12 | 8 | raz, mop, por · ramy, para, ropa, czar · pomarańczowy | ń, ó |
| 12 | 3×3 | 9 | 7 | owad, sowa, woda, wosk, wart · skwar, warto | — |
| 13 | 3×3 | 9 | 5 | koc · kość, ocet, teść, śnić | ć, ś |
| 14 | 4×3 | 12 | 6 | lot · lato, stal, stać, wola · zainstalować | ć |
| 15 | 3×3 | 9 | 6 | lis, tuż · list, żona, staż · lista | ż |
| 16 | 3×3 | 9 | 6 | mól, moc, móc · czyn · pomóc, mocny | ó |
| 17 | 4×3 | 12 | 8 | rak, raj · krab, kraj, brak · obraz, wyraz · krajobrazowy | — |
| 18 | 3×3 | 9 | 7 | nos, zoo · koks, okno, skok · krzyk · okrzyk | — |
| 19 | 3×3 | 9 | 8 | typ, tył · spać, mapa, łapa · pytać, łapać · spytać | ć, ł |
| 20 | 4×3 | 12 | 6 | sen, ser, dno, ton · konto · korespondent | — |
| 21 | 4×3 | 12 | 6 | len · pole, idea, cykl · polka · encyklopedia | — |
| 22 | 4×3 | 12 | 8 | kat, mak · ptak, kara, atak · komar, taras · rekompensata | — |
| 23 | 4×3 | 12 | 8 | buk, but, pył, żuk, akt · buty, żubr, etap | ż, ł |
| 24 | 4×3 | 12 | 6 | las · kask, sala, fala · laska · klasyfikacja | — |
| 25 | 4×3 | 12 | 7 | dąb, pęd, ząb · głąb, głaz, teza, bądź | ą, ę, ł, ź |
| 26 | 4×3 | 12 | 5 | iść · ruch, ucho, mieć · nieruchomość | ć, ś |
| 27 | 4×3 | 12 | 8 | mur, zły, żyć · kura, rama, żyła, mały, użyć | ć, ł, ż |
| 28 | 4×3 | 12 | 7 | lew, łza, ryż, wąż, zło · lewy, zero | ą, ł, ż |
| 29 | 4×3 | 12 | 8 | łoś, nić, sad, wół · głos, głód, igła, ołów | ć, ł, ó, ś |
| 30 | 4×3 | 12 | 7 | sto · staw, stan, post, tani, stop · postępowanie | ę |

Łącznie **30 poziomów** i **202 unikalne hasła** (żadne hasło nie powtarza się między poziomami). Zasady doboru i walidacji danych (sprawdzane automatycznie w testach):

- każde hasło ma **dokładnie jedną** prostą ścieżkę ortogonalną na planszy (bez przekątnych i bez powtórzeń kafelków),
- liczniki kafelków wynikają wprost z użyć w ścieżkach haseł, a **każdy kafelek jest użyty co najmniej raz**,
- dzięki temu **każda kolejność rozwiązywania haseł jest bezpieczna** — żadne hasło nie traci dostępnej ścieżki przed odgadnięciem,
- hasła są pospolite i codzienne, w podstawowych formach, bez nazw własnych, skrótów i wulgaryzmów,
- w każdym poziomie jest 5–8 haseł, a większość stanowią wyrazy 3–4-literowe,
- na planszach 6- i 9-kafelkowych najwyżej jedno hasło ma ≥ 6 liter; na planszach 12-kafelkowych najwyżej jedno hasło ma 12 liter (i najwyżej dwa mają ≥ 6 liter); długie hasła to wyraźna mniejszość w całej grze.

Silnik i interfejs obsługują pełny polski alfabet (32 litery, w tym `ą ć ę ł ń ó ś ź ż`) — wszystkie znaki diakrytyczne występują w hasłach, a wielkie litery są poprawnie zamieniane również dla znaków diakrytycznych.

## Poziomy trybu Bardzo trudny (30 nowych)

Nowe poziomy są w osobnym eksporcie (`RAW_VERY_HARD_LEVELS` / `VERY_HARD_LEVELS`) i nie mieszają się z danymi trybów Normalny i Trudny. Kolejność plansz to cykl **9, 12, 16** powtórzony 10 razy: L1=9, L2=12, L3=16, …, L28=9, L29=12, L30=16. Każdy poziom ma **5–9 haseł** (łącznie **163 hasła**, w tym 124 unikalne — duplikaty między poziomami są dozwolone), wszystkie długości **7–16** (w tym hasła 12- i 16-literowe).

Zasady doboru i walidacji danych nowego trybu (sprawdzane testami i generatorem):

- każde hasło ma **dokładnie jedną** prostą ścieżkę ortogonalną na planszy (4 kierunki, bez przekątnych i powtórzeń kafelków),
- **każdy kafelek jest użyty co najmniej raz**, a liczniki wynikają wprost z użyć w ścieżkach; suma liczników = suma długości haseł,
- dzięki temu **każda kolejność rozwiązywania haseł jest bezpieczna**,
- na każdym poziomie jest co najmniej 5 haseł i nie ma duplikatów w obrębie poziomu,
- na każdej planszy umieszczono **wszystkie zaakceptowane słowa >6 liter** ze słownika trybu, które da się ułożyć unikalną ścieżką (słownik `scripts/very-hard-words.txt`, opracowany na podstawie NKJP, częstości, list lematów i słownika języka polskiego; bez nazw własnych, skrótów, wulgaryzmów, archaizmów i form niepodstawowych); plansze generowano tak, by liczba haseł nie przekraczała ~20,
- nie obowiązują limity trybów Normalny/Trudny (limit 8 haseł, większość 3–4-literowa, limity długich haseł itp.).

| Poziom | Plansza | Kafelki | Haseł | Hasła |
| ------ | ------- | ------- | ----- | ----- |
| 1 | 3×3 | 9 | 5 | dotrzeć, patrzeć, podrzeć, potrzeć, dopatrzeć |
| 2 | 4×3 | 12 | 5 | średnio, pośredni, pośrednio, bezpośredni, bezpośrednio |
| 3 | 4×4 | 16 | 5 | podobny, podobnie, prawdopodobny, prawdopodobnie, nieprawdopodobny |
| 4 | 3×3 | 9 | 5 | odrywać, okrywać, pokrywa, podrywać, pokrywać |
| 5 | 4×3 | 12 | 5 | wiedzieć, dowiedzieć, powiedzieć, opowiedzieć, dopowiedzieć |
| 6 | 4×4 | 16 | 6 | odrywać, porywać, podrywać, porządkować, podporządkować, podporządkowywać |
| 7 | 3×3 | 9 | 5 | kasować, katować, tasować, skasować, skatować |
| 8 | 4×3 | 12 | 5 | lokować, rokować, kontrola, kontrolować, skontrolować |
| 9 | 4×4 | 16 | 6 | budować, darować, radować, ludzkość, zabudowa, zabudować |
| 10 | 3×3 | 9 | 5 | potrzeć, trzepać, trzepot, otrzepać, trzepotać |
| 11 | 4×3 | 12 | 5 | darować, gospoda, radować, podarować, gospodarować |
| 12 | 4×4 | 16 | 7 | katować, kontakt, ratować, rokować, atakować, kontaktowy, kontaktować |
| 13 | 3×3 | 9 | 5 | datować, radować, ratować, uradować, uratować |
| 14 | 4×3 | 12 | 5 | trzymać, otrzymać, wstrzymać, otrzymywać, wstrzymywać |
| 15 | 4×4 | 16 | 5 | przemyt, nieznany, zeznanie, przytomny, nieprzytomny |
| 16 | 3×3 | 9 | 5 | kasować, pakować, pasować, skasować, spakować |
| 17 | 4×3 | 12 | 7 | pisywać, przepis, przypis, przepisać, przypisać, przepisywać, przypisywać |
| 18 | 4×4 | 16 | 9 | odpisać, patrzeć, patrzyć, przepis, trzepać, zaprzeć, zatrzeć, podpisać, przepisać |
| 19 | 3×3 | 9 | 5 | dotrzeć, patrzeć, podrzeć, potrzeć, dopatrzeć |
| 20 | 4×3 | 12 | 5 | otwierać, twierdza, twierdzić, potwierdzać, potwierdzić |
| 21 | 4×4 | 16 | 5 | rozkład, trzymać, otrzymać, utrzymać, rozkładać |
| 22 | 3×3 | 9 | 5 | odrywać, okrywać, pokrywa, podrywać, pokrywać |
| 23 | 4×3 | 12 | 5 | budować, podobać, upodobać, przebudowa, przebudować |
| 24 | 4×4 | 16 | 5 | nadawać, panować, zadawać, opanować, zasadzka |
| 25 | 3×3 | 9 | 5 | kasować, pakować, pasować, skasować, spakować |
| 26 | 4×3 | 12 | 5 | obierać, pobierać, przybrać, wybierać, przybierać |
| 27 | 4×4 | 16 | 8 | budować, rezerwa, ubierać, zbierać, zbudować, rozbierać, rozbudowa, rozbudować |
| 28 | 3×3 | 9 | 5 | potrzeć, trzepać, trzepot, otrzepać, trzepotać |
| 29 | 4×3 | 12 | 5 | odsuwać, wysuwać, podsuwać, podsumować, podsumowywać |
| 30 | 4×4 | 16 | 5 | dziecko, gładzić, głaskać, pogładzić, pogłaskać |

Dla planszy 4×4 (16 kafelków) i długich pól odpowiedzi (do 16 liter) dostosowano układ: plansza ma 4 kolumny × 4 rzędy, a kratki haseł 13–16-literowych skalują się, żeby zmieścić się nawet na ekranie 320 px. Pola odpowiedzi mogą przewijać się w pionie na niskich ekranach, bez poziomego przewijania.

## Stack technologiczny

- [Vite 8](https://vite.dev/) + TypeScript (strict) + waniliowy DOM/CSS — bez frameworka i bez zależności runtime,
- [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) (Workbox, `generateSW`, `autoUpdate`): manifest, precache całej aplikacji (również offline), rejestracja service workera przez `virtual:pwa-register`,
- dźwięki syntezowane w WebAudio (`src/audio.ts`), bez plików audio,
- ikony PWA generowane skryptem z wektorowego źródła (`scripts/generate-icons.mjs`, `sharp`),
- testy: Vitest (logika, dane poziomów, walidator, `localStorage`) oraz test E2E w prawdziwym Chrome (`playwright-core`, `scripts/smoke.mjs`) — pełna rozgrywka wszystkich 30 poziomów, tryb trudny, tryb bardzo trudny (w tym plansza 4×4 i 16 liter), offline i wąskie ekrany.

## Uruchomienie

Wymagania: Node.js 22.12+ (zalecane 24) i npm.

```bash
npm install
npm run dev        # serwer deweloperski pod /GraWSlowa/
npm run build      # tsc --noEmit + vite build (dist/ z manifestem i service workerem)
npm run preview    # podgląd builda (http://localhost:4173/GraWSlowa/)
npm test           # testy jednostkowe (Vitest)
npm run test:e2e   # test E2E w Chrome (wymaga wcześniejszego npm run build)
npm run icons      # ponowne wygenerowanie ikon PWA i favicon.svg
```

Test E2E korzysta z systemowego Google Chrome (lub Edge); można wskazać własną ścieżkę zmienną `CHROME_PATH`. Zrzuty ekranu trafiają do `test-results/`.

## Instalacja jako aplikacja (PWA)

- **Android / Chrome**: po otwarciu strony wybierz z menu „Zainstaluj aplikację” / „Dodaj do ekranu głównego”.
- **iPhone / iPad**: otwórz stronę w **Safari**, stuknij ikonę Udostępniania i wybierz **„Dodaj do ekranu początkowego”**. (Chrome na iOS nie instaluje PWA — może tylko dodać skrót).
- Aplikacja ma manifest (`standalone`, `portrait`, ikony 192/512 + maskable + Apple 180), meta tagi iOS i `viewport-fit=cover` z uwzględnieniem bezpiecznych stref (notch).
- Po pierwszym wczytaniu cała aplikacja jest w precache service workera — działa też bez internetu, a postęp i ustawienia są zapisywane w `localStorage`.

## Publikacja (GitHub Pages)

Workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) przy każdym pushu na `main` (lub ręcznie z zakładki Actions):

1. instaluje zależności (`npm ci`), uruchamia testy jednostkowe (`npm test`) i buduje aplikację (`npm run build`),
2. publikuje katalog `dist` na GitHub Pages (`actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`).

Adres: <https://dasiuss.github.io/GraWSlowa/>. W ustawieniach repozytorium (Settings → Pages) źródłem powinno być **GitHub Actions**.

## Struktura projektu

```text
GraWSlowa/
├─ .github/workflows/deploy.yml   # CI: testy, build i publikacja na GitHub Pages
├─ design/                        # źródła SVG ikon (wektorowe, własna grafika)
├─ public/                        # favicon.svg, ikony PWA (192, 512, maskable, Apple 180)
├─ scripts/
│  ├─ generate-icons.mjs          # generowanie ikon PNG/SVG (sharp)
│  ├─ generate-very-hard.mjs      # generator/weryfikator trybu bardzo trudnego (trie + DFS)
│  ├─ level-data.json             # dane 30 poziomów normalnych dla testu E2E (litery, hasła, liczniki)
│  ├─ very-hard-level-data.json   # dane 30 nowych poziomów bardzo trudnych dla E2E
│  ├─ very-hard-words.txt         # słownik zaakceptowanych słów >6 liter trybu bardzo trudnego
│  └─ smoke.mjs                   # test E2E w Chrome (normalny, trudny, bardzo trudny, offline, wąskie ekrany)
├─ src/
│  ├─ game/
│  │  ├─ engine.ts                # czysta logika: ścieżki, walidacja (3×2, 3×3, 4×3, 4×4), stan, podpowiedzi, pola odpowiedzi
│  │  ├─ engine.test.ts
│  │  ├─ levels.ts                # dane 30 poziomów + osobny eksport RAW_VERY_HARD_LEVELS / VERY_HARD_LEVELS
│  │  ├─ levels.test.ts           # reguły danych obu zestawów, wzorce, unikalne ścieżki, każda kolejność
│  │  └─ validate.ts              # walidator poziomów (raport błędów + statystyki)
│  ├─ audio.ts                    # syntezator dźwięków WebAudio
│  ├─ storage.ts (+ test)         # postęp, ustawienia i 3 tryby trudności (w tym osobny zapis bardzo trudnego)
│  ├─ main.ts                     # interfejs: plansza, przeciąganie, pola haseł, modale, PWA
│  ├─ styles.css                  # oprawa graficzna (mobile-first, safe-area, reduced-motion)
│  └─ vite-env.d.ts
├─ index.html                     # szkielet strony (PL, meta PWA/iOS, SVG inline)
├─ vite.config.ts                 # base '/GraWSlowa/' + konfiguracja PWA
├─ vitest.config.ts
├─ tsconfig.json
└─ package.json
```

## Oprawa graficzna i dźwięk

Cała grafika (niebo, morze, fale, bąbelki, kafelki, ikony, konfetti, trofeum) oraz dźwięki powstały na potrzeby tego projektu — brak zewnętrznych obrazów, fontów i plików audio. Interfejs respektuje ustawienie `prefers-reduced-motion`.
