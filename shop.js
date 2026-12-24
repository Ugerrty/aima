'use strict'
const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const icon = n => `<svg aria-hidden="true"><use href="#${n}"/></svg>`
const safe = s => String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const price = v => new Intl.NumberFormat('ru-RU').format(v)+' ₽'
const photo = p => `<img draggable="false" src="./${p.id}.webp" alt="${safe(p.alt)}">`
const available = p => Object.keys(p.stock).filter(s => p.stock[s] > 0)
const products = inventory.filter(p=>p.preview||available(p).length)
const byId = id => products.find(p => p.id===id)
const read = (key,fallback) => { try{return JSON.parse(localStorage.getItem('aima-'+key))??fallback}catch{return fallback} }
function save(key,value){ try{ localStorage.setItem('aima-'+key,JSON.stringify(value)) }catch{} }
const liked = new Set(read('liked',[]).filter(byId))
let cart = read('cart',[]).filter(x=>!byId(x.id)?.preview && byId(x.id)?.stock[x.size]>0 && x.qty>0)
cart.forEach(row=>row.qty=Math.min(row.qty,byId(row.id).stock[row.size]))
const state={category:'all',saved:false,query:'',sizes:[],colors:[],sort:'default'}
const ordering={default:'По умолчанию',low:'Сначала дешевле',high:'Сначала дороже'}
const colours=[...new Set(products.flatMap(p=>p.tones?.map(t=>t.name)??[p.color]))]
const sizes=[...new Set(products.flatMap(available))]
const panel=$('#panel')
const closeBtn=`<button class="icon-btn" data-action="close" aria-label="Закрыть">${icon('close')}</button>`
const titleBar=title=>`<header class="panel-head"><h2 id="panel-name">${title}</h2>${closeBtn}</header>`
let selectedSize='',currentId='',returnFocus,noticeTimer
function say(text){
  const toast=$('#toast')
  toast.hidden=false; toast.textContent=text
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>toast.hidden=true,1800)
}
function counts(){
  $('#quantity').textContent=cart.reduce((n,x)=>x.qty+n,0)
  $('#liked').textContent=liked.size
  $('#inventory').textContent=products.length
  $('#favourites').setAttribute('aria-pressed',state.saved)
  $('#favourites').setAttribute('aria-label',state.saved?'Вернуться из избранного':'Избранное')
  for(const el of $$('[data-like]')){
    const id=el.dataset.like, active=liked.has(id)
    el.setAttribute('aria-pressed',active)
    el.setAttribute('aria-label',(active?'Убрать из избранного — ':'В избранное — ')+byId(id).name)
  }
}
const normalize = s => s.trim().toLocaleLowerCase('ru').replaceAll('ё','е').replace(/[-–—]+/g,' ')
const toneChoices=(p,filters=state,query=state.query)=>{
  const words=normalize(query).split(/\s+/)
  return (p.tones||[{name:p.color}]).filter(t=>
    (!filters.colors.length||filters.colors.includes(t.name)) &&
    words.every(word=>normalize([p.name,p.alt,p.keywords,t.name,t.alias].join(' ')).includes(word)))
}
function matches(filters=state,query=state.query){
  const list=products.filter(p=>
    (state.category==='all'||state.category===p.group) &&
    (!state.saved||liked.has(p.id)) &&
    (!filters.sizes.length||available(p).some(s=>filters.sizes.includes(s))) &&
    toneChoices(p,filters,query).length)
  if(filters.sort!=='default') list.sort((a,b)=>Number(!!a.preview)-Number(!!b.preview) || (a.price-b.price)*(filters.sort==='low'?1:-1))
  return list
}
function fav(p){
  return `<button class="heart icon-btn" data-like="${p.id}">${icon('heart')}</button>`
}
function render(){
  const visible=matches()
  for(const btn of $$('[data-category]'))btn.setAttribute('aria-pressed',btn.dataset.category===state.category)
  const tags=[...state.sizes.map(s=>['sizes',s,s]),...state.colors.map(c=>['colors',c,c])]
  if(state.sort!=='default')tags.push(['sort',state.sort,ordering[state.sort]])
  const tally=$('#open-filters sup')
  tally.hidden=!tags.length;tally.textContent=tags.length
  if(state.saved)tags.unshift(['saved','','Избранное'])
  const active=$('#active-filters')
  active.hidden=!tags.length
  active.innerHTML=tags.map(([kind,value,label])=>`<button aria-label="Снять фильтр ${safe(label)}" data-remove="${kind}" data-value="${safe(value)}">${safe(label)} ${icon('close')}</button>`).join('')
  $('#products').innerHTML=visible.map(p=>p.preview?previewCard(p):`<article class="card" data-product="${p.id}">
    <button class="open-product" aria-label="${safe(p.name)}, ${price(p.price)}" data-open="${p.id}">
      <span class="photo">${photo(p)}</span>
      <span class="meta"><span class="name">${safe(p.name)}</span><span class="price">${price(p.price)}</span></span>
    </button>
    ${fav(p)}
    <button class="quick icon-btn" data-add="${p.id}" aria-label="Выбрать размер — ${safe(p.name)}">${icon('plus')}</button>
  </article>`).join('')
  $('#empty').hidden=visible.length>0
  $('#empty p').textContent=state.saved&&!liked.size?'В избранном пока пусто':'Ничего не нашлось'
  $('#result').textContent='Найдено вещей — '+visible.length
  if(!$('#find').hidden)updateSearch(visible.length)
  counts()
}
function show(kind,html){
  if(!panel.open)returnFocus=document.activeElement
  panel.className=kind;panel.innerHTML=html
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
  panel.querySelector('[data-action=close]').focus({preventScroll:true})
  counts()
}
function showItem(id,quick=false){
  const p=byId(id)
  if(p.preview){showPreview(p);return}
  currentId=id
  const opts=available(p)
  selectedSize=opts.length===1?opts[0]:(opts.find(s=>state.sizes.includes(s))||'')
  show(quick?'quickview':'detail',`
    <div class="item-header">${fav(p)}${closeBtn}</div>
    <button class="item-image" data-action="zoom" aria-pressed="false" aria-label="Увеличить фото">${photo(p)}${icon('zoom')}</button>
    <div class="item-info">
      <div class="stock">${icon('drop')} В наличии</div>
      <h2 id="panel-name">${safe(p.name)}</h2>
      <span class="item-price">${price(p.price)}</span>
      <p class="colour">${safe(p.color)}</p>
      <div class="size-heading">Размер</div>
      <div class="options">${opts.map(s=>`<button data-size="${s}" aria-pressed="${s===selectedSize}">${s}</button>`).join('')}</div>
      <button class="cta" data-action="cart-add"></button>
      ${quick?'':`<p class="description">${safe(p.desc)}</p>`}
      <p class="note">Демо-каталог · Заказы пока закрыты</p>
    </div>`)
  updateAdd()
}
function updateAdd(){
  const add=panel.querySelector('[data-action="cart-add"]')
  const n=cart.find(x=>x.id===currentId&&x.size===selectedSize)?.qty||0
  const max=selectedSize&&n>=byId(currentId).stock[selectedSize]
  add.textContent=!selectedSize?'Выберите размер':max?'Весь остаток в корзине':'В корзину'
  add.disabled=!selectedSize||Boolean(max)
}
function showBag(){
  const total=cart.reduce((sum,x)=>sum+byId(x.id).price*x.qty,0)
  const content=cart.map((x,index)=>{
    const p=byId(x.id)
    return `<li class="row">
      <button class="thumb" data-open="${p.id}" aria-label="Открыть ${safe(p.name)}">${photo(p)}</button>
      <div><h3>${safe(p.name)}</h3><p>${safe(p.color)} / ${x.size}</p>
        <div class="stepper">
          <button data-line="${index}" data-step="-1" aria-label="Уменьшить количество" ${x.qty<=1?'disabled':''}>${icon('minus')}</button>
          <span>${x.qty}</span>
          <button data-line="${index}" data-step="1" aria-label="Увеличить количество" ${x.qty>=p.stock[x.size]?'disabled':''}>${icon('plus')}</button>
        </div>
      </div>
      <div class="row-end"><button aria-label="Удалить ${safe(p.name)}" data-line="${index}" data-step="0">${icon('close')}</button><span>${price(x.qty*p.price)}</span></div>
    </li>`
  }).join('')
  show('drawer bag',titleBar('Корзина')+(cart.length?`<ul>${content}</ul>
    <div class="drawer-footer"><div class="sum">Итого <span>${price(total)}</span></div>
      <button class="cta" data-action="copy">Скопировать список</button>
      <p class="note">Демо-каталог. Заказ и оплата недоступны.</p></div>`:
    `<div class="empty"><p>Корзина пока пуста</p><button class="text-link" data-action="close">К вещам</button></div>`))
}
let draft
function filters(){
  draft={sizes:[...state.sizes],colors:[...state.colors],sort:state.sort}
  const group=(list,k)=>list.map(value=>`<button data-option="${k}" data-value="${safe(value)}" aria-pressed="${draft[k].includes(value)}">${safe(value)}</button>`).join('')
  show('drawer filters',titleBar('Фильтры')+`<div class="filter-body">
    <h3>Сортировка</h3>
    <div class="sorts">${Object.entries(ordering).map(([k,label])=>`<button aria-pressed="${draft.sort===k}" data-sort="${k}">${label}${icon('check')}</button>`).join('')}</div>
    <h3>Размер</h3><div class="options">${group(sizes,'sizes')}</div>
    <h3>Цвет</h3><div class="options">${group(colours,'colors')}</div></div>
    <div class="drawer-footer"><button class="cta" data-action="apply"></button><button class="reset" data-action="reset">Сбросить фильтры</button></div>`)
  updateFilters()
}
function updateFilters(){
  for(const el of $$('[data-option]'))el.setAttribute('aria-pressed',draft[el.dataset.option].includes(el.dataset.value))
  for(const el of $$('[data-sort]'))el.setAttribute('aria-pressed',draft.sort===el.dataset.sort)
  const n=matches(draft).length, apply=panel.querySelector('[data-action=apply]')
  apply.textContent=n?'Показать ('+n+')':'Нет совпадений';apply.disabled=!n
}
function setLayout(value){
  document.documentElement.dataset.layout=value
  $$('[data-layout]').forEach(b=>b.setAttribute('aria-pressed',value===b.dataset.layout))
  save('layout',value)
}
function setGrain(value){
  document.documentElement.classList.toggle('plain',!value)
  $('#texture').setAttribute('aria-pressed',value)
  save('texture',value)
}
const find=$('#find'), query=$('#query'), trigger=$('#search-toggle')
const hints=$('#suggestions'), mast=$('.mast')
const twoDigits=n=>String(n).padStart(2,'0')
let hintsKey='', folding
function updateSearch(n){
  const pool=matches(state,'')
  const size=pool.length
  $('#hits').textContent=twoDigits(n)+' / '+twoDigits(size)
  $('.barcode').style.setProperty('--scan',size&&n?n/size*100+'%':'3px')
  $('#clear-query').hidden=!query.value
  trigger.classList.toggle('has-query',!!state.query.trim())
  const words=[...new Set(pool.map(p=>p.hint||p.name.split(' ')[0].replace(/^зип-худи$/i,'Худи')))].slice(0,4)
  const key=words.join('|')
  if(key!==hintsKey){
    hintsKey=key
    hints.innerHTML=words.map(word=>`<button data-hint="${safe(word)}">${safe(word)} ${icon('arrow')}</button>`).join('')
    hints.scrollLeft=0
  }
  hints.hidden=!words.length
  for(const b of hints.children)b.setAttribute('aria-pressed',normalize(b.dataset.hint)===normalize(state.query))
}
function setSearchAction(close){
  if(trigger.classList.contains('closing')===close)return
  trigger.classList.toggle('closing',close)
  trigger.setAttribute('aria-label',close?'Закрыть поиск':'Поиск')
  trigger.setAttribute('aria-keyshortcuts',close?'Escape':'/')
  trigger.querySelector('span').textContent=close?'Закрыть':'Поиск'
  trigger.querySelector('kbd').textContent=close?'Esc':'/'
  trigger.querySelector('use').setAttribute('href',close?'#close':'#search')
}
function revealSearch(){
  folding?.cancel()
  const opening=find.hidden
  find.hidden=false
  find.inert=false
  trigger.setAttribute('aria-expanded','true')
  updateSearch(matches().length)
  window.scrollTo(0,0)
  setSearchAction(true)
  query.focus({preventScroll:true})
  if(opening&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    folding=find.animate([{height:0,paddingBlock:0},{height:find.offsetHeight+'px'}],{duration:320,easing:'cubic-bezier(.2,.8,.3,1)'})
  }
}
function closeSearch(){
  trigger.setAttribute('aria-expanded','false')
  setSearchAction(false)
  state.query=query.value=''
  find.inert=true
  render()
  trigger.focus({preventScroll:true})
  folding?.cancel()
  if(find.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches){find.hidden=true;return}
  folding=find.animate([{height:find.offsetHeight+'px'},{height:0,paddingBlock:0,opacity:0}],{duration:200,easing:'ease-out'})
  folding.onfinish=()=>{find.hidden=true}
}
function searchFor(value){
  state.query=value
  if(query.value!==value)query.value=value
  render()
  if(window.scrollY>0)window.scrollTo(0,0)
}
query.oninput=()=>searchFor(query.value)
query.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();query.blur()}
}
trigger.onclick=()=>trigger.classList.contains('closing')?closeSearch():revealSearch()
$('#clear-query').onclick=()=>{searchFor('');query.focus({preventScroll:true})}
hints.onclick=e=>{
  const b=e.target.closest('[data-hint]')
  if(b)searchFor(b.getAttribute('aria-pressed')==='true'?'':b.dataset.hint)
}
// A scrolled-away search remains editable from the pinned magnifier.
window.addEventListener('scroll',()=>{
  if(!find.hidden&&!find.inert)setSearchAction(query.getBoundingClientRect().bottom>mast.offsetHeight+12)
},{passive:true})
$('#texture').onclick=()=>setGrain(document.documentElement.classList.contains('plain'))
$('#favourites').onclick=()=>{state.saved=!state.saved;state.category='all';render();window.scrollTo(0,0)}
$('#open-filters').onclick=filters
$('#open-bag').onclick=showBag
$('#empty button').onclick=()=>{
  Object.assign(state,{saved:false,category:'all',sizes:[],colors:[],sort:'default'})
  closeSearch()
  window.scrollTo(0,0)
}
document.addEventListener('keydown',e=>{
  if(panel.open||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='Escape'&&!find.hidden&&!find.inert){e.preventDefault();closeSearch()}
  if(e.key==='/'&&!e.target.closest('input,textarea,[contenteditable]')){
    e.preventDefault();revealSearch();query.select()
  }
})
panel.addEventListener('click',e=>{
  if(e.target!==panel)return
  const b=panel.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()
})
panel.onclose=()=>{if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true})}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  const {category,layout,open,add,like,remove,value,action,size,sort,option,line,step}=b.dataset
  if(category){state.category=category;if(category==='all')state.saved=false;render()}
  if(layout)setLayout(layout)
  if(open||add)showItem(open||add,Boolean(add))
  if(like){
    if(liked.has(like))liked.delete(like);else liked.add(like)
    save('liked',[...liked])
    if(state.saved)render();else counts()
  }
  if(remove){
    if(remove==='saved')state.saved=false
    else if(remove==='sort')state.sort='default'
    else state[remove]=state[remove].filter(x=>x!==value)
    render()
  }
  if(size){
    selectedSize=size
    $$('[data-size]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.size===size))
    updateAdd()
  }
  if(sort){draft.sort=sort;updateFilters()}
  if(option){
    draft[option]=draft[option].includes(value)?draft[option].filter(v=>v!==value):[...draft[option],value]
    updateFilters()
  }
  if(line!==undefined){
    const row=cart[Number(line)]
    if(step==='0')cart.splice(Number(line),1)
    else row.qty=Math.min(byId(row.id).stock[row.size],Math.max(1,row.qty+Number(step)))
    save('cart',cart)
    const scroll=panel.scrollTop;showBag();panel.scrollTop=scroll
    panel.querySelector(`[data-line="${line}"][data-step="${step}"]`)?.focus({preventScroll:true})
  }
  if(action==='close')panel.close()
  if(action==='reset'){draft={sizes:[],colors:[],sort:'default'};updateFilters()}
  if(action==='apply'){Object.assign(state,draft);render();panel.close()}
  if(action==='zoom'){
    const on=b.getAttribute('aria-pressed')==='true'
    b.setAttribute('aria-pressed',!on);b.setAttribute('aria-label',on?'Увеличить фото':'Уменьшить фото')
  }
  if(action==='cart-add'&&selectedSize){
    const row=cart.find(x=>x.id===currentId&&x.size===selectedSize)
    if(row){if(row.qty>=byId(currentId).stock[selectedSize])return;row.qty++}
    else cart.push({id:currentId,size:selectedSize,qty:1})
    save('cart',cart);counts();panel.close();say('Добавлено в корзину')
  }
  if(action==='copy'){
    const list=cart.map(x=>byId(x.id).name+' / '+x.size+' × '+x.qty+' — '+price(byId(x.id).price*x.qty)).join('\n')
    try{await navigator.clipboard.writeText(list);b.textContent='Скопировано';setTimeout(()=>b.textContent='Скопировать список',1800)}
    catch{const t=document.createElement('textarea');t.readOnly=true;t.value=list;b.replaceWith(t);t.focus();t.select()}
  }
})
function noise(){
  const c=document.createElement('canvas')
  c.width=c.height=192
  const g=c.getContext('2d'),data=g.createImageData(192,192)
  let seed=81
  for(let i=0;i<data.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    data.data[i]=data.data[i+1]=data.data[i+2]=seed>>>24
    data.data[i+3]=255
  }
  g.putImageData(data,0,0)
  document.documentElement.style.setProperty('--grain','url('+c.toDataURL()+')')
}
document.addEventListener('DOMContentLoaded',()=>{
  noise();setGrain(read('texture',true));setLayout(read('layout','compact'));render()
  openLinkedPreview()
})
