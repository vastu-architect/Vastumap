/* Decode export assets before drawing the outer SVG. Nested SVG images are rasterized
 * separately so a first PNG/PDF export does not depend on the preview's image cache. */
(function(){
 'use strict';
 const XLINK_NS='http://www.w3.org/1999/xlink';
 function dataURL(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Не удалось прочитать изображение для экспорта.'));reader.readAsDataURL(blob)})}
 async function decodeImage(image,source){
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Не удалось загрузить изображение для экспорта.'));image.src=source});
  if(typeof image.decode==='function'){
   try{await image.decode()}catch(error){if(!image.complete||!image.naturalWidth||!image.naturalHeight)throw error}
  }
  if(!image.complete||!image.naturalWidth||!image.naturalHeight)throw new Error('Изображение для экспорта не готово.');
  return image;
 }
 function svgText(source){
  const comma=source.indexOf(',');if(comma<0)throw new Error('Повреждено изображение SVG.');
  if(/;base64(?:;|$)/i.test(source.slice(0,comma))){const binary=atob(source.slice(comma+1)),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));return new TextDecoder().decode(bytes)}
  return decodeURIComponent(source.slice(comma+1));
 }
 function parseSVG(source){
  const document=new DOMParser().parseFromString(source,'image/svg+xml');
  if(document.querySelector('parsererror')||document.documentElement.localName!=='svg')throw new Error('Повреждено изображение SVG.');
  return document;
 }
 async function prepare(source,scale=1){
  const retained=[],resolved=new Map(),maximumPixels=16777216;
  scale=Math.max(1,Math.min(3,Number(scale)||1));
  async function sourceData(source){
   if(source.startsWith('data:'))return source;
   const response=await fetch(source);if(!response.ok)throw new Error('Не найдено изображение для экспорта.');
   return dataURL(await response.blob());
  }
  async function loaded(source){const image=await decodeImage(new Image(),source);retained.push(image);return image}
  async function resource(source,width,height,depth,ancestors){
   if(depth>8||ancestors.has(source))throw new Error('Слишком много вложенных изображений SVG.');
   const key=source+'\n'+width+'x'+height;
   if(resolved.has(key))return resolved.get(key);
   const pending=(async()=>{
    let prepared=await sourceData(source);
    if(/^data:image\/svg\+xml(?:;|,)/i.test(prepared)){
     const inner=await prepareDocument(svgText(prepared),depth+1,new Set([...ancestors,source]));
     const image=await loaded('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(inner));
     const ratio=image.naturalWidth/image.naturalHeight;
     const requested=Math.max(width*scale/image.naturalWidth,height*scale/image.naturalHeight);
     const factor=Math.min(requested,8192/image.naturalWidth,8192/image.naturalHeight,Math.sqrt(maximumPixels/(image.naturalWidth*image.naturalHeight)));
     const raster=document.createElement('canvas');
     raster.width=Math.max(1,Math.round(image.naturalWidth*factor));raster.height=Math.max(1,Math.round(raster.width/ratio));
     const context=raster.getContext('2d');if(!context)throw new Error('Не удалось подготовить изображение для экспорта.');
     context.drawImage(image,0,0,raster.width,raster.height);prepared=raster.toDataURL('image/png');
     raster.width=1;raster.height=1;
    }
    // Keep decoded images alive through the outer SVG draw, including newly made PNGs.
    await loaded(prepared);return prepared;
   })();
   resolved.set(key,pending);return pending;
  }
  async function prepareDocument(source,depth,ancestors=new Set()){
   const parsed=parseSVG(source),root=parsed.documentElement,nodes=[...root.querySelectorAll('image')];let next=0;
   await Promise.all(Array.from({length:Math.min(4,nodes.length)},async()=>{
    while(next<nodes.length){
     const node=nodes[next++],href=node.getAttribute('href')||node.getAttributeNS(XLINK_NS,'href');if(!href)continue;
     const width=Math.max(1,parseFloat(node.getAttribute('width'))||300),height=Math.max(1,parseFloat(node.getAttribute('height'))||150);
     const prepared=await resource(href,width,height,depth,ancestors);
     node.setAttribute('href',prepared);node.setAttributeNS(XLINK_NS,'xlink:href',prepared);
    }
   }));
   return new XMLSerializer().serializeToString(root);
  }
  try{
   if(document.fonts?.ready)await document.fonts.ready;
   const svg=await prepareDocument(source,0);
   return{svg,release(){retained.length=0;resolved.clear()}};
  }catch(error){retained.length=0;resolved.clear();throw error}
 }
 window.VastuExportAssets=Object.freeze({prepare,decodeImage});
})();
