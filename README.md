# Gra w Słowa

Polskojęzyczna gra słowna jako **instalowalna PWA** (mobile-first, iPhone/Android). Łącz sąsiadujące litery na planszy, odgaduj hasła i przechodź kolejne poziomy. Gra ma pięć rozdziałów: **1: Łatwy start** (30 poziomów), **2: Trudny skrót** (skrót do poziomów 20–30), **3: Twardy orzech** (30 poziomów), **4: Nowe horyzonty** (30 poziomów) oraz **5: Mistrzowska próba** (kolejny rozdział z 30 poziomami). Gra działa w pełni **offline** po pierwszym wczytaniu, a postęp zapisuje się na urządzeniu (`localStorage`).

Strona: <https://dasiuss.github.io/GraWSlowa/>

## Zasady gry

- Plansza ma **3 kolumny** dla 6 i 9 liter (6 liter = 3×2, 9 liter = 3×3), dla 12 liter — **4 kolumny × 3 wiersze** (4×3), a dla 16 liter — **4 kolumny × 4 wiersze** (4×4, rozdziały „3: Twardy orzech”, „4: Nowe horyzonty” i „5: Mistrzowska próba”).
- Słowo układasz, **przeciągając palcem** (lub myszą) po kafelkach sąsiadujących **tylko bokiem** — 4 kierunki, bez przekątnych. Każdy kafelek może być użyty w słowie najwyżej raz. Puszczenie zatwierdza słowo; minimum to 3 litery.
- Powrót na poprzedni kafelek cofa ostatnią literę; przypadkowe muśnięcie wcześniejszego kafelka jest ignorowane.
- **Błędne słowo** (spoza listy poziomu): delikatny czerwony sygnał i lekkie bujnięcie kafelków (maks. 2 px, 1°), neutralny komunikat **„Nie tego słowa szukaliśmy”** (pojawia się przy przycisku podpowiedzi, nie zasłaniając kafelków) i wyczyszczenie ścieżki — bez żadnej dodatkowej kary.
- **Odgadnięte hasło** trafia do pól u góry, liczniki użytych kafelków spadają o 1, a kafelek z licznikiem 0 znika (zachowując swoje miejsce w siatce — pozostałe kafelki nie zmieniają pozycji). Odgadnięcie nie wyświetla żadnego toastu, żeby nic nie zasłaniało planszy.
- Pola haseł są **pogrupowane rosnąco wg długości** i ułożone **jedno pod drugim**. Puste pole to wyłącznie **placeholdery — tyle pustych kratek, ile liter ma hasło** (bez napisów), a **wszystkie kratki mają jednakową wielkość**, również 12-literowe. Na bardzo niskich ekranach (np. 320×480), gdy w jednej kolumnie plansza byłaby zbyt mała, pola przechodzą na **2 równe kolumny wyrównane jak w tabelce** (hasła 7-literowe i dłuższe zajmują całą szerokość).
- **Podpowiedź** jest **nielimitowana**: każde kliknięcie odsłania kolejną literę pierwszego nieodgadniętego hasła (najkrótsze po kolei, a w obrębie długości — w kolejności pól). Odsłonięcie ostatniej litery **automatycznie zalicza hasło** (liczniki spadają, zera znikają). Jeśli gracz odgadnie hasło wcześniej, podpowiedź przechodzi do następnego.
- Poziomy są **liniowe** (brak wyboru poziomów). Po zamknięciu/odświeżeniu gra wraca do bieżącego poziomu (poziom zaczyna się od nowa). Poziomy 1–29 kończą się ekranem gratulacji z przyciskiem **„Dalej”**, poziom 30 — ekranem końcowym z przyciskiem **„Zagraj od nowa”**.
- **Ustawienia**: lista rozdziałów (Rozdział 1–5), wyciszenie dźwięków (syntezowanych w WebAudio, bez plików audio) oraz reset postępu z potwierdzeniem.
- **Rozdziały**:
  - **1: Łatwy start** — cała gra od poziomu 1 (30 poziomów, 202 hasła),
  - **2: Trudny skrót** — przenosi od razu do **poziomu 20**, gdzie zaczynają się wyłącznie plansze 12-kafelkowe (poziomy 20–30, 11 poziomów, 76 haseł). Po ukończeniu całości „Zagraj od nowa” zaczyna ponownie od poziomu 20. Powrót z rozdziału trudnego na normalny przywraca poziom, na którym gracz skończył rozdział normalny. Reset postępu w rozdziale trudnym wraca do poziomu 20 (i czyści zapamiętany poziom powrotu).
  - **3: Twardy orzech** — 30 poziomów z własną numeracją 1–30, planszami naprzemiennie **9, 12, 16** liter (10 każdego rozmiaru, wymiary 3×3, 4×3, 4×4) i hasłami **5–16 liter** (minimum 5 liter). Ma **własny, niezależny postęp** (`gra-w-slowa:progress-very-hard:v1`), startuje od swojego poziomu 1, ma osobny reset i własne ekrany gratulacji/końca (30 poziomów, 151 haseł).
  - **4: Nowe horyzonty** — nowe 30 poziomów z własną numeracją 1–30, tym samym cyklem plansz **9, 12, 16** i hasłami **5–16 liter** (30 poziomów, 150 haseł). Ma **własny, niezależny postęp** (`gra-w-slowa:progress-next-chapter:v1`), osobną listę w ustawieniach, własny reset i własny ekran końcowy.
  - **5: Mistrzowska próba** — kolejne 30 poziomów z własną numeracją 1–30, tym samym cyklem plansz **9, 12, 16** i hasłami **5–16 liter** (30 poziomów, 152 hasła). Ma **własny, niezależny postęp** (`gra-w-slowa:progress-fifth-chapter:v1`), własny reset i własny ekran końcowy. Przełączanie rozdziałów nie nadpisuje postępów pozostałych rozdziałów.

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

