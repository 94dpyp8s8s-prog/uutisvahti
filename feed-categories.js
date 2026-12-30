"use strict";
const FEED_CATEGORIES=[
  ["auto","Automaattinen"],["politics","Politiikka"],["economy","Talous"],
  ["security","Turvallisuus"],["technology","Teknologia"],
  ["environment","Ympäristö"],["health","Terveys"],
  ["sports","Urheilu"],["culture","Kulttuuri"],["other","Muu"]
];
const VALID=new Set(FEED_CATEGORIES.map(x=>x[0]));
function categoryForFeed(value){return VALID.has(value)?value:"auto";}
function articleCategory(item,feed){
  const forced=categoryForFeed(feed?.category);
  return forced==="auto"?item:{...item,category:forced};
}
module.exports={FEED_CATEGORIES,categoryForFeed,articleCategory};
