# Uutisvahti – maksuton versio

Uutisvahti kokoaa viimeisen 24 tunnin RSS-uutisia Suomesta ja maailmalta. Etusivulla näytetään viisi Suomen uutista, viisi kansainvälistä uutista ja kolmen uutisen tilannekuva. Mukana ovat aiheluokittelu, kartta sekä linkit alkuperäisiin uutisiin.

## Maksuttomuus

Tämä versio ei käytä OpenAI API:a, API-avaimia eikä maksuvelvollisia tekoälypalveluita. Uutisten järjestys perustuu yksinkertaiseen avainsanapisteytykseen. Uutisten kuvaukset näytetään RSS-lähteiden tarjoamassa muodossa. Kansainvälisiä uutisia ei automaattisesti käännetä suomeksi.

Kartalla näytetään vain uutiset, joiden otsikossa tai kuvauksessa tunnistetaan jokin sisäänrakennettuun paikkaluetteloon kuuluva kaupunki. Tunnistus on yksinkertainen eikä aina löydä tapahtumapaikkaa oikein.

## Käynnistys paikallisesti

Tarvitset Node.js 20:n tai uudemman.

```bash
npm install
npm start
```

Avaa selaimessa http://localhost:3000.

## Julkaiseminen

Voit julkaista projektin Node.js-palvelussa, esimerkiksi Renderin ilmaisessa palvelutasossa:

- Build Command: `npm install`
- Start Command: `npm start`
- Node-versio: 20 tai uudempi

API-avainta tai ympäristömuuttujia ei tarvita. Hosting-palvelun ilmaistason ehdot ja mahdolliset käyttörajoitukset ovat palveluntarjoajan päätettävissä ja voivat muuttua. Oma verkkotunnus voi maksaa erikseen.

## Uutislähteet ja kartta

Palvelin hakee RSS-syötteitä Yleltä, BBC:ltä ja The Guardianilta. RSS-syötteiden osoitteet ja käyttöehdot voivat muuttua. Kartan taustakartta tulee OpenStreetMapilta; huomioi sen käyttöehdot ja attribuutiovaatimukset.

## Rajoitukset

- Uutisotsikoita ja lähdekuvauksia ei välttämättä ole suomeksi.
- Avainsanapisteytys ei ole toimituksellinen arvio.
- Sijaintien tunnistus perustuu rajattuun paikkaluetteloon.
- RSS-lähteiden saatavuus voi vaihdella.
- Ilmainen hosting ei takaa keskeytymätöntä saatavuutta tai nopeaa käynnistymistä.

## Kartan värit
Jokaisella näkyvällä uutisella on oma väri. Saman uutisen kaikki tunnistetut paikat näkyvät samanvärisinä palloina. Päällekkäiset uutismaininnat asetellaan vierekkäin. Värit vastaavat uutislistan värimerkkejä ja voivat vaihtua uutisvalikoiman päivittyessä. Kartalla ei ole yhdysviivoja.

## Versio 1.2.0
Kartta ensin, uutiset rinnakkain yli 700 px näytöillä, päivityspainike kiinteässä yläpalkissa. Alatunnisteessa v1.2.0. Päivitä kaikki tiedostot oikeisiin kansioihin.