## Rozdziały z długimi hasłami: 3: Twardy orzech, 4: Nowe horyzonty i 5: Mistrzowska próba

Rozdziały 3: Twardy orzech, 4: Nowe horyzonty i 5: Mistrzowska próba są w osobnych eksportach (`RAW_VERY_HARD_LEVELS` / `VERY_HARD_LEVELS`, `RAW_NEXT_CHAPTER_LEVELS` / `NEXT_CHAPTER_LEVELS` oraz `RAW_FIFTH_CHAPTER_LEVELS` / `FIFTH_CHAPTER_LEVELS`) i nie mieszają się z danymi rozdziałów Normalny i Trudny. Kolejność plansz w każdym z nich to cykl **9, 12, 16** powtórzony 10 razy: L1=9, L2=12, L3=16, …, L28=9, L29=12, L30=16. 3: Twardy orzech ma **151 haseł** (139 unikalnych), 4: Nowe horyzonty **150 haseł** (131 unikalnych), a 5: Mistrzowska próba **152 hasła** (128 unikalnych — duplikaty między poziomami są dozwolone); wszystkie mieszczą się w zakresie **5–16 liter** (w danych 5–14).

Zasady doboru i walidacji danych tych rozdziałów (sprawdzane testami i generatorem):

- każde hasło ma **dokładnie jedną** prostą ścieżkę ortogonalną na planszy (4 kierunki, bez przekątnych i powtórzeń kafelków),
- **każdy kafelek jest użyty co najmniej raz**, a liczniki wynikają wprost z użyć w ścieżkach; suma liczników = suma długości haseł,
- dzięki temu **każda kolejność rozwiązywania haseł jest bezpieczna**,
- na każdym poziomie jest co najmniej 5 haseł i nie ma duplikatów w obrębie poziomu,
- na każdej planszy umieszczono **wszystkie zaakceptowane słowa 5–16 liter** ze słownika rozdziałów, które da się ułożyć unikalną ścieżką (słownik `scripts/very-hard-words.txt`, opracowany na podstawie NKJP, częstości, list lematów i słownika języka polskiego; bez nazw własnych, skrótów, wulgaryzmów, archaizmów i form niepodstawowych); plansze generowano tak, by liczba haseł nie przekraczała ~20,
- hasła w poziomie pochodzą z różnych rodzin i znaczeń: żadne dwa nie mają wspólnego fragmentu 4 liter, nie są anagramami i nie różnią się odległością Levenshteina ≤ 2 (czyli nie są wariantami pokroju „patrzeć / potrzeć / dotrzeć / dopatrzeć”),
- nie obowiązują limity rozdziałów Normalny/Trudny (limit 8 haseł, większość 3–4-literowa, limity długich haseł itp.).

