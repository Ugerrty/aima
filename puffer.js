'use strict'
// Each preview remembers its colour independently. Filters affect the catalogue,
// while the open gallery always offers all colours of the current product.
const previewColors=new Map()
const viewLabels={front:'Спереди', angle:'В три четверти', low:'Нижний ракурс', detail:'Крупный план'}
const previewHash=(p,t)=>'#'+p.id+(t===p.tones[0]?'':'-'+t.key)
const previewRoutes=new Map()
for(const p of products.filter(p=>p.preview)){
  for(const t of p.tones)previewRoutes.set(previewHash(p,t),{product:p,tone:t})
}
const imageFor=(p,t,view='')=>'./'+p.id+'-'+t.key+(view?'-'+view:'')+'.webp'+(!view||view==='front'?'?v=5':'')
const cardTone=(p,choices=toneChoices(p))=>choices.find(t=>t===previewColors.get(p.id))||choices[0]||p.tones[0]
const toneLabel=(p,t)=>p.name+', '+(t.adjective||t.name.toLowerCase())+' цвет'
const field=s=>panel.querySelector(s)
let shotIndex=0, spinning=false
function swatches(p,selection,choices){
  return `<div class="tone-list" role="group" aria-label="Цвет — ${safe(p.name)}">${(choices||p.tones).map(t=>
    `<button type="button" data-tone="${t.key}" aria-label="${safe(t.name)}" aria-pressed="${selection===t}" title="${safe(t.name)}"><i aria-hidden="true"></i>${choices?'':safe(t.name)}</button>`
  ).join('')}</div>`
}
function previewCard(p){
  const choices=toneChoices(p), tone=cardTone(p,choices), label=safe(toneLabel(p,tone))
  return `<article class="card jacket" data-product="${p.id}">
    <button class="open-product" data-open="${p.id}" aria-label="${label}. Цена и размеры уточняются">
      <span class="photo"><img src="${imageFor(p,tone)}" alt="${label}" fetchpriority="high" draggable="false"></span>
      <span class="meta"><span class="name">${safe(p.name)}</span><span class="pending">Цена уточняется</span></span>
    </button>
    ${fav(p)}
    <button class="try-model" data-spin="${p.id}" aria-label="${safe(p.name)} в 3D">${icon('cube')}3D</button>
    ${swatches(p,tone,choices)}
  </article>`
}
function markTone(container,tone){
  container.querySelectorAll('[data-tone]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tone===tone.key))
}
function updateTone(p,tone){
  previewColors.set(p.id,tone)
  const card=$(`[data-product="${p.id}"]`)
  if(card){
    const selected=cardTone(p), image=card.querySelector('img')
    markTone(card,selected)
    image.src=imageFor(p,selected)
    image.alt=toneLabel(p,selected)
    card.querySelector('[data-open]').setAttribute('aria-label',image.alt+'. Цена и размеры уточняются')
  }
  if(!panel.open||currentId!==p.id||!field('.studio'))return
  markTone(panel,tone)
  history.replaceState(null,'',previewHash(p,tone))
  field('.strip').innerHTML=p.views.map((v,i)=>`<button data-shot="${i}" data-view="${v}" aria-label="${viewLabels[v]}" aria-pressed="false"><img src="${imageFor(p,tone,v)}" alt="" draggable="false"></button>`).join('')
  if(spinning)sendColor()
  else showPhoto(shotIndex)
}
function sendColor(){
  field('iframe')?.contentWindow?.postMessage({type:'aima-color',color:previewColors.get(currentId).key},'*')
}
function resetZoom(){
  const btn=field('.still')
  btn.setAttribute('aria-pressed','false')
  btn.setAttribute('aria-label','Увеличить фото')
  btn.style.removeProperty('--point')
}
function showPhoto(index){
  const p=byId(currentId), tone=previewColors.get(p.id)
  panel.scrollTop=0
  shotIndex=(index+p.views.length)%p.views.length
  spinning=false
  const view=p.views[shotIndex], label=toneLabel(p,tone)+'. '+viewLabels[view]
  field('iframe')?.remove()
  field('.studio').classList.remove('orbit')
  field('.studio').classList.toggle('frontal',view==='front')
  field('.still').hidden=false
  resetZoom()
  const image=field('.still img')
  image.src=imageFor(p,tone,view);image.alt=label
  field('.fraction').textContent=twoDigits(shotIndex+1)+' / '+twoDigits(p.views.length)
  field('.gallery-status').textContent=label
  field('.spin-mode').innerHTML=icon('cube')+'Смотреть в 3D'
  panel.querySelectorAll('[data-shot]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.shot)===shotIndex))
}
function showSpin(){
  if(spinning)return
  const p=byId(currentId)
  panel.scrollTop=0
  spinning=true
  field('.studio').classList.add('orbit')
  field('.still').hidden=true
  field('.spin-mode').innerHTML=icon('photo-mode')+'Вернуться к фото'
  panel.querySelectorAll('[data-shot]').forEach(b=>b.setAttribute('aria-pressed','false'))
  const frame=document.createElement('iframe')
  frame.title=p.name+' в 3D'
  frame.src='./'+p.id+'-3d.html?v=3#'+previewColors.get(p.id).key
  frame.addEventListener('load',sendColor)
  field('.studio').append(frame)
  field('.gallery-status').textContent=frame.title
}
window.addEventListener('message',event=>{
  const frame=field('iframe')
  if(!frame||event.source!==frame.contentWindow)return
  if(event.data?.type==='aima-3d-escape')panel.close()
  if(event.data?.type==='aima-3d-ready')sendColor()
})
function showPreview(p,model=false,tone=cardTone(p)){
  currentId=p.id;selectedSize='';shotIndex=0;spinning=false
  show('look',`
    <div class="item-header">${fav(p)}${closeBtn}</div>
    <div class="studio">
      <button class="still" aria-pressed="false" aria-label="Увеличить фото">
        <img alt="" draggable="false">${icon('zoom')}
      </button>
      <div class="flip">
        <button data-turn="-1" aria-label="Предыдущее фото">${icon('down')}</button>
        <span class="fraction" aria-hidden="true"></span>
        <button data-turn="1" aria-label="Следующее фото">${icon('down')}</button>
      </div>
    </div>
    <div class="look-info">
      <h2 id="panel-name">${safe(p.name)}</h2>
      <p class="waiting">Цена и размеры уточняются</p>
      ${swatches(p,tone)}
      <div class="strip" role="group" aria-label="Ракурсы"></div>
      <span class="sr-only gallery-status" role="status"></span>
      <button class="spin-mode"></button>
      <p class="description">${safe(p.desc)}</p>
      <p class="method">Изображения сгенерированы по фото изделия</p>
    </div>`)
  updateTone(p,tone)
  if(model)showSpin()
  attachGestures(field('.still'))
}
function attachGestures(btn){
  let start=null,swiped=false
  const point=e=>{
    const r=btn.getBoundingClientRect()
    const ratio=v=>Math.min(100,Math.max(0,100*v))
    btn.style.setProperty('--point',ratio((e.clientX-r.left)/r.width)+'% '+ratio((e.clientY-r.top)/r.height)+'%')
  }
  const magnified=()=>btn.getAttribute('aria-pressed')==='true'
  btn.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    start={x:e.clientX,y:e.clientY}
    swiped=false
    btn.setPointerCapture(e.pointerId)
  }
  btn.onpointermove=e=>{
    if(magnified()&&(start||e.pointerType==='mouse')){
      if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>7)swiped=true
      point(e)
    }
  }
  btn.onpointercancel=()=>{start=null}
  btn.onpointerup=e=>{
    if(!start)return
    const dx=e.clientX-start.x, dy=e.clientY-start.y
    start=null
    if(!magnified()&&Math.abs(dx)>Math.max(36,1.4*Math.abs(dy))){
      swiped=true
      showPhoto(shotIndex-Math.sign(dx))
    }
  }
  btn.onclick=e=>{
    if(swiped&&e.detail){swiped=false;return}
    if(magnified()){resetZoom();return}
    if(e.detail)point(e)
    btn.setAttribute('aria-pressed','true')
    btn.setAttribute('aria-label','Уменьшить фото')
  }
}
panel.addEventListener('keydown',event=>{
  if(!field('.studio')||spinning)return
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
    event.preventDefault()
    showPhoto(shotIndex+(event.key==='ArrowRight'?1:-1))
  }
})
panel.addEventListener('cancel',e=>{
  if(field('.still[aria-pressed=true]')&&!spinning){e.preventDefault();resetZoom()}
})
panel.addEventListener('close',()=>{
  if(panel.open||!field('.studio'))return
  field('iframe')?.remove()
  if(previewRoutes.has(location.hash))history.replaceState(null,'',location.pathname+location.search)
})
document.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  if(btn.dataset.spin)showPreview(byId(btn.dataset.spin),true)
  if(btn.dataset.tone){
    const p=byId(btn.closest('[data-product]')?.dataset.product||currentId)
    updateTone(p,p.tones.find(t=>t.key===btn.dataset.tone))
  }
  if(btn.dataset.shot!==undefined)showPhoto(Number(btn.dataset.shot))
  if(btn.dataset.turn)showPhoto(shotIndex+Number(btn.dataset.turn))
  if(btn.classList.contains('spin-mode'))spinning?showPhoto(shotIndex):showSpin()
})
function openLinkedPreview(){
  const route=previewRoutes.get(location.hash)
  if(route)showPreview(route.product,false,route.tone)
  else if(panel.open&&field('.studio'))panel.close()
}
window.addEventListener('hashchange',openLinkedPreview)
