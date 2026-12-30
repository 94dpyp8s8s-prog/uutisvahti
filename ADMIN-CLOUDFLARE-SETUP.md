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

## 3. Ota käyttöön Cloudflare Web Analytics

Cloudflare toimii myös **ilman omaa verkkotunnusta ja ilman DNS-muutoksia**.

1. Kirjaudu https://dash.cloudflare.com/ ja avaa **Web Analytics**.
2. Valitse **Add a site**, ja sivuston hostname-kenttään **uutisvahti.onrender.com** (ilman `https://`-etuliitettä ja polkua).
3. Valitse Cloudflaren ohjeiden mukainen manuaalinen JavaScript-snippet-asennus, ei DNS-proxyä tai automaattista injektointia.
4. Cloudflare antaa JS-snippetin, jossa on `data-cf-beacon='{"token":"..."}'`. Kopioi **vain `token`-kentän 32-merkkinen heksadesimaalinen arvo**, ei koko skriptiä.
5. Lisää Renderin Environment-osioon `CLOUDFLARE_WEB_ANALYTICS_TOKEN` = tämä 32-merkkinen token.
6. Valitse Renderissä **Save, rebuild and deploy**. Seurantaskripti ladataan tämän jälkeen automaattisesti vain julkisella Uutisvahdin sivulla.
7. Tarkista Cloudflaren **Web Analytics** -hallintapaneelista, että liikennettä kertyy. Tilastojen ilmestymisessä voi olla viive.

**Cloudflaren Web Analytics token on julkinen sivustotunniste**, ei salainen Cloudflare API Token. Älä lisää GitHubiin Cloudflaren salaista API Tokenia tai Global API Keytä: niitä ei käytetä tässä toteutuksessa.

Jos hankit myöhemmin oman verkkotunnuksen, lisää uusi hostname Cloudflaren analytiikkaan (tai muokkaa seurannan sivustoa) ja päivitä tarvittaessa Renderin seurantatunniste.

## 4. Mitä /admin näyttää?

Vain kirjautuneelle ylläpitäjälle:

- Palvelimen käynnistyksen jälkeen tapahtuneet etusivun **latauskerrat** (ei yksilöllisiä käyttäjiä).
- Tällä hetkellä muistissa olevien uutisartikkelien määrän.
- Cloudflare-seurannan asetusvalmiuden (onko muotoilultaan kelvollinen tunniste asetettu).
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
