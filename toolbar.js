/* Header menus are transient; project state stays in the existing actions. */
(()=>{
 'use strict';
 const header=document.querySelector('.app-header'),menus=[...header.querySelectorAll('.toolbar-menu')];
 function close(menu,restoreFocus=false){
  menu.open=false;
  if(restoreFocus)menu.querySelector('summary').focus({preventScroll:true});
 }
 function fitMenu(menu){
  const panel=menu.querySelector('.toolbar-menu-panel');panel.style.transform='';
  const box=panel.getBoundingClientRect(),shift=Math.max(8-box.left,0)-Math.max(box.right-innerWidth+8,0);
  if(shift)panel.style.transform='translateX('+shift+'px)';
 }
 menus.forEach(menu=>{
  const summary=menu.querySelector('summary');summary.setAttribute('aria-expanded',String(menu.open));
  menu.addEventListener('toggle',()=>{
   summary.setAttribute('aria-expanded',String(menu.open));
   if(menu.open){menus.forEach(other=>{if(other!==menu)close(other)});fitMenu(menu)}
  });
  menu.addEventListener('click',event=>{
   if(!event.target.closest('[data-toolbar-action]'))return;
   close(menu,event.detail===0&&document.getElementById('previewModal')?.hidden!==false);
  });
 });
 document.addEventListener('pointerdown',event=>menus.forEach(menu=>{if(menu.open&&!menu.contains(event.target))close(menu)}),true);
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const open=menus.find(menu=>menu.open);if(!open)return;
  event.preventDefault();event.stopImmediatePropagation();close(open,true);
 },true);
 header.querySelectorAll('.file-action').forEach(label=>label.addEventListener('keydown',event=>{
  if(event.target!==label||!['Enter',' '].includes(event.key))return;
  event.preventDefault();label.querySelector('input[type="file"]').click();
 }));
 let height=0;
 const updateHeight=()=>{const next=Math.ceil(header.getBoundingClientRect().height);if(next!==height){height=next;document.documentElement.style.setProperty('--app-header-height',next+'px')}};
 new ResizeObserver(updateHeight).observe(header);updateHeight();
 window.addEventListener('resize',()=>menus.filter(menu=>menu.open).forEach(fitMenu));
})();
