# Uutisvahdin 12 kuukauden katsaus (poistettu)

Vuosikatsaus poistettiin käyttöliittymästä 30.12.2026 ja palvelimen
taustatoiminnoista 31.12.2026. Palvelin ei enää hae Wikipedian
vuosiluetteloita, muodosta AI-vuosikatsausta eikä palauta sitä
`/api/news`-vastauksessa. Myös vuosikatsauksen päivitysrajapinta on poistettu.
`YEAR_REVIEW_AI_MONTHLY_LIMIT` ei enää vaikuta palvelimeen.

Viimeisten 7 päivän kooste käyttää erillistä RSS-viikkoarkistoa
(`data/weekly-archive.json`, tarvittaessa `WEEKLY_ARCHIVE_STATE_FILE`).
Ensimmäisessä käynnistyksessä siitä puuttuvat tiedot voidaan siirtää
vanhasta `data/year-review.json`-arkistosta: vain tuoreet RSS-uutiset
siirretään, ei Wikipedia-tapahtumia tai vuosikoosteita. Vanha tiedosto
jätetään koskemattomaksi. Renderin maksuttomassa ympäristössä
paikalliset tiedostot voivat edelleen kadota uudelleenkäynnistyksessä.
