# Uutisvahti – ulkoasu ja asetukset

## Teeman valinta

Avaa Uutisvahdin oikeassa yläkulmassa **Asetukset** (puhelimessa rataskuvake). Valitse **Ulkoasu**:

- **Laitteen teema (oletus)** seuraa automaattisesti esimerkiksi iPhonen vaalean tai tumman tilan asetuksia.
- **Vaalea** säilyttää Uutisvahdin aiemman ulkoasun.
- **Tumma** näyttää tumman taustan ja vaaleat tekstit.

Teemavalinta tallentuu paikallisesti samaan selaimeen/PWA-sovellukseen. Laitteen teeman vaihtaminen vaikuttaa Uutisvahtiin heti, jos **Laitteen teema** on valittuna.

## Muut asetukset

- **Kartan oletuspohja:** tiekartta, maastokartta tai satelliittikartta. Valinta synkronoituu myös Kartta-välilehden karttatason valitsimeen, ja se muistetaan selaimessa.
- **Uutisten järjestys:** tärkeimmät tai viimeisimmät ensin. Valinta synkronoituu myös sivun yläpalkin lajittelun kanssa.
- **Uutisosioiden järjestys:** Tilannekuva, Suomen uutiset ja Ulkomaan uutiset. Nosta ja laske osioita nuolipainikkeilla. Puhelimessa osiot ovat aina yhdellä palstalla tässä valitussa järjestyksessä.
- **Palauta oletusasetukset** palauttaa järjestyksen, kartan, teeman ja lajittelun. Se ei poista tallennettuja uutisia tai RSS-lähdevalintoja.

Valinnat eivät vaadi käyttäjätiliä.

## Logo ja iPhone-aloitusnäyttö

Sivuston logona, favicon-kuvakkeena ja iPhonen koti-valikon kuvakkeena käytetään käyttäjän hyväksymää valkoista U-kirjainta mustalla, laadukkaasti viimeistellyllä pohjalla.

Alkuperäinen 180 × 180 PNG on tallennettu GitHubiin polkuun `public/icons/uutisvahti-180-v2.png`. Sivuston logona käytetään samaa kuvaa `public/icons/uutisvahti-logo.svg`-tiedostoon upotettuna. Renderin käynnistyessä palvelin generoi siitä standardinmukaiset 192 × 192 ja 512 × 512 PNG-kuvakkeet ilman lisäriippuvuuksia (`generate-icons.js`).

**Jo iPhonen aloitusnäyttöön asennettu Uutisvahti** saattaa säilyttää vanhan kuvakkeensa välimuistissa. Uusi kuvake tulee varmasti käyttöön, kun poistat **vain aloitusnäytön vanhan pikakuvakkeen** ja lisäät Uutisvahdin uudelleen Safarin Jaa-valikosta → Lisää Koti-valikkoon. Tallennetut uutiset ja asetukset ovat selaimen omassa paikallisessa tallennustilassa; niiden säilyminen riippuu iOS:n tiedonhallinnasta ja poistotavasta, joten älä tyhjennä verkkosivuston tietoja.

## Julkaisu ja testaus

Muutokset julkaistaan Renderiin yhdistämällä GitHubin pull request päähaaraan.

Tarkistettu: HTML-asetustunnisteet, JavaScript-syntaksi, teeman seuraamislogiikka, uutisosion järjestys, kartta-asetusten synkronointi, manifestin kuvakepolut ja SVG/PNG-ikonin lähdetiedosto. Lisäksi uusi `test/icons.test.js` tarkistaa PNG-kuvakkeiden generoinnin, kun `npm test` suoritetaan Node-ympäristössä.

Todellista iPhone-laitetestiä tai Render-julkaisua ei ole vielä suoritettu.
