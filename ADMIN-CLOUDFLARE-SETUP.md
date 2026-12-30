# Uutisvahti: suojattu ylläpito ja Cloudflare Web Analytics (Render)

## 1. Julkaise GitHubin päivitys

Hyväksy Uutisvahdin ylläpito- ja Cloudflare-päivityksen pull request. Renderin automaattinen julkaisu ottaa muutokset käyttöön.

**Ylläpito löytyy** osoitteesta https://uutisvahti.onrender.com/admin.

## 2. Ylläpidon kirjautuminen Renderissä

Avaa https://dashboard.render.com/ → Uutisvahdin Web Service → **Environment**.

Lisää tai säilytä asetus:

- `ADMIN_PASSWORD` = vain sinun tuntemasi pitkä ja yksilöllinen salasana, **vähintään 16 merkkiä**.

**Ylläpito ei enää käytä kirjautumisevästeitä eikä tarvitse `ADMIN_SESSION_SECRET`-asetusta.** Vanha asetus saa jäädä Renderiin, mutta se ei vaikuta kirjautumiseen. Älä koskaan kirjoita salasanaa GitHubiin tai keskusteluun.

Julkaisun jälkeen avaa **https://uutisvahti.onrender.com/admin** suoraan tavallisessa selaimessa (Chrome, Firefox tai Safari). Selain näyttää oman kirjautumisikkunansa.

- **Käyttäjätunnus:** `admin`
- **Salasana:** Renderiin asetettu `ADMIN_PASSWORD`

Kun tunnukset ovat oikein, sama `/admin`-osoite näyttää tilastosivun. Salasana tarkistetaan jokaisella pyynnöllä, joten istuntoevästeen estyminen ei voi enää palauttaa kirjautumislomakkeeseen.

**Uloskirjautuminen:** HTTP Basic -tunnistautumisessa selaimet saattavat säilyttää käyttäjätunnuksen ja salasanan avoimen selainistunnon ajan. Ylläpitoon kannattaa kirjautua yksityisessä/Incognito-ikkunassa ja sulkea se käytön jälkeen. Erillistä uloskirjautumispainiketta ei ole. Käytä aina Renderin HTTPS-osoitetta.

Jos kirjautumisikkuna ei avaudu, sulje vanha välilehti ja avaa ylläpito erillisessä normaalissa selaimessa. Jos käyttäjätunnus/salasana hylätään, tarkista Renderin oikea Environment-arvo ja julkaisu.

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

- `/admin` on suojattu HTTP Basic -tunnistautumisella, joka toimii **vain suojatussa HTTPS-yhteydessä turvallisesti**.
- Salasanaa ei tallenneta lähdekoodiin eikä Uutisvahdin julkiselle verkkosivulle.
- Virheellisiä kirjautumisyrityksiä rajoitetaan palvelimen muistissa (10 yritystä 15 minuutissa per IP).
- Ylläpitosivu estää välimuistiin tallentamisen ja tavanomaista indeksointia.
- Tunnistautumisessa ei käytetä selaimen istuntoevästeitä. Sulje yksityinen selainikkuna käytön jälkeen.

Tietosuoja: Cloudflare Web Analytics kerää vierailujen teknisiä tietoja. Lisää ennen käyttöönottoa sivustolle asianmukainen tietosuojaseloste ja varmista, että käsittely täyttää sovellettavat tietosuojavaatimukset.

Viitteet:
- https://developers.cloudflare.com/web-analytics/get-started/
- https://render.com/docs/configure-environment-variables