| Poziom | Plansza | Kafelki | Haseł | Hasła |
| ------ | ------- | ------- | ----- | ----- |
| 1 | 3×3 | 9 | 5 | baron, konar, rabin, ruina, biurko |
| 2 | 4×3 | 12 | 5 | bazar, dotyk, zwrot, zabytek, zarodek |
| 3 | 4×4 | 16 | 5 | model, nieco, silny, siedem, emocjonalny |
| 4 | 3×3 | 9 | 5 | nakaz, nalot, zakon, kolano, zatoka |
| 5 | 4×3 | 12 | 5 | dolar, prawy, rywal, walka, dotkliwy |
| 6 | 4×4 | 16 | 5 | kusić, pozew, zapis, tropić, ukazywać |
| 7 | 3×3 | 9 | 5 | pauza, prawy, wyraz, wyspa, zarys |
| 8 | 4×3 | 12 | 5 | adres, podać, precz, proces, odroczyć |
| 9 | 4×4 | 16 | 5 | racja, twarz, czarny, artykuł, zdrajca |
| 10 | 3×3 | 9 | 5 | karta, ławka, trakt, aktywa, trwały |
| 11 | 4×3 | 12 | 5 | pasza, prawo, warta, patron, szanować |
| 12 | 4×4 | 16 | 5 | dawno, nazwa, sezon, sonda, obserwacja |
| 13 | 3×3 | 9 | 5 | arena, ranek, taras, teren, kaseta |
| 14 | 4×3 | 12 | 5 | lampa, netto, towar, raptem, parlament |
| 15 | 4×4 | 16 | 6 | dozór, naród, próba, przód, rabin, stragan |
| 16 | 3×3 | 9 | 5 | epoka, konar, kupon, opera, peron |
| 17 | 4×3 | 12 | 5 | opera, pożar, straż, pestka, pożyczka |
| 18 | 4×4 | 16 | 5 | naraz, poeta, tempo, tarcza, stanowczo |
| 19 | 3×3 | 9 | 5 | karta, maska, setka, temat, trakt |
| 20 | 4×3 | 12 | 5 | kazać, rzeka, zamek, dwójka, drzemać |
| 21 | 4×4 | 16 | 5 | córka, katar, kwiat, pierś, krawiec |
| 22 | 3×3 | 9 | 5 | iskra, krata, laska, talia, latarka |
| 23 | 4×3 | 12 | 5 | gmina, nakaz, pranie, egzamin, makaron |
| 24 | 4×4 | 16 | 5 | aktor, kiwać, spory, oprzeć, spotkać |
| 25 | 3×3 | 9 | 5 | konar, opona, pokaz, zakon, zapora |
| 26 | 4×3 | 12 | 5 | armia, darmo, komin, koniak, komórka |
| 27 | 4×4 | 16 | 5 | biuro, dawać, uroda, widok, zabierać |
| 28 | 3×3 | 9 | 5 | metro, tempo, pokarm, raport, raptem |
| 29 | 4×3 | 12 | 5 | ekran, krowa, towar, sektor, wniosek |
| 30 | 4×4 | 16 | 5 | motyw, pompa, tkwić, potykać, kampania |


### 4: Nowe horyzonty

Rozdział 4: Nowe horyzonty ma własny, niezależny postęp (`gra-w-slowa:progress-next-chapter:v1`), startuje od poziomu 1 i ma osobny reset oraz ekran końcowy. Plansze i hasła spełniają te same reguły różnorodności co rozdział 3: Twardy orzech.

