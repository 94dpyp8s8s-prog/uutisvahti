# Uutisvahti: uutisnäkymän esitystavan tarkistus

## Muutettu nyt

Etusivun neljä osiota ovat **Viimeiset 24 tuntia**, **Juuri nyt tärkeintä**, **Suomen uutiset** ja **Ulkomaan uutiset**. Kaikki ovat samalla tasolla järjestyksen ja näkyvyyden asetuksissa.

Oletusjärjestys: 24h-katsaus → merkittävimmät tapahtumat → Suomi ja ulkomaat. Se auttaa hahmottamaan kokonaisuuden ennen yksittäisiä uutisia. Selittävät luokkatekstit otsikoiden yläpuolelta on poistettu.

Osioiden järjestys ja näkyvyys tallentuvat selaimeen. Jos kaikki piilotetaan, lukija saa painikkeen asetusten avaamiseen. Vanha kolmen osion järjestys siirtyy uuteen neljän osion malliin.

Omat-välilehti on yhdistetty Asetuksiin. Tallennetut uutiset ja RSS-lähteiden hallinta ovat erikseen avattavissa, jolloin henkilökohtainen hallinta ei vie uutisnäkymästä tilaa. RSS-lähteiden lisäämisen, poistamisen ja aktiivisuuden tallennusavaimet pysyvät samoina. Myös kirjanmerkkien tallennusavain säilyy.

Mobiilissa neljä etusivun osioita esitetään yhtenä palstana. Työpöydällä vakiolistan Suomen ja Ulkomaan uutiset ovat rinnakkain; mukautettu järjestys muodostaa selkeän pystysuoran lukujärjestyksen. Vaalea ja mustavalkoinen tumma tila säilyvät.

## Miten tietoa kannattaa jatkossa esittää

**Yksi asia yhdessä paikassa.** 24h-katsaus vastaa kysymykseen *mitä on tapahtunut*. Juuri nyt tärkeintä vastaa *mitkä tapahtumat ovat merkittävimpiä*. Suomen ja ulkomaan listat antavat yksityiskohtaisia linkkejä. 24h-katsauksen ei tarvitse toistaa jokaista yksittäistä otsikkoa.

**Aika ja lähde selkeästi mutta huomaamattomasti.** Uutisnostossa kannattaa näyttää otsikko, julkaisija, aika ja lyhyt merkitystä avaava yhteenveto. Säilymisaika, AI-merkintä ja lähteiden lukumäärä voivat olla pienessä metatiedossa, eivät erillisiä yläotsikoita. Jos sisältö on pelkkä RSS-kuvaus, se pitää edelleen kertoa rehellisesti.

**Tapahtumat erilleen artikkeleista.** Saman tapahtuman useat otsikot ovat yhden tapahtumakortin yhteydessä. Yksittäiseen artikkeliin pääsee lähdelinkistä. Tämä vähentää toistoa.

**Päivitys rytmitetään.** Yhteinen 24h-katsaus ei tarvitse uutta AI-kutsua jokaisella käyttäjän avauksella. Tärkeimpien tapahtumien säilyminen estää uutisvirran turhan vaihtumisen. Aikaleiman esitystapa tulee yhtenäistää kaikissa API-vastauksissa.

**Toiminnot oikeaan paikkaan.** Uutisten järjestys ja osioiden näkyvyys kuuluvat Asetuksiin. Kartan välitön säätö voi pysyä Kartta-välilehdessä. RSS-lähteet ja kirjanmerkit ovat henkilökohtaisia, joten niiden paikka on Asetuksissa.

**Tyhjät tilat selviksi.** Puuttuvan 24h-katsauksen, onnistumattoman AI-yhteenvedon, alkuperäisartikkelin maksumuurin ja poissa olevien uutisten tilat on pidettävä erillään. Käyttäjän piilottaman osion ei pidä näyttää virheeltä.

## Tarkistettava julkaisemisen jälkeen

iPhone Safari / kotivalikko: neljän osion siirto, piilotus, palautus oletuksiin, pitkä RSS-lähdelista ja asetuspaneelin vieritys.

Työpöytä: normaali kahden palstan lista ja mukautetun järjestyksen yhden palstan selkeys.

Kirjanmerkit ja olemassa olevat RSS-syötteet säilyvät entisissä paikallisissa tallennusavaimissa.

24h-katsaus ja merkittävimmät tapahtumat näkyvät, ellei käyttäjä ole itse piilottanut niitä.

Huomautus: julkisen sivun verkkohakukoneen välimuistissa voi näkyä vanhoja versioita. Varsinainen tuotantovarmistus tehdään vasta Render-julkaisun jälkeen.
