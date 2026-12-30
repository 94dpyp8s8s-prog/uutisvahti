# Uutisvahti iPhonelle

Uutisvahti 1.9.0 on PWA-verkkosovellus (Progressive Web App). Se asentuu iPhonen aloitusnäyttöön ilman App Storea tai Apple Developer -maksua.

## Asennus

1. Avaa iPhonen **Safari**.
2. Siirry osoitteeseen **https://uutisvahti.onrender.com**.
3. Napauta Safarin **Jaa**-painiketta.
4. Valitse **Lisää Koti-valikkoon**. Jos iPhone tarjoaa valinnan **Avaa verkkoappina**, laita se päälle.
5. Hyväksy lisäys. Koti-valikkoon tulee vihreä **Uutisvahti**-kuvake.

Sovellus avautuu omaan ikkunaansa ilman Safarin osoiteriviä. Se sisältää saman uutiskartan, RSS-lähteet ja lähdevalinnat kuin verkkosivusto.

## Huomioita

- Sovellus on PWA, ei App Storessa julkaistu natiivisovellus.
- Uutiset ja karttalaatat edellyttävät verkkoyhteyttä; offline-tilassa näytetään selkeä yhteysilmoitus.
- RSS-lähdevalinnat säilytetään selaimen omassa paikallisessa tallennustilassa. iPhonen aloitusnäytön sovelluksen ja erillisen Safari-istunnon tallennustiedot eivät välttämättä synkronoidu keskenään.
- Sovellus käyttää samoja Render-palvelimen resursseja kuin verkkosivusto; erillistä sovelluspalvelinta ei tarvita.
- Kuvakkeet: `public/icons/uutisvahti-180.png` (Apple), `uutisvahti-192.png` ja `uutisvahti-512.png` (PWA).
- Yhteydettömän tilan tiedosto: `public/offline.html`, palvelutyöntekijä: `public/sw.js`. API-vastauksia ei tallenneta välimuistiin.
