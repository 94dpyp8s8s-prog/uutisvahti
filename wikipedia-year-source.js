"use strict";
/* Curated historical event summaries from Wikipedia annual event lists.
 * Two annual pages cover a rolling year; no paywall or news API key.
 * Wikimedia text is CC BY-SA: UI must link to the source and license. */
const cheerio=require("cheerio");
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const SOURCE_TTL=7*24*3600*1000;
const MAX_HTML=2800000;
function parseAnnualEvents(html,year,now=Date.now()){
  const $=cheerio.load(html);
  const items=[];
  const headings=$("h2,h3,h4").toArray();
  for(const heading of headings){
    const month=MONTHS.find(m=>$(heading).text().trim().replace(/\s*\[.*$/,"")===m);
    if(!month)continue;
    const monthIndex=MONTHS.indexOf(month);
    // Month headings inside the "Events" section are followed by bullet lists.
    // Stop at the next heading, rather than collecting unrelated births/deaths.
    const wrapper=$(heading).parent().hasClass("mw-heading")
      ?$(heading).parent():$(heading);
    const siblings=wrapper.nextUntil("h2,h3,h4,.mw-heading2,.mw-heading3,.mw-heading4");
    const lists=siblings.find("li").add(siblings.filter("li"));
    lists.each((_i,li)=>{
      const clone=$(li).clone();
      clone.find("li,ul,ol,sup,.reference,.mw-editsection").remove();
      const raw=clone.text().replace(/\[\d+\]/g,"").replace(/\s+/g," ").trim();
      const m=raw.match(new RegExp("^"+month+"\\s+(\\d{1,2})(?:\\s*[-–—]\\s*\\d{1,2})?\\s*[-–—:]\\s*(.+)$","i"));
      if(!m)return;
      const day=Number(m[1]);
      const eventTime=Date.UTC(year,monthIndex,day);
      if(!day||day>31||new Date(eventTime).getUTCMonth()!==monthIndex||
         eventTime<=now-365*24*3600000||eventTime>now+86400000)return;
      const title=m[2].trim().slice(0,480);
      if(title.length<30)return;
      const politics=/war|invasion|attack|earthquake|election|president|parliament|assassin|disaster|treaty|agreement|conflict|crisis|protest|death|killed|sanctions|military|government|peace|coup/i.test(title);
      const sourceUrl="https://en.wikipedia.org/wiki/"+year;
      items.push({
        url:sourceUrl,title,description:title,
        date:new Date(eventTime).toISOString(),
        source:"Wikipedia – "+year,region:"world",
        importance:politics?16:12,
        origin:"wikipedia_year"
      });
    });
  }
  return [...new Map(items.map(item=>[item.date+"|"+item.title.toLowerCase(),item])).values()];
}
async function loadWikipediaYearEvents(now=Date.now(),fetcher=globalThis.fetch){
  if(typeof fetcher!=="function")throw Error("Wikipedia-lähde ei ole käytettävissä");
  const years=[new Date(now-365*24*3600000).getUTCFullYear(),new Date(now).getUTCFullYear()];
  const items=[],urls=[],errors=[];
  for(const year of new Set(years)){
    const page="https://en.wikipedia.org/wiki/"+year;
    const url="https://en.wikipedia.org/w/api.php?action=parse&format=json&formatversion=2&prop=text&page="+year;
    try{
      const response=await fetcher(url,{
        headers:{"User-Agent":"Uutisvahti/1.0 (https://uutisvahti.onrender.com; annual news recap)",
          "Accept":"application/json"},
        signal:AbortSignal.timeout(10000)
      });
      if(!response.ok)throw Error("Wikipedia HTTP "+response.status);
      const length=Number(response.headers?.get?.("content-length")||0);
      if(length>MAX_HTML)throw Error("Wikipedia-vastaus liian suuri");
      const data=await response.json();
      const html=data?.parse?.text;
      if(typeof html!=="string"||html.length>MAX_HTML||!html.trim())
        throw Error("Wikipedia ei palauttanut tapahtumaluetteloa");
      const parsed=parseAnnualEvents(html,year,now);
      if(!parsed.length)throw Error("Wikipedia-sivun tapahtumia ei voitu jäsentää");
      items.push(...parsed);urls.push(page);
    }catch(error){errors.push(year+": "+String(error.message||error).slice(0,140));}
  }
  return {items,urls,errors};
}
module.exports={parseAnnualEvents,loadWikipediaYearEvents,SOURCE_TTL};
