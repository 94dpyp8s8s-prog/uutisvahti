"use strict";
/* Classify the subject of an RSS story, never the nationality of its publisher.
 * Conservative three-way decision: Finland, abroad, or insufficient evidence
 * (keep the feed's original assignment for the latter).
 * No external AI calls or API keys are needed. */
(function(root){
  const rules={
    fi:[
      [/\b(?:suom(?:i|en|essa|esta|een|elle|ella|elta)|suomala(?:inen|iset|iset|isia|isten|isille|isessa|isesta|iselle|iset|ista|isten|iseen|iseksi)|finland|finnish|finnland|finska|finländsk\w*)\b/iu,7],
      [/\b(?:helsin(?:ki|gin|gissä|gistä|kiin)|espoo(?:n|ssa|sta|seen)?|tampere(?:en|ella|elta|elle)?|tur(?:ku|un|ussa|usta)|oulu(?:n|ssa|sta)?|vantaa(?:n|lla|lta)?|jyväskylä\w*|rovaniemi\w*|vaasa(?:n|ssa)?|lahti|lahden|kuopio(?:n|ssa)?|turun|lapin|uusimaa\w*)\b/iu,6],
      [/\b(?:eduskun(?:ta|nan|nassa|nasta)|kela(?:n|ssa)?|verohallinto|valtioneuvosto|hyvinvointialue\w*|suojelupoliisi|supo|finnair|vr-yhtymä|yleisradio|kansaneläkelaitos)\b/iu,6],
      [/\b(?:finns?\b|finsk\w*|finländ\w*)/iu,4]
    ],
    world:[
      [/\b(?:yhdysval(?:lat|tain|tojen|loissa|loista|talais\w*|talaisen|talainen)|amerik(?:ka|an|assa|asta|kalais\w*|kalainen|kalaisen)|usa|u\.s\.a\.?|united states|american|amerikkalais\w*|amerikkalainen|amerikkalaisen)\b/iu,8],
      [/\b(?:britannia\w*|brittiläis\w*|brittiläinen|englanti\w*|englantilais\w*|uk\b|united kingdom|british|great britain)\b/iu,7],
      [/\b(?:ruots(?:i|in|issa|ista|iin)|ruotsalais\w*|svensk\w*|sweden|swedish|norja\w*|norjalais\w*|norway|saksa\w*|saksalais\w*|german\w*|germany|ranska\w*|ranskalais\w*|france|french)\b/iu,7],
      [/\b(?:venäjä\w*|venäjän|venäläis\w*|russia\w*|russian\w*|ukraina\w*|ukrainalais\w*|ukraine|kiina\w*|kiinan|kiinalais\w*|china|chinese|japani\w*|japanilais\w*|japan|intia\w*|intian|intialais\w*|india|israel\w*|palestiina\w*|gaza\w*|iran\w*)\b/iu,7],
      [/\b(?:new york\w*|washington\w*|los angeles|hollywood\w*|london|lontoo\w*|pariisi\w*|paris|berliini\w*|berlin|moskova\w*|moscow|kiova\w*|kyiv|tukholma\w*|stockholm|oslo|kööpenhamina\w*|copenhagen|tokio\w*|tokyo|peking|beijing|brussels|bryssel\w*)\b/iu,7],
      [/\b(?:euroopan unioni|european union|eu-komissio|euroopan komissio|nato)\b/iu,2]
    ]
  };
  function points(text,list){
    let total=0,matches=0;
    for(const [re,weight] of list)if(re.test(text)){total+=weight;matches++;}
    return {total,matches};
  }
  function classifyNewsRegion(item){
    const title=String(item?.title||"").slice(0,350);
    const description=String(item?.description||item?.summary||"").slice(0,1800);
    const fiTitle=points(title,rules.fi),worldTitle=points(title,rules.world);
    const fiDesc=points(description,rules.fi),worldDesc=points(description,rules.world);
    // Title describes the actual news event much more reliably than an RSS
    // description that may include navigation, unrelated locations or teasers.
    const fi=fiTitle.total*3+fiDesc.total;
    const world=worldTitle.total*3+worldDesc.total;
    // Keep an explicit Finnish impact/actor when foreign politics are involved
    // (e.g. "Suomen presidentti tapasi Yhdysvaltain presidentin").
    const finnishCore=/\b(?:suom(?:i|en|essa|esta|een)|suomala\w*|finland|finnish|eduskun\w*|valtioneuvosto|kela|hyvinvointialue\w*|helsin\w*|tampere\w*|turun|turku|oulu\w*|espoo\w*|vantaa\w*)\b/iu.test(title);
    let region=null;
    if(finnishCore&&fiTitle.total>=6&&fi>=world*.58)region="fi";
    else if(fi>=6&&fi>world+3)region="fi";
    else if(world>=6&&world>fi+2)region="world";
    else if(fi>=6&&world===0)region="fi";
    else if(world>=6&&fi===0)region="world";
    return {region:region||((item?.region==="fi"||item?.region==="world")?item.region:"world"),
      classified:Boolean(region),
      evidence:region==="fi"?"finland":region==="world"?"foreign":"feed_fallback"};
  }
  const api={classifyNewsRegion};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root&&root.document)root.UutisvahtiRegion=api;
})(typeof window!=="undefined"?window:globalThis);