| Poziom | Plansza | Kafelki | Haseł | Hasła |
| ------ | ------- | ------- | ----- | ----- |
| 1 | 3×3 | 9 | 5 | ekran, ganek, narta, ranga, antena |
| 2 | 4×3 | 12 | 5 | nauka, ruina, skarb, nabrać, urbanistyka |
| 3 | 4×4 | 16 | 5 | proza, skoro, wozić, prosty, utorować |
| 4 | 3×3 | 9 | 5 | astma, masaż, pożar, straż, trasa |
| 5 | 4×3 | 12 | 5 | rywal, walor, woleć, wyrok, korzyść |
| 6 | 4×4 | 16 | 5 | scena, siano, kolano, ojciec, sowiecki |
| 7 | 3×3 | 9 | 5 | rywal, sława, szary, wyraz, zawał |
| 8 | 4×3 | 12 | 5 | start, stopa, towar, trawa, pasować |
| 9 | 4×4 | 16 | 5 | narta, stado, taras, ankieta, swoboda |
| 10 | 3×3 | 9 | 5 | bilet, elita, hotel, litera, bohater |
| 11 | 4×3 | 12 | 5 | karać, ocena, prawo, ranek, pracować |
| 12 | 4×4 | 16 | 5 | szary, wyraz, raczyć, spacer, sejmowy |
| 13 | 3×3 | 9 | 5 | warta, ważyć, wiatr, żywić, trawić |
| 14 | 4×3 | 12 | 5 | pasja, prawy, proza, szyja, wczorajszy |
| 15 | 4×4 | 16 | 5 | bawić, pozew, winda, marzenie, bezradnie |
| 16 | 3×3 | 9 | 5 | arena, senat, taras, akurat, natura |
| 17 | 4×3 | 12 | 5 | metro, tempo, tenis, import, minister |
| 18 | 4×4 | 16 | 5 | ekran, lekki, niebo, opona, podobnie |
| 19 | 3×3 | 9 | 5 | dawać, kwota, towar, krawat, radować |
| 20 | 4×3 | 12 | 5 | mniej, narta, racja, ciemny, tajemnica |
| 21 | 4×4 | 16 | 5 | pokaz, setka, pakiet, resztka, wierność |
| 22 | 3×3 | 9 | 5 | kwota, start, towar, warta, stawka |
| 23 | 4×3 | 12 | 5 | aktor, grosz, karta, matka, gromadka |
| 24 | 4×4 | 16 | 5 | kopia, wyrok, partia, pokora, barokowy |
| 25 | 3×3 | 9 | 5 | kasza, kupka, pokaz, zakup, szopka |
| 26 | 4×3 | 12 | 5 | kasza, walka, wykaz, szalik, kilkaset |
| 27 | 4×4 | 16 | 5 | obiad, radio, zbiór, radość, zdolność |
| 28 | 3×3 | 9 | 5 | karta, matka, metal, temat, trakt |
| 29 | 4×3 | 12 | 5 | wdowa, wyraz, zarys, rasowy, zawodowy |
| 30 | 4×4 | 16 | 5 | lampa, lista, silny, ulica, lustracyjny |


### 5: Mistrzowska próba

Rozdział 5: Mistrzowska próba ma własny, niezależny postęp (`gra-w-slowa:progress-fifth-chapter:v1`), startuje od poziomu 1 i ma osobny reset oraz ekran końcowy. Plansze i hasła spełniają te same reguły różnorodności co rozdziały 3 i 4.

| Poziom | Plansza | Kafelki | Haseł | Hasła |
| ------ | ------- | ------- | ----- | ----- |
| 1 | 3×3 | 9 | 5 | aktor, kadra, krowa, marka, towar |
| 2 | 4×3 | 12 | 5 | arena, basen, nerwy, okres, bankowy |
| 3 | 4×4 | 16 | 5 | dobra, niebo, powód, pranie, prawdopodobnie |
| 4 | 3×3 | 9 | 5 | arena, krzak, nakaz, ranek, kanarek |
| 5 | 4×3 | 12 | 5 | danie, dieta, nazwa, wzrok, adwokat |
| 6 | 4×4 | 16 | 5 | dziać, podać, twarz, depozyt, odeprzeć |
| 7 | 3×3 | 9 | 5 | brawo, krowa, torba, towar, walka |
| 8 | 4×3 | 12 | 5 | banda, modny, organ, badany, nagroda |
| 9 | 4×4 | 16 | 5 | opcja, poseł, sekcja, komunia, posiłek |
| 10 | 3×3 | 9 | 5 | arena, saper, senat, taras, teren |
| 11 | 4×3 | 12 | 5 | baron, nieco, nocny, rabin, inżynier |
| 12 | 4×4 | 16 | 5 | adres, katar, numer, strata, komunikat |
| 13 | 3×3 | 9 | 5 | konar, nakaz, zakon, zamek, kamera |
| 14 | 4×3 | 12 | 5 | karta, pirat, start, wstęp, wariatka |
| 15 | 4×4 | 16 | 5 | napis, widok, domowy, odmowa, poszkodowany |
| 16 | 3×3 | 9 | 5 | epoka, opera, peron, korona, poroże |
| 17 | 4×3 | 12 | 5 | grosz, rodak, wyrok, szkoda, odgrywać |
| 18 | 4×4 | 16 | 5 | wyrok, komiks, morski, promil, skomplikowany |
| 19 | 3×3 | 9 | 5 | dolar, prawy, rywal, walor, odpływ |
| 20 | 4×3 | 12 | 5 | matka, stary, targi, logika, kilogram |
| 21 | 4×4 | 16 | 6 | domek, metal, talia, dialog, metoda, kilogram |
| 22 | 3×3 | 9 | 5 | prawy, rywal, walka, wyspa, kaprys |
| 23 | 4×3 | 12 | 5 | ocean, precz, renta, procent, rodzina |
| 24 | 4×4 | 16 | 5 | radny, zarys, czarny, czysty, dziewczyna |
| 25 | 3×3 | 9 | 5 | arena, konar, naraz, ranek, zakon |
| 26 | 4×3 | 12 | 5 | brawo, ranga, torba, towar, bariera |
| 27 | 4×4 | 16 | 5 | karta, trakt, ustać, wieść, struktura |
| 28 | 3×3 | 9 | 5 | karta, matka, temat, trakt, raptem |
| 29 | 4×3 | 12 | 5 | patyk, kartka, skakać, skarpa, praktyka |
| 30 | 4×4 | 16 | 6 | katar, rywal, stary, tekst, statek, obywatel |

