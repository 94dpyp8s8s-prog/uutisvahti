# Uutisvahti – Juuri nyt tärkeintä ja automaattiset AI-tilannekuvat

## Miten toimii

Uutiset-välilehden entinen vaihtuva **Kolme tärkeintä** on korvattu osalla **Juuri nyt tärkeintä**.

- Palvelin lukee edelleen olemassa olevia RSS-uutisia. Tässä vaiheessa ei osteta maksullista uutisdataa eikä haeta uutistalojen artikkeleiden kokonaisia tekstejä.
- Merkittävimpiä tapahtumia pyritään tunnistamaan otsikoiden avainsanojen, uutisten pisteytyksen ja lähteiden määrän avulla. Samankaltaiset otsikot yhdistetään varovaisesti tapahtumiksi; yksinomaan yhteinen kaupunki ei tee kahdesta uutisesta samaa tapahtumaa.
- Näytetään **enintään viisi** tärkeää tapahtumaa. Heikompi uusi uutinen ei syrjäytä kiinnitettyä tapahtumaa, ellei uuden tapahtuman arvioitu merkittävyys ylitä heikoimman noston arviota vähintään kolmella pisteellä.
- Tapahtuma säilyy enintään **24 tuntia kiinnityshetkestä**. Uusien raporttien yhteydessä voidaan päivittää noston otsikkoa tai lähdetietoja, mutta 24 tunnin kello ei nollaudu.
- Kaikille kävijöille näytetään sama palvelimen tilannekuva.
- Tavalliset Suomen ja maailman uutisvirrat, kartta, tallennetut uutiset sekä uutisen avaamisesta käynnistyvä AI-tiivistys säilyvät.

## Automaattinen tekoäly

- Vain listalle **valitut merkittävät tapahtumat** käsitellään automaattisesti. Enintään kolmen eri RSS-julkaisijan otsikot ja kuvaukset lähetetään OpenAI-palveluun.
- Mallia ohjeistetaan tekemään lyhyt suomenkielinen faktapohjainen tilannekuva, välttämään perusteettomia väitteitä ja kertomaan aineiston rajallisuudesta.
- AI:n tekemä tiivistelmä näkyy valmiina suoraan noston yhteydessä. Kun sitä ei ole vielä saatavilla, käytetään näkyvästi merkittyä RSS-kuvausta.
- Samalle nostolle tallennetaan vain yksi valmis AI-yhteenveto. Samaa AI-vastausta käytetään myös silloin, kun käyttäjä avaa noston, jotta siitä ei tule uutta laskutettavaa API-kutsua.
- AI-avainta ei jaeta selaimelle. Se käyttää edelleen Renderin `OPENAI_API_KEY`-asetusta ja valittua `OPENAI_SUMMARY_MODEL`-mallia.

## Kustannusrajoitukset

Automaattiselle tilannekuvalle oletuksena:
- `BRIEFING_AI_DAILY_LIMIT=3` → korkeintaan 3 automaattista AI-pyyntöä palvelimen tallentaman päivän aikana.
- `BRIEFING_AI_MONTHLY_LIMIT=60` → korkeintaan 60 automaattista AI-pyyntöä palvelimen tallentaman kuukauden aikana.
- `BRIEFING_AI_DAILY_LIMIT=0` → automaattisen AI-tiivistyksen pois päältä, mutta nostoja näytetään silti RSS-kuvauksilla.

Rajoituksia voi laskea Renderin Environment-osiossa. Olemassa olevat `AI_DAILY_LIMIT`- ja `AI_MONTHLY_LIMIT`-asetukset koskevat myös näitä kutsuja. AI-laskutus syntyy vain todellisista API-pyynnöistä ja riippuu käytetystä mallista ja tekstimääristä.

**Tärkeä käyttörajoitus:** Laskurit, yhteenvetojen välimuisti ja tapahtumalista tallentuvat oletuksena paikalliseen `data/briefing.json`-tiedostoon. Renderin maksuttomassa Web Service -palvelussa tiedosto **häviää, jos palvelu sammuu, käynnistyy uudelleen tai julkaistaan uudelleen**. Silloin tilannekuva muodostetaan uudestaan ja automaattiset AI-laskurit voivat nollautua. Näitä rajoja ei siis pidä pitää varsinaisena kuukausittaisena kulukattona maksuttomalla Renderillä. Aseta erillinen API-käyttöbudjetti OpenAI-palveluun ja harkitse pysyvää tietovarastoa.

Jos Render-palvelulla on pysyvä levy, osoita `BRIEFING_STATE_FILE` sen sisällä olevaan polkuun (esimerkiksi `/var/data/briefing.json`). Vaihtoehtoisesti tuotantoon voidaan liittää erillinen pysyvä tietokanta. Tällöin 24 tunnin näyttö ja kutsurajat säilyvät myös palvelun uudelleenkäynnistyksissä.

## Rajaukset

Tapahtumien tunnistaminen on kevyt heuristinen arvio, ei itsenäinen tosiasiatarkistus. Eri kielillä sama tapahtuma voi toisinaan näkyä erillisinä nostoina, ja tapahtumien merkittävyys riippuu RSS-kuvausten kattavuudesta. AI ei tässä ratkaisussa selaa uutistalojen koko artikkeleita eikä myöskään korvaa alkuperäisten julkaisujen lukemista.

## Testaus

`npm test` sisältää regressiotestit tapahtumien vakaudelle, 24 tunnin umpeutumiselle, erillisten tapahtumien tunnistamiselle, ennakoitua tärkeämmän tapahtuman vaihdolle sekä AI-yhteenvedon välimuistille ja automaattisten pyyntöjen päivärajalle. Testit eivät käytä oikeaa OpenAI-avainta.
