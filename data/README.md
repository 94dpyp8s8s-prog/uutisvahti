# Pääkaupunkien sijaintiaineisto

`capitals.json` sisältää **199 valtion/valtiollisen toimijan** yhteensä **201 pääkaupunkisijaintia** (mukaan lukien monipääkaupunkiset valtiot). Aineisto on pakattu paikallisesti, joten kartan pääkaupunkitunnistus ei tee maksullisia API-kutsuja.

Lähteet:
- [mledoze/countries](https://github.com/mledoze/countries): valtioiden tunnisteet, pääkaupungit ja suomenkieliset maanimet (ODbL).
- [katerinaSo/countries_cities_data](https://github.com/katerinaSo/countries_cities_data/blob/main/country-capitals.csv): pääkaupunkien koordinaattitiedot.
- [Stefie/geojson-world](https://github.com/Stefie/geojson-world/blob/master/capitals.geojson): varakoordinaatit puuttuville kaupungeille.
- Yksittäiset ajantasaiset tarkistukset: Gitega (UNGEGN), Ciudad de la Paz (Päiväntasaajan Guinean hallituksen asetus 2.1.2026), sekä muita hallinnollisia pääkaupunkeja.

Sovellus yhdistää kaupunkien englanninkieliset, vaihtoehtoiset ja yleisimmät suomenkieliset nimet; suomen sijamuotoja on lisätty valikoiduille keskeisille pääkaupungeille. Täydellistä nimivariaatioiden tai maiden poliittisten erityistilanteiden tunnistusta ei taata. Aineistossa on myös muutamia rajallisesti tunnustettuja valtiollisia toimijoita. Valtion nimen mainitseminen ei automaattisesti tarkoita pääkaupungin mainintaa.
