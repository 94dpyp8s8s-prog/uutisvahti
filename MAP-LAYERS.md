# Uutisvahti 2.4.0 – karttatyypit ja alueen uutiset

Kartta-välilehdellä voi nyt valita seuraavista pohjakartoista:

- **Tiekartta:** OpenStreetMapin tavallinen tiekartta.
- **Maastokartta:** OpenTopoMap. Näyttää korkeuskäyriä ja maastonmuotoja.
- **Satelliittikartta:** Esri World Imagery, satelliitti- ja ilmakuvapohjakartta.

Kartan omat valinnat tallentuvat selaimen tai iPhone-sovelluksen paikalliseen tallennustilaan. Valinta **Näytä uutispallot** piilottaa tai näyttää uutisten karttapisteet, mediapisteet, sijainnin ankkurimerkit ja niihin osoittavat viivat.

## Alueen uutiset

Kartan alla on **Alueen uutiset** -lista. Siinä näytetään ne lähteistä haetut uutiset, joiden *tunnistetut tapahtumapaikat* sijaitsevat näkyvän karttaruudun sisällä. Pelkkä uutismedian toimiston sijainti ei tuo uutista listaan. Liikkuminen ja zoomaus päivittävät listan, ja aiheen suodatusta sovelletaan myös tuloksiin. Yhdestä uutisesta näytetään vain yksi tulos, vaikka se mainitsisi monta alueella sijaitsevaa paikkaa.

Uutiset järjestetään käyttäjän valitsemalla uusimmat/tärkeimmät-järjestyksellä. Lista näyttää enintään 50 riviä kerrallaan; lähentäminen rajaa aluetta. Kartalla näytetään **yksi uutispallo per paikannettu kaupunki/sijaintikoordinaatti**. Jos paikkakunnalla on monta uutista, pallossa näytetään uutisten lukumäärä. Pallon klikkaus avaa kartan alle kyseisen kaupungin otsikkolistan: noin viisi otsikkoa näkyy kerralla, muut löytyvät vierittämällä listaa. Listaa ei lyhennetä kaupunginäkymässä. Karttaa voi zoomata hiiren rullalla; siirtäminen tai zoomaus palauttaa listan näkyvän kartta-alueen uutisiin. Pallojen piilottaminen ei piilota alueen uutislistaa.

## Karttatasojen saatavuus ja ehdot

Karttakuvat ladataan suoraan kolmannen osapuolen palvelimilta. Tiekartan, maastokartan ja satelliittikartan palvelimet ovat eri organisaatioiden ylläpitämiä. Kaikki edellyttävät kartan alareunan tekijänoikeus- ja lähdemerkintöjä.

**Ennen julkista kaupallista tai suurta käyttöä** tarkista kunkin karttapalveluntarjoajan kulloinkin voimassa olevat palveluehdot, käyttörajoitukset ja mahdolliset maksut:
- https://operations.osmfoundation.org/policies/tiles/
- https://wiki.openstreetmap.org/wiki/OpenTopoMap
- https://www.esri.com/en-us/legal/terms/full-master-agreement (tarkista World Imagery -pohjakartan ja sovelluksen käyttöoikeudet)

Avoimen URL-osoitteen toimiminen ei itsessään tarkoita rajatonta kaupallista käyttöoikeutta. Jos karttataso ei lataudu tai on käyttörajoitettu, vaihda tiekarttaan. Maksullisia kartta-API-avaimia ei ole lisätty, eikä uutta OpenAI-API-käyttöä synny kartasta.

## Tarkistus

JavaScript-syntaksi tarkistettu, karttatasojen ja käyttäjäasetusten kytkennät tarkistettu koodista. Oikeaa iPhone-selaintestiä tai karttapalvelimien saatavuutta kaikilla alueilla ei vahvistettu.
