"use strict";
// Use only artwork explicitly supplied by the article's RSS feed.
// No scraping of publisher pages, synthetic stock images, or image downloading.
const IMAGE_FIELDS={
  item:[
    ["media:thumbnail","mediaThumbnail",{keepArray:true}],
    ["media:content","mediaContent",{keepArray:true}],
    ["content:encoded","contentEncoded"],
    ["image","imageField"]
  ]
};
function safeImageUrl(value){
  if(typeof value!=="string"||value.length>2048)return null;
  try{
    const url=new URL(value.trim());
    if(url.protocol!=="https:"||url.username||url.password||url.port&&url.port!=="443")return null;
    if(!url.hostname.includes(".")||url.hostname==="localhost"||
      /^(?:127|10|192\.168|169\.254)\./.test(url.hostname)||
      /\.(?:svg|pdf|gif)(?:$|\?)/i.test(url.pathname))return null;
    return url.href;
  }catch{return null;}
}
function imageCandidate(field){
  if(Array.isArray(field)){
    for(const entry of field){const result=imageCandidate(entry);if(result)return result;}
    return null;
  }
  if(typeof field==="string")return safeImageUrl(field);
  if(!field||typeof field!=="object")return null;
  if(field.$ && (field.$.medium==="video"||field.$.type?.startsWith("video/")))return null;
  const attrs=field.$||field;
  return safeImageUrl(attrs.url||attrs.href||field.url||field.href||field._);
}
function htmlImage(html){
  if(typeof html!=="string")return null;
  const match=html.match(/<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
  return match?safeImageUrl(match[1]||match[2]||match[3]):null;
}
function rssImage(item){
  if(!item||typeof item!=="object")return null;
  return imageCandidate(item.mediaThumbnail)||
    imageCandidate(item.mediaContent)||
    imageCandidate(item.enclosure?.type?.startsWith("image/")?item.enclosure:null)||
    imageCandidate(item.imageField)||
    htmlImage(item.contentEncoded)||
    htmlImage(item.content)||
    htmlImage(item.description);
}
module.exports={rssImage,safeImageUrl,IMAGE_FIELDS};
