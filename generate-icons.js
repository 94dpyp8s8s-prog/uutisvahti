"use strict";
// Produce correctly sized PNG home-screen icons from the approved original icon.
// Uses Node's built-in zlib rather than adding image-processing dependencies.
const fs=require("node:fs");
const path=require("node:path");
const zlib=require("node:zlib");
const root=path.join(__dirname,"public","icons");
const source=path.join(root,"uutisvahti-180-v2.png");
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
function decodeIndexedPNG(input){
  if(!input.subarray(0,8).equals(signature))throw Error("Invalid PNG signature");
  let offset=8,width=0,height=0,depth=0,color=0,palette=null,alpha=null;
  const compressed=[];
  while(offset+12<=input.length){
    const len=input.readUInt32BE(offset),type=input.toString("ascii",offset+4,offset+8);
    if(len>input.length-offset-12)throw Error("Invalid PNG chunk");
    const data=input.subarray(offset+8,offset+8+len);
    if(type==="IHDR"){width=data.readUInt32BE(0);height=data.readUInt32BE(4);depth=data[8];color=data[9];}
    if(type==="PLTE")palette=data;
    if(type==="tRNS")alpha=data;
    if(type==="IDAT")compressed.push(data);
    offset+=len+12;
    if(type==="IEND")break;
  }
  if(!width||!height||width>2048||height>2048||![1,2,4,8].includes(depth)||color!==3||!palette)throw Error("Expected indexed palette PNG");
  const raw=zlib.inflateSync(Buffer.concat(compressed));
  const rgba=Buffer.alloc(width*height*4);
  // Palette PNGs may pack 1/2/4/8-bit indices into bytes. PNG filters operate on packed scanlines.
  const rowBytes=Math.ceil(width*depth/8);
  const previous=Buffer.alloc(rowBytes),row=Buffer.alloc(rowBytes);
  let read=0;
  for(let y=0;y<height;y++){
    const filter=raw[read++];
    if(filter>4)throw Error("Invalid PNG filter");
    for(let byte=0;byte<rowBytes;byte++){
      const left=byte?row[byte-1]:0,up=previous[byte],upperLeft=byte?previous[byte-1]:0;
      let predictor=0;
      if(filter===1)predictor=left;
      if(filter===2)predictor=up;
      if(filter===3)predictor=Math.floor((left+up)/2);
      if(filter===4){
        const p=left+up-upperLeft,pa=Math.abs(p-left),pb=Math.abs(p-up),pc=Math.abs(p-upperLeft);
        predictor=pa<=pb&&pa<=pc?left:pb<=pc?up:upperLeft;
      }
      row[byte]=(raw[read++]+predictor)&255;
    }
    for(let x=0;x<width;x++){
      const offset=x*depth;
      const paletteIndex=(row[offset>>3]>>(8-depth-(offset&7)))&((1<<depth)-1);
      const base=paletteIndex*3,pos=(y*width+x)*4;
      if(base+2>=palette.length)throw Error("Invalid palette index");
      rgba[pos]=palette[base];rgba[pos+1]=palette[base+1];
      rgba[pos+2]=palette[base+2];rgba[pos+3]=alpha?.[paletteIndex]??255;
    }
    row.copy(previous);
  }
  return {width,height,rgba};
}
const crcTable=new Uint32Array(256);
for(let n=0;n<256;n++){let c=n;for(let i=0;i<8;i++)c=c&1?0xedb88320^(c>>>1):c>>>1;crcTable[n]=c>>>0;}
function chunk(type,data){
  const name=Buffer.from(type,"ascii"),out=Buffer.alloc(data.length+12);
  out.writeUInt32BE(data.length,0);name.copy(out,4);data.copy(out,8);
  let crc=0xffffffff;
  for(let i=4;i<out.length-4;i++)crc=crcTable[(crc^out[i])&255]^(crc>>>8);
  out.writeUInt32BE((crc^0xffffffff)>>>0,out.length-4);
  return out;
}
function encodeRGBA(width,height,rgba){
  const scan=Buffer.alloc((width*4+1)*height);
  for(let y=0;y<height;y++)rgba.copy(scan,y*(width*4+1)+1,y*width*4,(y+1)*width*4);
  const ihdr=Buffer.alloc(13);
  ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);
  ihdr[8]=8;ihdr[9]=6;
  return Buffer.concat([signature,chunk("IHDR",ihdr),chunk("IDAT",zlib.deflateSync(scan,{level:9})),chunk("IEND",Buffer.alloc(0))]);
}
function resize(img,size){
  const out=Buffer.alloc(size*size*4),w=img.width,h=img.height,src=img.rgba;
  for(let y=0;y<size;y++){
    const sy=Math.max(0,Math.min(h-1,(y+0.5)*h/size-0.5));
    const y0=Math.floor(sy),y1=Math.min(h-1,y0+1),fy=sy-y0;
    for(let x=0;x<size;x++){
      const sx=Math.max(0,Math.min(w-1,(x+0.5)*w/size-0.5));
      const x0=Math.floor(sx),x1=Math.min(w-1,x0+1),fx=sx-x0;
      const dest=(y*size+x)*4,a=(y0*w+x0)*4,b=(y0*w+x1)*4;
      const c=(y1*w+x0)*4,d=(y1*w+x1)*4;
      for(let channel=0;channel<4;channel++){
        out[dest+channel]=Math.round(
          src[a+channel]*(1-fx)*(1-fy)+src[b+channel]*fx*(1-fy)+
          src[c+channel]*(1-fx)*fy+src[d+channel]*fx*fy);
      }
    }
  }
  return encodeRGBA(size,size,out);
}
function ensureAppIcons(){
  const image=decodeIndexedPNG(fs.readFileSync(source));
  for(const size of [192,512]){
    const target=path.join(root,"uutisvahti-"+size+"-v2.png");
    fs.writeFileSync(target,resize(image,size));
  }
}
if(require.main===module)ensureAppIcons();
module.exports={ensureAppIcons};
