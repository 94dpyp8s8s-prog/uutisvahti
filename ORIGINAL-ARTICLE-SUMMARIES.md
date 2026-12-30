# Uutisvahti – tiivistelmä alkuperäisestä uutisartikkelista

## Käyttö

Kun käyttäjä avaa uutisen otsikon Uutiset-, Kartta- tai Omat-välilehdellä, Uutisvahdin palvelin yrittää hakea uutisen **alkuperäisen julkaisijan avoimen HTML-artikkelitekstin** ja luoda siitä lyhyen, suomenkielisen tekoälytiivistelmän.

- Käyttäjä ei joudu pois Uutisvahdista: tiivistelmä näkyy avatun otsikon alla.
- Näytössä kerrotaan, onko tiivistelmä laadittu **alkuperäisestä uutisartikkelista** vai vain **RSS-kuvauksesta**.
- Jos artikkeli on maksumuurin takana, julkaisu on JavaScript-sovellus tai lähde estää automaattisen lukemisen, luodaan tiivistelmä edelleen RSS-kuvauksesta. Sivusto ei ohita maksumuureja tai kirjautumisia.
- Alkuperäisen uutisen avaamislinkki säilyy aina mukana.
- Kun sama uutinen avataan uudelleen, valmis AI-tiivistelmä palautetaan palvelimen ja selaimen välimuistista, eikä samasta uutisesta makseta uudestaan saman palvelinprosessin aikana.

## Kulut ja rajoitukset

Uutisartikkelin haku ei edellytä uutta maksullista uutisrajapintaa, mutta julkaisijan ehdot voivat rajoittaa sisällön käyttöä. OpenAI API -kutsussa artikkeliteksti on RSS-kuvausta pidempi, joten **yhden AI-tiivistelmän hinta voi nousta**, vaikka tiivistelmien lukumäärä pysyy samana.

Nykyiset `OPENAI_API_KEY`, `OPENAI_SUMMARY_MODEL`, `AI_DAILY_LIMIT` ja `AI_MONTHLY_LIMIT` jatkavat toimintaansa. Automaattinen `Juuri nyt tärkeintä` -tilannekuva pysyy toistaiseksi RSS-lähteisiin perustuvana, eikä jokaisen sivulatauksen yhteydessä haeta artikkeleita.

## Tietoturva ja kustannushallinta

- Vain jo palvelimen tuntemia RSS-uutisosoitteita voi pyytää tiivistettäväksi (nykyinen `/api/summary`-reitin URL-tarkistus).
- Artikkelien haku hyväksyy vain HTTPS-yhteydet julkisiin verkkopalvelimiin. DNS tarkistetaan, ja osoitteet lukitaan tarkistettuun julkiseen IP-osoitteeseen yhteyden muodostamisen ajaksi. Näin pyritään torjumaan SSRF-yritykset.
- Uudelleenohjauksia voidaan seurata vain saman julkaisijan hostiin (www-variantti sallitaan), enintään kaksi kertaa.
- HTML-vastauksen enimmäiskoko on 1,8 Mt. AI:lle lähetetään enintään 10 000 merkkiä uutisartikkelin poimitusta tekstistä. Yhteyden aikakatkaisu on 9 sekuntia.
- Tietoja poimitaan ensisijaisesti artikkelin `articleBody`-rakenteesta tai uutisen HTML-kappaleista. Mainokset, navigaatio ja sivupalkit rajataan pois.
- Kuten ennenkin, OpenAI-avain pysyy vain Renderin palvelimella.
- Aiemmat päivä- ja kuukausikohtaiset tekoälypyyntörajat, rinnakkaisuusraja ja 25 pyyntöä minuutissa IP-kohtainen yhteenvedon hakurajoitus jäävät voimaan.
- Lähdesisällön mahdollisia komentoja ei suoriteta vaan niitä käsitellään vain tietona.

## Julkaisu

GitHub PR:n yhdistäminen päivittää Renderin. Uusi riippuvuus `cheerio@1.0.0` asennetaan normaalissa Renderin `npm install` -vaiheessa. Jos Renderin Build Command on asetettu poikkeavasti, varmista että riippuvuudet asennetaan ennen `node server.js` -käynnistystä.

Jos julkaisijan ehdot eivät salli artikkelitekstin automaattista hakua tai käsittelyä, kyseinen julkaisija täytyy poissulkea tästä ominaisuudesta. Uutisvahti ei tallenna eikä julkaise artikkelien kokonaisia tekstejä, vaan vain omin sanoin laaditun lyhyen yhteenvedon ja linkin lähteeseen.

## Testaus

`npm test` kattaa uutisartikkelitekstin HTML-poiminnan, maksumuurin/lyhyen tekstin fallbackin, yksityisten osoitteiden estämisen, julkisen DNS/IP-rajoituksen, automaattisen AI-tilannekuvan erottamisen alkuperäisartikkelitiivistelmistä sekä valmiiden tiivistelmien välimuistin. Todellista eri uutistalojen tuotantotestiä ei ole suoritettu.
