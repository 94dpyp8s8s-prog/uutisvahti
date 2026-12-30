# OpenAI-tiivistelmät – Uutisvahti 2.1

Uutisvahti muodostaa 2–3 virkkeen suomenkielisen tiivistelmän **RSS-otsikosta ja RSS-kuvauksesta**, kun käyttäjä avaa uutisen. Malli ei lue koko artikkelia, eikä siihen käytetä hakupalvelua tai verkkoselausta. Jos lähdeteksti on lyhyt, tiivistelmä voi jäädä suppeaksi.

## 1. Luo oma API-avain

1. Avaa https://platform.openai.com/ ja kirjaudu sisään.
2. Luo API-projekti ja lisää tarvittaessa maksutapa / saldo sen Billing-asetuksissa. ChatGPT Plus -tilaus ei sisällä API-käyttöä.
3. Luo uusi **salainen API-avain**: https://platform.openai.com/api-keys.
4. Älä liitä avainta GitHubiin, sivuston JavaScriptiin, sähköpostiin tai tähän keskusteluun.

## 2. Lisää avain Renderiin

1. Avaa https://dashboard.render.com/ ja valitse Uutisvahdin web service.
2. Mene **Environment**-osioon ja lisää seuraavat arvot:

| Muuttuja | Arvo |
| --- | --- |
| `OPENAI_API_KEY` | Oma salainen API-avaimesi |
| `OPENAI_SUMMARY_MODEL` | `gpt-5.4-mini` |
| `AI_DAILY_LIMIT` | `60` |
| `AI_MONTHLY_LIMIT` | `1200` |

3. Tallenna ja ota muutokset käyttöön (Render voi käynnistää palvelimen uudelleen).

## 3. Julkaise GitHub-päivitys

Hyväksy Uutisvahdin version 2.1 muutosehdotus GitHubissa, jolloin muutokset siirtyvät `main`-haaraan. Jos Renderin automaattinen julkaisu on käytössä, se julkaisee version tämän jälkeen.

## 4. Testaa toiminta

- Avaa https://uutisvahti.onrender.com
- Avaa uutisotsikko. Ensin näkyy RSS-kuvaus, ja onnistuneen kutsun jälkeen tunniste **AI-tiivistelmä RSS-kuvauksesta**.
- Avaa sama uutinen uudelleen. Tiivistelmän pitäisi tulla jaetusta välimuistista ilman uutta OpenAI-kutsua.
- Käynnin aikana voi tarkistaa asetuksen tilanteen osoitteesta `/api/summary-status` (ei paljasta API-avainta).

## Käytön hallinta

- Tiivistelmät muodostetaan vasta käyttäjän avattua uutisen, ei kaikkia uutisia sivun latauksessa.
- Sama uutinen tiivistetään vain kerran palvelimen muistivälimuistin keston aikana; rinnakkaiset pyynnöt yhdistetään.
- Enintään kaksi pyyntöä voi olla käynnissä samanaikaisesti.
- `AI_DAILY_LIMIT` ja `AI_MONTHLY_LIMIT` rajoittavat API-kutsujen määrää **prosessin käynnissäoloaikana**, mutta eivät ole luotettava rahamääräinen kustannuskatto palvelimen uudelleenkäynnistyessä.
- Aseta erillinen käyttöilmoitus ja organisaation/projektin käyttörajat OpenAI Platformin Usage / Limits -asetuksissa ja tarkista laskutus säännöllisesti.
- Palvelimen uudelleenkäynnistys nollaa muistivälimuistin ja paikalliset laskurit. Tarkka pysyvä kuukausibudjetin valvonta vaatisi tietokannan tai kestävän avain-arvotallennuksen.
- API-avaimen puuttuessa, aikakatkaisussa, virhetilanteessa tai rajan täyttyessä näytetään alkuperäinen RSS-kuvaus.
- Tämä ei anna lupaa käyttää kustantajien koko artikkeleita; tarkista edelleen RSS-syötteiden käyttöehdot.
- Tiivistelmiin voi jäädä virheitä, joten linkki alkuperäiseen artikkeliin näkyy aina.

**Turvallisuus:** selain saa kutsua vain palvelimen tuntemia RSS-uutisten osoitteita. OpenAI-avainta ei koskaan lähetetä selaimelle. Pyynnöt on rajattu IP-kohtaisesti ja lähteiden hyväksyttyihin uutisiin.