Dla planszy 4×4 (16 kafelków) i długich pól odpowiedzi (w danych rozdziałów do 14 liter, a układ obsługuje hasła do 16 liter) dostosowano układ: plansza ma 4 kolumny × 4 rzędy, a kratki najdłuższych haseł skalują się, żeby zmieścić się nawet na ekranie 320 px. Pola odpowiedzi mogą przewijać się w pionie na niskich ekranach, bez poziomego przewijania.

## Stack technologiczny

- [Vite 8](https://vite.dev/) + TypeScript (strict) + waniliowy DOM/CSS — bez frameworka i bez zależności runtime,
- [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) (Workbox, `generateSW`, `autoUpdate`): manifest, precache całej aplikacji (również offline), rejestracja service workera przez `virtual:pwa-register`,
- dźwięki syntezowane w WebAudio (`src/audio.ts`), bez plików audio,
- ikony PWA generowane skryptem z wektorowego źródła (`scripts/generate-icons.mjs`, `sharp`),
- testy: Vitest (logika, dane poziomów, walidator, `localStorage`) oraz test E2E w prawdziwym Chrome (`playwright-core`, `scripts/smoke.mjs`) — pełna rozgrywka wszystkich 30 poziomów, rozdziały (1: Łatwy start, 2: Trudny skrót, 3: Twardy orzech, 4: Nowe horyzonty i 5: Mistrzowska próba, w tym plansza 4×4 z 16 kafelkami), offline i wąskie ekrany.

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
│  ├─ generate-very-hard.mjs      # weryfikator danych rozdziałów z długimi hasłami (trie + DFS)
│  ├─ level-data.json             # dane 30 poziomów normalnych dla testu E2E (litery, hasła, liczniki)
│  ├─ very-hard-level-data.json   # dane 30 poziomów rozdziału „3: Twardy orzech” dla E2E
│  ├─ next-chapter-level-data.json # dane 30 poziomów rozdziału „4: Nowe horyzonty” dla E2E
│  ├─ fifth-chapter-level-data.json # dane 30 poziomów rozdziału „5: Mistrzowska próba” dla E2E
│  ├─ very-hard-words.txt         # słownik zaakceptowanych słów 5–16 liter wszystkich rozdziałów z długimi hasłami
│  └─ smoke.mjs                   # test E2E w Chrome (wszystkie rozdziały, offline, wąskie ekrany)
├─ src/
│  ├─ game/
│  │  ├─ engine.ts                # czysta logika: ścieżki, walidacja (3×2, 3×3, 4×3, 4×4), stan, podpowiedzi, pola odpowiedzi
│  │  ├─ engine.test.ts
│  │  ├─ levels.ts                # dane 30 poziomów + eksporty RAW_VERY_HARD_LEVELS / VERY_HARD_LEVELS, RAW_NEXT_CHAPTER_LEVELS / NEXT_CHAPTER_LEVELS i RAW_FIFTH_CHAPTER_LEVELS / FIFTH_CHAPTER_LEVELS
│  │  ├─ levels.test.ts           # reguły danych wszystkich zestawów, wzorce, unikalne ścieżki, każda kolejność
│  │  └─ validate.ts              # walidator poziomów (raport błędów + statystyki)
│  ├─ audio.ts                    # syntezator dźwięków WebAudio
│  ├─ storage.ts (+ test)         # postęp, ustawienia i 5 rozdziałów (w tym osobne zapisy rozdziałów z długimi hasłami)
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
