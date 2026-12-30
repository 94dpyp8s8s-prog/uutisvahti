# Uutisvahti: suojattu ylläpito ja Cloudflare Web Analytics (Render)

## 1. Julkaise GitHubin päivitys

Hyväksy Uutisvahdin ylläpito- ja Cloudflare-päivityksen pull request. Renderin automaattinen julkaisu ottaa muutokset käyttöön.

**Ylläpito löytyy** osoitteesta https://uutisvahti.onrender.com/admin.

## 2. Määritä ylläpitosalaisuus Renderissä

Avaa https://dashboard.render.com/ → Uutisvahdin Web Service → **Environment**.

Lisää kaksi erillistä ympäristömuuttujaa:

- `ADMIN_PASSWORD` = vain sinun tuntemasi pitkä ja yksilöllinen ylläpitosalasana, **vähintään 16 merkkiä**.
- `ADMIN_SESSION_SECRET` = **eri arvo kuin salasana**, vähintään 32 täysin satunnaista merkkiä. Tämä allekirjoittaa kirjautumisevästeet. Voit luoda arvon luotettavalla salasanojen hallintaohjelmalla.

Älä kirjoita salasanaa tai allekirjoitussalaisuutta GitHubiin, lähdekoodiin, Cloudflareen tai chat-keskusteluun. Tallenna Renderissä valitsemalla **Save, rebuild and deploy** tai vastaava uudelleenjulkaisun tekevä asetus.

Kun molemmat arvot ovat asetettu, avaa https://uutisvahti.onrender.com/admin ja kirjaudu `ADMIN_PASSWORD`-salasanalla. Kirjautumisen kesto on enintään 12 tuntia. Kirjaudu lopuksi ulos.

**Jos näet "Ylläpito ei ole vielä käytössä"**, toinen arvoista puuttuu tai on liian lyhyt. Näkymä ei paljasta mitään salaisia arvoja.

Ylläpidon kirjautumistunnus on pelkkä salasana, ei erillistä sähköpostia. Koska julkiseen verkkoon avattu kirjautumissivu on turvallisuuskriittinen, käytä vahvaa satunnaista salasanaa ja Renderin HTTPS-osoitetta. Kirjautumisyrityksiä rajoitetaan palvelimen muistissa; rajoitin nollautuu, kun palvelin käynnistyy uudelleen.

## 3. Cloudflare Web Analytics on jo lisätty

Cloudflare Web Analytics -skripti on asennettu Uutisvahdin julkiselle sivulle suoraan `public/index.html`-tiedostoon. Käyttäjä toimitti Cloudflaren Web Analytics -seurantatunnisteen. Se on **julkinen verkkosivustotunniste**, ei Cloudflaren salainen API Token.

**Sinun ei tarvitse lisätä Cloudflare-tunnistetta Renderin Environment-asetuksiin.** Julkaise GitHub-päivitys ja avaa https://uutisvahti.onrender.com. Seurantatiedot alkavat näkyä Cloudflaren Web Analytics -hallintapaneelissa, kun Cloudflare on vastaanottanut liikennettä. Tulosten päivittymisessä voi olla viive.

Seurantaskripti ladataan vain julkisella sivulla, ei suojatulla `/admin`-sivulla. Hallintanäkymän linkki Cloudflareen näyttää pitkän aikavälin tilastot omalla Cloudflare-tililläsi.

Kun siirryt myöhemmin omaan verkkotunnukseen, tarkista Web Analytics -sivuston hostname Cloudflaren hallinnasta.

**Älä lisää GitHubiin Cloudflaren salaista API Tokenia tai Global API Keytä.** Niitä ei tarvita.

## 4. Mitä /admin näyttää?

Vain kirjautuneelle ylläpitäjälle:

- Palvelimen käynnistyksen jälkeen tapahtuneet etusivun **latauskerrat** (ei yksilöllisiä käyttäjiä).
- Tällä hetkellä muistissa olevien uutisartikkelien määrän.
- Cloudflare-seurannan asennustilan (julkinen skripti on asennettu).
- Linkin yksityiseen Cloudflare-hallintapaneeliin, jossa näkyvät kävijäanalytiikan oikeat pitkän aikavälin mittarit.

**Tärkeää:** /admin ei tällä hetkellä hae Cloudflaren todellisia kävijälukuja API:n kautta; linkki avaa erillisen Cloudflare Dashboardin. Tämä on tarkoituksellinen: Cloudflaren hallintapaneeli on jo käyttäjätilillä suojattu, eikä Uutisvahdin palvelimelle tarvitse lisätä Cloudflaren salaisia API-oikeuksia.

Renderin ilmaisversiossa palvelimen muisti nollautuu uudelleenkäynnistyksessä. /admin-sivun paikallista latauskertalaskuria ei pidä käyttää historiallisena kävijätilastona. Cloudflaren historiatiedot säilyvät erillisessä Cloudflare-palvelussa.

## Turvallisuus

- Ylläpitosivu ja kirjautuminen eivät sisälly julkisen sivuston navigaatioon.
- Salasanoja ei aseteta lähdekoodiin eikä selaimelle lähetettävään JavaScriptiin.
- Kirjautumiseväste allekirjoitetaan palvelimen salaisuudella ja merkitään HttpOnly / SameSite=Strict / Secure HTTPS-palvelussa. Kirjautumisen voimassaolo on 12 tuntia.
- Ylläpitosivun robots- ja välimuistiasetukset estävät tavanomaista indeksointia ja välimuistiin tallentamista.
- Kirjautuminen ja uloskirjautuminen edellyttävät saman alkuperän POST-pyyntöä.
- Liiallisia virheellisiä kirjautumisyrityksiä rajoitetaan palvelimen muistissa.
- Ylläpidon ulkoasuun ei ladata Cloudflare-seurantaskriptiä.

Tietosuoja: Cloudflare Web Analytics kerää vierailujen teknisiä tietoja. Lisää ennen käyttöönottoa sivustolle asianmukainen tietosuojaseloste ja varmista, että käsittely täyttää sovellettavat tietosuojavaatimukset.

Viitteet:
- https://developers.cloudflare.com/web-analytics/get-started/
- https://render.com/docs/configure-environment-variables
- https://render.com/docs/free
