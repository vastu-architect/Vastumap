/* Independent references validate the primary scale without averaging away conflicts. */
(function(){
 'use strict';
 const S=window.MeasurementState,G=window.MeasurementGeometry;
 const ui=Object.fromEntries(['scaleCheckDrawBtn','scaleChecks','scaleCheckStatus','scaleCheckLengthRow','scaleCheckLengthCm','scaleCheckApplyBtn'].map(id=>[id,document.getElementById(id)]));
 const state=()=>S.get(),format=value=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(Math.abs(value)<.005?0:value);
 let bridge=null,pending=null,pendingState=null,frame=0,signature='',renderedState=null;
 function sceneChanged(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;syncControls()})}
 function cancelDraft(){pending=null;pendingState=null;sceneChanged()}
 function getDraft(){
  if(pending&&pendingState!==state())cancelDraft();
  return pending?{a:{...pending.a},b:{...pending.b}}:null;
 }
 function receiveDraft(a,b){
  try{S.normalize({...state(),calibration:{a,b,lengthCm:1}})}catch(error){bridge?.message('Отметьте два разных конца контрольного отрезка.');return}
  if(state().calibrationChecks.length>=50){bridge?.message('В проекте уже 50 контрольных отрезков.');return}
  pending={a:{...a},b:{...b}};pendingState=state();ui.scaleCheckLengthCm.value='';syncControls();ui.scaleCheckLengthCm.focus();bridge?.redraw();
 }
 function find(id){return state().calibrationChecks.find(check=>check.id===id)||null}
 function parseLength(raw){const value=Number(String(raw).trim().replace(',','.'));return String(raw).trim()&&Number.isFinite(value)&&value>0&&value<=1000000?value:null}
 function applyDraft(){
  const draft=getDraft(),lengthCm=parseLength(ui.scaleCheckLengthCm.value);
  if(!draft||lengthCm===null){bridge?.message('Введите положительную длину контрольного отрезка в сантиметрах.');return}
  if(state().calibrationChecks.length>=50){bridge.message('В проекте уже 50 контрольных отрезков.');return}
  let index=1;while(find('check-'+index))index++;
  const entry={id:'check-'+index,name:'Контрольный отрезок '+index,...draft,lengthCm};
  try{S.normalize({...state(),calibrationChecks:[...state().calibrationChecks,entry]})}catch(error){bridge.message('Не удалось добавить контрольный отрезок. Проверьте точки и длину.');return}
  bridge.changed(()=>state().calibrationChecks.push(entry));cancelDraft();bridge.cancelDrawing();bridge.message('Контрольный отрезок добавлен. Основной масштаб не изменён.');
 }
 function makePrimary(id){
  const check=find(id);if(!check)return;
  const next={a:{...check.a},b:{...check.b},lengthCm:check.lengthCm},old=state().calibration;
  const replacement=old?{id:check.id,name:'Прежний основной отрезок',a:{...old.a},b:{...old.b},lengthCm:old.lengthCm}:null;
  bridge.changed(()=>{
   state().calibration=next;
   state().calibrationChecks=state().calibrationChecks.flatMap(entry=>entry.id===id?(replacement?[replacement]:[]):[entry]);
  });
  bridge.message(old?'Основной масштаб изменён. Предыдущий основной отрезок сохранён для проверки.':'Основной масштаб задан по выбранному отрезку.');
 }
 function renderRows(report){
  const s=state(),key=JSON.stringify([s.calibration,s.calibrationChecks]);if(signature===key&&renderedState===s)return;
  signature=key;renderedState=s;ui.scaleChecks.replaceChildren();
  report.rows.forEach(result=>{
   const check=find(result.id);if(!check)return;
   const row=document.createElement('div');row.className='scale-check-row';row.dataset.scaleCheckId=check.id;
   if(result.predictedCm!==null){row.dataset.predictedCm=result.predictedCm;row.dataset.errorCm=result.errorCm;row.dataset.errorPercent=result.errorPercent}
   const name=document.createElement('input');name.value=check.name;name.maxLength=160;name.dataset.scaleCheckName=check.id;name.setAttribute('aria-label','Название контрольного отрезка');
   name.onchange=()=>{const current=find(check.id),value=name.value.trim();if(!current||!name.isConnected)return;if(!value||/[\u0000-\u001f]/.test(value)){name.value=current.name;bridge.message('Введите название контрольного отрезка.');return}if(value!==current.name)bridge.changed(()=>current.name=value)};
   row.appendChild(name);
   const label=document.createElement('label');label.textContent='Замер, см';const input=document.createElement('input');input.inputMode='decimal';input.value=check.lengthCm;input.dataset.scaleCheckLength=check.id;input.setAttribute('aria-label','Длина '+check.name);
   input.onchange=()=>{const current=find(check.id),value=parseLength(input.value);if(!current||!input.isConnected)return;if(value===null){input.value=current.lengthCm;bridge.message('Введите положительную длину в сантиметрах.');return}if(value!==current.lengthCm)bridge.changed(()=>current.lengthCm=value)};
   label.appendChild(input);row.appendChild(label);
   const detail=document.createElement('p');detail.className='hint';
   if(result.predictedCm===null)detail.textContent='Выберите основной отрезок, чтобы проверить этот замер.';
   else{
    const sign=result.errorCm>0?'+':'';
    detail.textContent='По плану '+format(result.predictedCm)+' см; разница '+sign+format(result.errorCm)+' см ('+(result.errorPercent>0?'+':'')+format(result.errorPercent)+'%).';
    if(!result.withinTolerance){detail.classList.add('measurement-warning');detail.textContent+=' Расхождение больше 2%.'}
   }
   row.appendChild(detail);
   const actions=document.createElement('div');actions.className='scale-check-actions';
   const primary=document.createElement('button');primary.type='button';primary.textContent='Сделать основным';primary.dataset.scaleCheckPrimary=check.id;primary.onclick=()=>makePrimary(check.id);
   const remove=document.createElement('button');remove.type='button';remove.textContent='Удалить';remove.dataset.scaleCheckDelete=check.id;remove.onclick=()=>{if(find(check.id))bridge.changed(()=>state().calibrationChecks=state().calibrationChecks.filter(entry=>entry.id!==check.id))};
   actions.append(primary,remove);row.appendChild(actions);ui.scaleChecks.appendChild(row);
  });
 }
 function syncControls(){
  if(!bridge||isRestoring)return;
  const draft=getDraft(),s=state(),report=G.scaleResidual(s.calibration,s.calibrationChecks,2);
  ui.scaleCheckLengthRow.hidden=!draft;ui.scaleCheckApplyBtn.disabled=!draft;ui.scaleCheckDrawBtn.disabled=s.calibrationChecks.length>=50;
  ui.scaleCheckStatus.classList.toggle('measurement-warning',report.verified&&!report.consistent);
  if(!s.calibration)ui.scaleCheckStatus.textContent=s.calibrationChecks.length?'Основной масштаб не задан. Выберите основной отрезок или задайте масштаб.':'После основного масштаба добавьте контрольные отрезки на разных стенах, желательно в двух направлениях.';
  else if(!report.verified)ui.scaleCheckStatus.textContent='Масштаб задан по одному отрезку. Для проверки добавьте другой горизонтальный и вертикальный замер.';
  else if(report.consistent)ui.scaleCheckStatus.textContent='Контрольные замеры согласуются с основным масштабом: максимальное расхождение '+format(report.maxPercent)+'% (порог 2%). Это проверка согласованности, а не гарантия точности исходного плана.';
  else ui.scaleCheckStatus.textContent='Есть расхождение больше 2%: максимум '+format(report.maxPercent)+'%. Проверьте точки, замеры и искажение изображения. Основной масштаб автоматически не меняется.';
  renderRows(report);
 }
 function attach(context){
  bridge=context;
  ui.scaleCheckDrawBtn.addEventListener('click',()=>{if(state().calibrationChecks.length<50)bridge.startDrawing('check')});
  ui.scaleCheckApplyBtn.addEventListener('click',applyDraft);
  ui.scaleCheckLengthCm.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();applyDraft()}});
  syncControls();
 }
 window.VastuScaleChecks={attach,receiveDraft,cancelDraft,getDraft,hasDraft:()=>!!getDraft(),syncControls,sceneChanged};
})();
