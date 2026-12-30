# Uutisvahdin 12 kuukauden katsaus

## Lähteet ja kattavuus

Vuosikatsauksen tärkein historialähde on englanninkielisen Wikipedian vuosittainen **Events**-luettelo, jonka tietoja Uutisvahti noutaa MediaWiki API:n kautta kahdelta kalenterivuodelta. Tämä riittää kattamaan liukuvan 365 vuorokauden ajanjakson myös vuodenvaihteessa. Wikipedian tapahtumat ovat toimitetusti valikoituneita, mutta eivät virheetön tai täydellinen kuva maailman uutisista.

Toinen lähde on Uutisvahdin käytössä olevien RSS-uutissyötteiden **tähän sovellukseen vähitellen tallentuva** tapahtuma-arkisto. Käyttäjän omien RSS-lähteiden aineisto ei kuulu kaikille yhteiseen vuosikatsaukseen.

Katsaus poimii tapahtumia eri kuukausilta, eikä perustu vain edellisen päivän RSS-otsikoihin. AI-katsaus muodostuu aikaisintaan, kun arkistossa on merkintöjä vähintään kuudelta eri kuukaudelta. Aineiston todellinen alku- ja loppupäivä, lähteet sekä osittainen kattavuus ilmoitetaan käyttöliittymässä. Puuttuvia tapahtumia ei saa keksiä.

## API ja kustannukset

- `/api/news` sisältää `yearReview`-olion: `status`, `summary`, `generatedAt`, `coverageStart`, `coverageEnd`, `monthsCovered`, `articleCount`, `partial`, `externalSources`, `sourceErrors`.
- Wikipedia-arkistoa haetaan enintään noin viikoittain onnistuneen haun jälkeen, paitsi jos Render käynnistyy uudelleen ja paikallinen tiedosto on kadonnut. Hakua ei tehdä joka sivulatauksella.
- AI-vuosikatsaus päivitetään enintään kerran seitsemässä vuorokaudessa, oletusarvoisesti korkeintaan neljä AI-kutsua kuukaudessa. Lisäksi yleiset OpenAI-kiintiöt pätevät. Ympäristömuuttuja `YEAR_REVIEW_AI_MONTHLY_LIMIT` voi rajoittaa lukua.
- `OPENAI_API_KEY` tarvitaan AI-tiivistelmään, ei historiatietojen hakuun.
- Aineisto on jaettu tekstikatkelmiksi eikä kokonaisia maksullisia uutisartikkeleita tallenneta.

## Tekijänoikeus

Wikipedian sisältö on saatavilla CC BY-SA -lisenssillä. Sivun katsauksen yhteydessä kerrotaan lähdesivut ja lisenssi. Jos sivuston käyttötarkoitus laajenee, tarkista myös Wikipedian attribuutiota ja johdannaisteoksia koskevat velvoitteet.

## Render Free ja luotettavuus

Renderin ilmaisessa palvelussa paikallinen `data/year-review.json` voi kadota palvelimen uudelleenkäynnistyksessä. Tästä syystä Wikipedian vuosiluettelot haetaan tarvittaessa uudelleen; tapahtumakatsaus ei vaadi vuoden yhtäjaksoista palvelinkäyttöä. Viime aikojen RSS-uutiset täydentävät katsauksen kattavuutta vain, jos paikallinen arkisto säilyy.

Mikäli Wikipedian sivusto rajoittaa MediaWiki API:n käyttöä tai historian jäsentäminen epäonnistuu, katsaus näyttää sen sijaan keskeneräisen kattavuuden tilan tai muun selkeän virheilmoituksen. Palvelin ei keksi vuoden tapahtumia.

## Toimivuuden tarkistus

1. Näytä etusivulla `Viimeiset 24 tuntia` ja `Viimeiset 12 kuukautta` omilla korteillaan.
2. Tarkista asetusten viisi siirrettävää/piilotettavaa osiota ja migraatio vanhasta neljän osion järjestyksestä.
3. Tarkista `/api/news.yearReview` historiatietojen latauduttua.
4. Varmista Wikipedia-lähdelinkkien sekä kattavuuden näkyminen valmiissa yhteenvedossa.
5. Jos `OPENAI_API_KEY` puuttuu, varmista että käyttäjälle näytetään oikea tilanne eikä keksittyä yhteenvetoa.
6. Render-julkaisun jälkeen kokeile verkkosivua sekä iPhonen kotivalikkosovellusta.
