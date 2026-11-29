/* Plan attachment and centered resizing share the same object-box geometry. */
(function(){
 'use strict';
 const selector='.vastu-grid,.purusha-grid,.axis-group,.overlay-wrap,.correction-object,.text-label,.footnote,.sticker';
 const controls=document.getElementById('planAnchorControls'),checkbox=document.getElementById('anchorToPlan');
 function selected(){return sel?.isConnected&&sel.matches(selector)?sel:null}
 function sceneChanged(){const el=selected();if(controls)controls.hidden=!el;if(checkbox)checkbox.checked=!!el&&el.dataset.followPlan==='true'}
 checkbox?.addEventListener('click',()=>{const el=selected();if(!el)return;pushHistory();el.dataset.followPlan=String(checkbox.checked);scheduleAutosave();notifyMeasurementSceneChanged()});
 function updatePanel(el){
  if(el!==sel)return;
  if(selType==='grid')updGridPanel();else if(selType==='purusha')updPurushaPanel();else if(selType==='overlay')updOverlayPanel();else if(selType==='correction')updCorrectionPanel();else if(selType==='footnote')updFootnotePanel();
 }
 function resize(d,p){
  if(!['resize','overlay-resize','purusha-resize','correction-resize','footnote-resize'].includes(d.type))return false;
  if(!d.centeredResize){const size=sceneObjectSize(d.el);d.centeredResize={center:sceneObjectCenter(d.el),width:size.width,height:size.height,startX:d.x,startY:d.y,rotation:num(d.el.dataset.rot??d.el.dataset.rotation,0)*Math.PI/180}}
  const initial=d.centeredResize,dx=p.x-initial.startX,dy=p.y-initial.startY,cos=Math.cos(initial.rotation),sin=Math.sin(initial.rotation),x=dx*cos+dy*sin,y=-dx*sin+dy*cos;
  const sx=d.handle.includes('e')?1:d.handle.includes('w')?-1:0,sy=d.handle.includes('s')?1:d.handle.includes('n')?-1:0;
  const affectsX=/[ew]/.test(d.handle),affectsY=/[ns]/.test(d.handle),isCorrection=d.type==='correction-resize',isOverlay=d.type==='overlay-resize',isFootnote=d.type==='footnote-resize';
  const minimum=isFootnote?{w:120,h:80}:isCorrection?{w:8,h:8}:isOverlay?{w:50,h:1}:d.type==='resize'?{w:120,h:120}:{w:80,h:80};
  let width=affectsX?Math.max(minimum.w,initial.width+2*sx*x):initial.width,height=affectsY?Math.max(minimum.h,initial.height+2*sy*y):initial.height;
  if(isOverlay||(isCorrection&&d.el.dataset.keepRatio!=='false')){
   let factor=affectsX&&affectsY?Math.max((initial.width+2*sx*x)/initial.width,(initial.height+2*sy*y)/initial.height):affectsX?(initial.width+2*sx*x)/initial.width:(initial.height+2*sy*y)/initial.height;
   factor=Math.max(factor,minimum.w/initial.width,minimum.h/initial.height);width=initial.width*factor;height=initial.height*factor;
  }
  if(isFootnote){width=Math.min(900,width);height=Math.min(700,height)}
  if(!Number.isFinite(width)||!Number.isFinite(height))return true;
  const el=d.el;el.style.width=width+'px';el.style.height=height+'px';el.dataset.width=width;el.dataset.height=height;
  if(isOverlay){const img=el.querySelector('img');if(img){img.style.height='100%';img.style.objectFit='fill'}}
  if(isCorrection)updateCorrectionArt(el);else if(isFootnote)updateFootnote(el);else if(d.type==='resize')updateGridTypography(el);
  placeObjectCenter(el,initial.center);
  if(isCorrection)updateCorrectionCaptionPosition(el);
  updatePanel(el);return true;
 }
 function wrapInput(id){
  const input=document.getElementById(id),handler=input?.oninput;if(!handler)return;
  input.oninput=function(event){
   const el=selected();if(!el)return handler.call(this,event);
   const before=id==='overlaySize'&&el.matches('.overlay-wrap')?sceneObjectSize(el):null;
   return preserveObjectCenter(el,()=>{handler.call(this,event);if(before){const width=parseFloat(el.style.width)||before.width,height=before.height*width/before.width;el.style.height=height+'px';el.dataset.height=height;const img=el.querySelector('img');if(img)img.style.height='100%'}});
  };
 }
 // Sliders and font controls use the same fixed center as resize handles.
 ['gridSize','gridWidth','gridHeight','purushaSize','purushaWidth','purushaHeight','overlaySize','correctionWidth','correctionHeight','correctionSize','fontSize','footnoteWidth','footnoteHeight','axisLen'].forEach(wrapInput);
 const originalCorrectionDimensions=updateCorrectionDimensions;
 updateCorrectionDimensions=function(width,height){const el=selected();if(!el)return originalCorrectionDimensions(width,height);return preserveObjectCenter(el,()=>originalCorrectionDimensions(width,height))};
 const originalFootnoteDimensions=updateFootnoteDimensions;
 updateFootnoteDimensions=function(width,height){const el=selected();if(!el)return originalFootnoteDimensions(width,height);return preserveObjectCenter(el,()=>originalFootnoteDimensions(width,height))};
 const originalResizeSticker=resizeSticker;
 resizeSticker=function(direction){const el=selected();if(!el)return originalResizeSticker(direction);return preserveObjectCenter(el,()=>originalResizeSticker(direction))};
 window.VastuPlanAnchor={sceneChanged,resize,objectCenter:sceneObjectCenter,objectSize:sceneObjectSize,preserveCenter:preserveObjectCenter,follows:el=>el?.dataset.followPlan==='true',rotateWithPlan:rotatePlanObjects};
 sceneChanged();
})();
