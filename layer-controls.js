/* Following the plan and preventing manual edits are independent layer settings. */
(()=>{
 'use strict';
 const selector='.vastu-grid,.purusha-grid,.axis-group,.overlay-wrap,.correction-object,.text-label,.footnote,.sticker';
 const master=document.getElementById('followPlanAll'),ignore=document.getElementById('ignorePlanRotation'),lock=document.getElementById('lockObjectOnPlan'),controls=document.getElementById('planAnchorControls');
 const editIds=['gridRot','gridSize','gridWidth','gridHeight','northCell','purushaRot','purushaSize','purushaWidth','purushaHeight','axisRot','axisLen','axisTargetGrid','overlaySize','overlayRot','labelText','fontSize','labelRot','footnoteTitle','footnoteText','footnoteFormat','footnoteFontSize','footnoteWidth','footnoteHeight','correctionRot','correctionCaptionRot','correctionWidth','correctionHeight','correctionSize','correctionKeepRatio','correctionWeight','correctionWeightUnit','correctionCaptionText','correctionMaterial','correctionShape','correctionQuantity','correctionArrangement','correctionStoneQuantity'];
 const editButtons='[onclick^="stepGrid("],[onclick^="stepPurushaRot("],[onclick^="stepAxisRot("],[onclick^="centerAxisOnBrahmasthan("],[onclick^="stepOverlayRot("],[onclick^="stepCorrectionRot("],[onclick^="stepCorrectionCaptionRot("],[onclick^="resizeSticker("],[onclick^="autoDirections("]';
 const oldLocks={grid:'lockGrid',purusha:'lockPurusha',axis:'lockAxes',overlay:'lockOverlay',correction:'lockCorrection'};
 const isLocked=el=>el?.dataset.locked==='true';
 const current=()=>sel?.isConnected&&sel.matches(selector)?sel:null;
 const ignored=el=>MeasurementState.get().followPlanAll===null?!followsPlan(el):el.dataset.ignorePlanRotation==='true';
 function updatePanel(){
  if(selType==='grid')updGridPanel();else if(selType==='purusha')updPurushaPanel();else if(selType==='axis')updAxisPanel();else if(selType==='overlay')updOverlayPanel();else if(selType==='correction')updCorrectionPanel();else if(selType==='label')updLabelPanel();else if(selType==='footnote')updFootnotePanel();
 }
 function finish(){refreshLayers();scheduleAutosave();notifyMeasurementSceneChanged()}
 function setLocked(el,enabled){
  if(!el?.matches(selector)||isLocked(el)===!!enabled)return;
  if(drag?.el===el)stop();
  pushHistory();el.dataset.locked=String(!!enabled);el.classList.toggle('locked',!!enabled);
  if(el===sel)updatePanel();finish();
 }
 function setIgnored(el,enabled){
  if(!el?.matches(selector))return;
  enabled=!!enabled;
  if(ignored(el)===enabled&&el.dataset.ignorePlanRotation===String(enabled))return;
  pushHistory();el.dataset.ignorePlanRotation=String(enabled);
  // Old files retain individual following until the user operates the master switch.
  if(MeasurementState.get().followPlanAll===null)el.dataset.followPlan=String(!enabled);
  finish();
 }
 function setFollowAll(enabled){
  enabled=!!enabled;if(MeasurementState.get().followPlanAll===enabled)return;
  pushHistory();MeasurementState.get().followPlanAll=enabled;finish();
 }
 function sceneChanged(){
  const el=current(),locked=isLocked(el),mode=MeasurementState.get().followPlanAll;
  if(master){
   const layers=[...canvas.querySelectorAll(selector)],count=layers.filter(followsPlan).length;
   master.indeterminate=mode===null&&count>0&&count<layers.length;
   master.checked=mode===null?layers.length>0&&count===layers.length:mode;
   master.setAttribute('aria-checked',master.indeterminate?'mixed':String(master.checked));
  }
  if(controls)controls.hidden=!el;
  if(ignore){ignore.checked=!!el&&ignored(el);ignore.disabled=!el}
  if(lock){lock.checked=locked;lock.disabled=!el}
  Object.entries(oldLocks).forEach(([type,id])=>{const input=document.getElementById(id);if(input)input.checked=!!el&&selType===type&&locked});
  editIds.forEach(id=>{const input=document.getElementById(id);if(input)input.disabled=locked});
  const quickSize=document.getElementById('correctionQuickSize20');if(quickSize)quickSize.disabled=locked||selType!=='correction';
  document.querySelectorAll(editButtons).forEach(button=>button.disabled=locked);
  document.querySelectorAll('#directionInputs input').forEach(input=>input.disabled=locked);
  canvas.querySelectorAll('.vastu-grid').forEach(grid=>grid.querySelectorAll('.cell input').forEach(input=>input.readOnly=isLocked(grid)));
 }
 function action(el,kind,svg){
  const node=document.createElement('span'),locked=kind==='lock',on=locked?isLocked(el):ignored(el);
  node.className='layer-action'+(on?' is-on':'');node.dataset[locked?'layerLock':'layerIgnore']=ensureMeasurementObjectId(el);
  node.setAttribute('role','button');node.tabIndex=0;node.setAttribute('aria-pressed',String(on));
  node.title=locked?(on?'Разблокировать перемещение и размер':'Зафиксировать от случайного перемещения'):(on?'Следовать за планом при повороте':'Отменить следование за планом');
  node.setAttribute('aria-label',node.title);node.innerHTML=svg;
  const activate=event=>{event.preventDefault();event.stopPropagation();locked?setLocked(el,!isLocked(el)):setIgnored(el,!ignored(el))};
  node.onclick=activate;node.onkeydown=event=>{if(event.key===' '||event.key==='Enter')activate(event)};
  return node;
 }
 function appendActions(parent,el){
  const shackle=isLocked(el)?'M8 10V7a4 4 0 0 1 8 0v3':'M8 10V7a4 4 0 0 1 7-2.6';
  parent.appendChild(action(el,'lock','<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="'+shackle+'"/><path d="M12 14v3"/></svg>'));
  parent.appendChild(action(el,'ignore','<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6"/>'+(ignored(el)?'<path d="m5 3 14 18"/>':'')+'</svg>'));
 }
 // Click runs before input/change and captures the native checkbox's new value.
 master?.addEventListener('click',()=>{const enabled=master.checked;setFollowAll(enabled)});
 ignore?.addEventListener('click',()=>{const el=current(),enabled=ignore.checked;setIgnored(el,enabled)});
 lock?.addEventListener('click',()=>{const el=current(),enabled=lock.checked;setLocked(el,enabled)});
 Object.entries(oldLocks).forEach(([type,id])=>{
  const input=document.getElementById(id);if(!input)return;input.onchange=null;
  input.addEventListener('click',()=>{const enabled=input.checked;if(selType===type)setLocked(current(),enabled)});
 });
 editIds.forEach(id=>{
  const input=document.getElementById(id);if(!input)return;
  ['oninput','onchange'].forEach(name=>{const handler=input[name];if(handler)input[name]=function(event){if(isLocked(current())){updatePanel();return}return handler.call(this,event)}});
 });
 window.VastuLayerControls={sceneChanged,effectiveFollows:followsPlan,isLocked,setLocked,setIgnored,setFollowAll,appendActions,toggleLock:el=>setLocked(el,!isLocked(el)),toggleIgnore:el=>setIgnored(el,!ignored(el))};
 refreshLayers();sceneChanged();
})();
