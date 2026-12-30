// World capital-city names and coordinates, kept offline to avoid paid APIs.
// Source records in data/capitals.json; country codes are ISO 3166-1 alpha-2.
// English capital names, plus common Finnish and alternative transliterations.
const capitals = require("./data/capitals.json");
const extraNames = {
  AF:["Kabul","Kabulissa"], AL:["Tirana","Tiranassa"], AT:["Wien","Vienna","Wienissä"],
  BE:["Bryssel","Brussels","Bruxelles","Brysselissä"], BG:["Sofia","Sofiassa"],
  BR:["Brasilia","Brasília","Brasiliassa"], CA:["Ottawa","Ottawassa"],
  CH:["Bern","Berne","Bernissä"], CN:["Peking","Beijing","Pekingissä"],
  CZ:["Praha","Prague","Prahan","Prahassa"], DE:["Berliini","Berlin","Berliinissä","Berliinin"],
  DK:["Kööpenhamina","Copenhagen","Kööpenhaminassa"], EE:["Tallinna","Tallinn","Tallinnassa","Tallinnan"],
  ES:["Madrid","Madridissa"], FI:["Helsinki","Helsingin","Helsingissä","Helsinkiin","Helsingistä","Helsingfors"],
  FR:["Pariisi","Paris","Pariisissa","Pariisin"], GB:["Lontoo","London","Lontoossa","Lontoon","Lontooseen"],
  GR:["Ateena","Athens","Ateenassa"], HR:["Zagreb","Zagrebissa"], HU:["Budapest","Budapestissä"],
  ID:["Jakarta","Jakartassa"], IE:["Dublin","Dublinissa"], IL:["Jerusalem","Jerusalemissa","Jerusalemin"],
  IN:["New Delhi","Delhi","New Delhissä"], IS:["Reykjavik","Reykjavík","Reykjavikissa"],
  IT:["Rooma","Rome","Roomassa","Rooman"], JP:["Tokio","Tokyo","Tokiossa","Tokion"],
  KR:["Soul","Seoul","Soulissa"], LT:["Vilna","Vilnius","Vilnassa"],
  LV:["Riika","Riga","Riian","Riiassa"], MD:["Chișinău","Chisinau","Kishinev"],
  MX:["México","Mexico City","México City"], NL:["Amsterdam","Amsterdamissa"],
  NO:["Oslo","Oslossa"], PL:["Varsova","Warsaw","Varsovassa","Varsovan"],
  PT:["Lissabon","Lisbon","Lissabonissa"], RO:["Bukarest","Bucharest","Bukarestissa"],
  RS:["Belgrad","Belgrade","Belgradissa"], RU:["Moskova","Moscow","Moskovassa","Moskovan"],
  SE:["Tukholma","Stockholm","Tukholmassa","Tukholman"],
  SI:["Ljubljana","Ljubljanassa"], SK:["Bratislava","Bratislavassa"],
  TR:["Ankara","Ankarassa"], UA:["Kiova","Kyiv","Kiev","Kiovassa","Kiovan","Kiovaan"],
  US:["Washington","Washington DC","Washington D.C.","Washingtonin","Washingtonissa","Washingtonista","Washingtoniin"],
  VA:["Vatikaani","Vatican City","Vatikaanissa"],
  ZA:["Pretoria","Kapkaupunki","Cape Town","Bloemfontein"]
};
function normalizeCapitalName(name){
  return String(name||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[’‘]/g,"'").toLocaleLowerCase("fi-FI").trim();
}
function allPlacesWithCapitals(existing){
  const merged=existing.map(p=>({...p,names:[...p.names]}));
  for(const entry of capitals){
    const choices=[entry.name,...(extraNames[entry.iso]||[])];
    // For countries with multiple capitals, city-specific aliases are not shared
    // with the other capitals (e.g. South Africa).
    const aliases=entry.iso==="ZA"?
      (entry.name==="Cape Town"?["Cape Town","Kapkaupunki"]:
       entry.name==="Pretoria"?["Pretoria"]:["Bloemfontein"]):choices;
    const matched=merged.find(p=>p.names.some(n=>aliases.some(a=>normalizeCapitalName(n)===normalizeCapitalName(a))));
    if(matched){
      for(const alias of aliases){
        if(!matched.names.some(n=>normalizeCapitalName(n)===normalizeCapitalName(alias)))matched.names.push(alias);
      }
    }else{
      merged.push({
        names:[...new Set(aliases.filter(Boolean))],
        lat:entry.lat,lon:entry.lon,country:entry.country
      });
    }
  }
  return merged;
}
module.exports={allPlacesWithCapitals,normalizeCapitalName};
