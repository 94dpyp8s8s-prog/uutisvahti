# Uutisvahti: viimeiset 24 tuntia, tärkeimmät tapahtumat ja artikkelitiivistelmät

## Uusi 24 tunnin katsaus

Uutiset-välilehden ylimpänä on **Viimeiset 24 tuntia**. Palvelin valitsee viimeisen 24 tunnin aikana julkaistuista RSS-uutisista enintään 21 ajankohtaista uutista, eri lähteistä ja Suomesta/maailmalta. Mukaan otetaan vain todellisia RSS-artikkeleita. Tekoäly muodostaa niistä suomenkielisen yleiskatsauksen.

- Katsaus luodaan palvelimella enintään noin kahdeksan tunnin välein ja näytetään kaikille lukijoille samasta välimuistista.
- Oletusrajoitukset `DIGEST_AI_DAILY_LIMIT=3` ja `DIGEST_AI_MONTHLY_LIMIT=90`. Arvo 0 poistaa tämän automaattisen katsauksen AI-käsittelyn.
- Olemassa olevat `AI_DAILY_LIMIT` ja `AI_MONTHLY_LIMIT` vaikuttavat myös katsaukseen ja artikkeleiden erillisiin tiivistelmiin.
- Valmis katsaus tallennetaan tiedostoon `data/digest.json` tai ympäristömuuttujan `DIGEST_STATE_FILE` osoittamaan paikkaan.
- Jos palvelin ei saa riittävästi uutisia, AI-raja täyttyy tai avain puuttuu, sivu kertoo tästä. Silloin **ei näytetä tekaistua AI-katsausta**.
- Aineisto kattaa vain Uutisvahdin seuraamat julkaisijat, ei kaikkia maailman tapahtumia.

## Juuri nyt tärkeintä

`/api/news` muodostaa tai palauttaa 24 tunnin tapahtumanostot RSS-välimuistista myös palvelimen uudelleenkäynnistyksen jälkeen. Jos tapahtumien pisteytys tai muodostus epäonnistuu, saatavilla olevista oikeista artikkeleista näytetään selvästi **tilapäisiksi** merkityt uutisnostot.

Jos tuoreita uutisia ei löydy, viimeisimmät vanhemmat uutiset voidaan näyttää **vanhoiksi** merkittyinä. Näin käyttäjälle ei väitetä vanhaa uutista uudeksi. Palvelin palauttaa lisäksi `briefingStatus`-tilakentät ongelmien erottamista varten.

## Alkuperäisartikkelin tiivistäminen

Kun käyttäjä avaa uutisen otsikon, palvelin yrittää edelleen hakea alkuperäistä HTML-artikkelia turvallisesti:

- RSS:n mahdollinen `http://`-osoite päivitetään **HTTPS**-osoitteeksi ennen verkkoyhteyttä.
- DNS/IP-osoitteiden julkisuus tarkistetaan, ja osoite sidotaan TLS-yhteyteen.
- IPv4-yhteyttä suositaan palvelinympäristöissä, joissa IPv6-reititys ei toimi.
- Useampia julkaisijoiden HTML-artikkelirakenteita tuetaan, mukaan lukien lyhyemmät mutta aidot artikkelit.
- `noindex` ei enää yksin estä artikkelin lukemista; erillistä `noai`-rajoitusta kunnioitetaan.
- Julkaisijan estoa, kirjautumista tai maksumuuria **ei kierretä**.
- Jos tekstiä ei saada, käyttäjälle näytetään **RSS-varatiivistelmä** ja kerrotaan miksi alkuperäislähde ei ollut käytettävissä.

Julkaisijoiden käyttöehtoja on noudatettava. Palvelu ei julkaise koko artikkelitekstiä vaan korkeintaan lyhyen AI-yhteenvedon ja linkin lähteeseen.

## Render ja tallennuksen pysyvyys

Renderin maksuttomassa Web Service -ympäristössä paikalliset `data/*.json`-tiedostot voivat hävitä julkaisun tai uudelleenkäynnistyksen yhteydessä. Silloin myös AI-katsauksen välimuisti ja omat kutsumäärälaskurit voivat nollautua. **Aseta OpenAI Platformiin erillinen käyttöbudjetti**, jos haluat euromääräisen kulukaton. Täysin pysyvä 24 tunnin tilannekuva kaikissa käynnistystilanteissa edellyttää pysyvää tietovarastoa.

Aiempi GitHub-päivitys #23 ei ollut yhdistetty, kun tämä ominaisuus aloitettiin. Tämä toteutus sisältää sitä vastaavat uutisnostojen palautus- ja tilatietokorjaukset, joten vanhaa #23-muutosta ei tule yhdistää tämän uuden päivityksen päälle ilman ristiriitojen tarkistusta.

## Testaus

`npm test`: automaattiset testit katsauksen 24 tunnin aikarajalle, eri uutislähteiden tasapainolle, AI-katsauksen tallennukselle ja välimuistille, tapahtumanostojen palautumiselle sekä alkuperäisen HTML-tekstin poiminnalle. Todellista iPhone- tai eri uutistalojen tuotantotestiä ei ole suoritettu.
