'use strict'
// A preview is one garment. It has no price, SKUs or purchasable sizes yet.
const coat=byId('puffer')
const views=[
  ['front','Спереди'], ['low','Нижний ракурс'], ['detail','Застёжка крупным планом']
]
const coverFor=key=>'./puffer-'+key+'.webp?v=5'
let colorKey='black', shotIndex=0, spinning=false
function toneNow(){
  return coat.tones.find(t=>t.key===colorKey)
}
function swatches(p,selection,mini=false){
  return `<div class="tone-list" role="group" aria-label="Цвет пуховика">${p.tones.map(t=>
    `<button type="button" data-tone="${t.key}" aria-label="${t.name}" aria-pressed="${selection===t.key}" title="${t.name}"><i aria-hidden="true"></i>${mini?'':t.name}</button>`
  ).join('')}</div>`
}
function previewCard(p){
  const choices=toneChoices(p)
  if(!choices.some(t=>t.key===colorKey))colorKey=choices[0].key
  const tone=toneNow()
  return `<article class="card jacket" data-product="puffer">
    <button class="open-product" data-open="puffer" aria-label="Пуховик AIMA, ${tone.name}. Цена и размеры уточняются">
      <span class="photo"><img src="${coverFor(tone.key)}" alt="${tone.name} пуховик AIMA" fetchpriority="high" draggable="false"></span>
      <span class="meta"><span class="name">Пуховик AIMA</span><span class="pending">Цена уточняется</span></span>
    </button>
    ${fav(p)}
    <button class="try-model" data-spin aria-label="Пуховик AIMA в 3D">${icon('cube')}3D</button>
    ${swatches(p,tone.key,true)}
  </article>`
}
const urlFor=i=>'./puffer-'+colorKey+'-'+views[i][0]+'.webp'+(views[i][0]==='front'?'?v=5':'')
const field=s=>panel.querySelector(s)
function tagRoute(){
  history.replaceState(null,'','#puffer'+(colorKey==='ivory'?'-ivory':''))
}
function updateTone(){
  const tone=toneNow(), card=$('.jacket')
  document.querySelectorAll('[data-tone]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tone===colorKey))
  if(card){
    const image=card.querySelector('img')
    image.src=coverFor(colorKey)
    image.alt=tone.name+' пуховик AIMA'
    card.querySelector('[data-open]').setAttribute('aria-label','Пуховик AIMA, '+tone.name+'. Цена и размеры уточняются')
  }
  if(!panel.open||!field('.studio'))return
  tagRoute()
  field('.strip').innerHTML=views.map((v,i)=>`<button data-shot="${i}" data-view="${v[0]}" aria-label="${v[1]}"><img src="${urlFor(i)}" alt="" draggable="false"></button>`).join('')
  if(spinning)sendColor()
  else showPhoto(shotIndex)
}
function sendColor(){
  field('iframe')?.contentWindow?.postMessage({type:'aima-color',color:colorKey},'*')
}
function resetZoom(){
  const btn=field('.still')
  btn.setAttribute('aria-pressed','false')
  btn.setAttribute('aria-label','Увеличить фото')
  btn.style.removeProperty('--point')
}
function showPhoto(index){
  panel.scrollTop=0
  shotIndex=(index+views.length)%views.length
  spinning=false
  const label=toneNow().name+' пуховик AIMA. '+views[shotIndex][1]
  field('iframe')?.remove()
  field('.studio').classList.remove('orbit')
  field('.studio').classList.toggle('frontal',views[shotIndex][0]==='front')
  field('.still').hidden=false
  resetZoom()
  const image=field('.still img')
  image.src=urlFor(shotIndex);image.alt=label
  field('.fraction').textContent=twoDigits(shotIndex+1)+' / '+twoDigits(views.length)
  field('.gallery-status').textContent=label
  field('.spin-mode').innerHTML=icon('cube')+'Смотреть в 3D'
  panel.querySelectorAll('[data-shot]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.shot)===shotIndex))
}
function showSpin(){
  if(spinning)return
  panel.scrollTop=0
  spinning=true
  field('.studio').classList.add('orbit')
  field('.still').hidden=true
  field('.spin-mode').innerHTML=icon('photo-mode')+'Вернуться к фото'
  panel.querySelectorAll('[data-shot]').forEach(b=>b.setAttribute('aria-pressed','false'))
  const frame=document.createElement('iframe')
  frame.title='Пуховик AIMA в 3D'
  frame.src='./puffer-3d.html?v=3#'+colorKey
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
function showPuffer(model=false){
  currentId='puffer';selectedSize='';shotIndex=0;spinning=false
  show('look',`
    <div class="item-header">${fav(coat)}${closeBtn}</div>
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
      <h2 id="panel-name">${coat.name}</h2>
      <p class="waiting">Цена и размеры уточняются</p>
      ${swatches(coat,colorKey)}
      <div class="strip" role="group" aria-label="Ракурсы куртки"></div>
      <span class="sr-only gallery-status" role="status"></span>
      <button class="spin-mode"></button>
      <p class="description">${coat.desc}</p>
      <p class="method">Изображения сгенерированы по фото изделия</p>
    </div>`)
  updateTone()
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
  if(!field('.studio'))return
  field('iframe')?.remove()
  if(/^#puffer(-ivory)?$/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)
  if($('.jacket')&&!toneChoices(coat).some(t=>t.key===colorKey))render()
})
document.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  if(btn.hasAttribute('data-spin'))showPuffer(true)
  if(btn.dataset.tone){colorKey=btn.dataset.tone;updateTone()}
  if(btn.dataset.shot!==undefined)showPhoto(Number(btn.dataset.shot))
  if(btn.dataset.turn)showPhoto(shotIndex+Number(btn.dataset.turn))
  if(btn.classList.contains('spin-mode'))spinning?showPhoto(shotIndex):showSpin()
})
function openLinkedPuffer(){
  if(/^#puffer(-ivory)?$/.test(location.hash)){
    colorKey=location.hash.endsWith('-ivory')?'ivory':'black'
    showPuffer()
  }else if(panel.open&&field('.studio'))panel.close()
}
window.addEventListener('hashchange',openLinkedPuffer)
