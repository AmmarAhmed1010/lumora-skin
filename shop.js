const products=[
 {id:'dew-cleanser',name:'Dew Day Cleanser',category:'Cleanse',subtitle:'Gentle facial cleanser · 400 ml',price:28,volumeMl:400,badge:'BEST SELLER',rating:'4.9',reviews:128,img:'assets/lumora-cleanser-cutout.png',gallery:'assets/lumora-edit-cleanser.jpg',description:'A soft, low-foam daily cleanser that lifts away the day while leaving your skin feeling fresh, happy, and never tight.',ingredients:'Aloe vera · Oat extract · Glycerin',use:'Massage onto damp skin morning and evening. Rinse with warm water.'},
 {id:'cloud-cream',name:'Cloud Soft Cream',category:'Moisturize',subtitle:'Comforting face cream · 50 ml',price:36,volumeMl:50,badge:'SKIN FAVORITE',rating:'5.0',reviews:94,img:'assets/lumora-black-gold-cream-cutout.png',gallery:'assets/lumora-edit-black-cream.jpg',description:'A cushiony, cloud-light moisturizer that melts in beautifully and makes dry, thirsty skin feel right at home.',ingredients:'Squalane · Shea butter · Ceramides',use:'Smooth a small amount over face and neck after your serum.'},
 {id:'glow-serum',name:'Morning Dew Serum',category:'Treat',subtitle:'Golden serum · 30 ml',price:42,volumeMl:30,badge:'THE GLOW GETTER',rating:'4.8',reviews:76,img:'assets/lumora-golden-serum-clean.png',gallery:'assets/lumora-edit-serum.jpg',description:'A fresh, weightless daily serum that gives thirsty skin a sip of hydration and leaves it looking rested and dewy.',ingredients:'Hyaluronic acid · Niacinamide · Green tea',use:'Press 2–3 drops onto clean skin. Follow with your favorite moisturizer.'},
 {id:'eye-cream',name:'Soft Focus Eye Cream',category:'Treat',subtitle:'Daily eye cream · 30 ml',price:38,volumeMl:30,badge:'A LITTLE LUXURY',rating:'4.9',reviews:62,img:'assets/lumora-eye-cream-cutout.png',gallery:'assets/lumora-edit-eye-cream.jpg',description:'A gentle, silky eye cream that adds a soft layer of comfort to your morning and evening routine.',ingredients:'Aloe vera · Squalane · Vitamin E',use:'Tap a rice-sized amount around the orbital bone with your ring finger.'}
];
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
let cart=JSON.parse(localStorage.getItem('lumora-cart')||'{}');
const money=n=>window.LumoraCurrency.format(n);
let checkerCleanUrl=null,checkerCleaning=false;
function hydrateCheckerCutouts(){const targets=$$('[data-cutout="checker"]');if(checkerCleanUrl){targets.forEach(img=>img.src=checkerCleanUrl);return}const target=targets.find(img=>img.complete&&img.naturalWidth);if(!target||checkerCleaning)return;checkerCleaning=true;const canvas=document.createElement('canvas');canvas.width=target.naturalWidth;canvas.height=target.naturalHeight;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(target,0,0);const frame=ctx.getImageData(0,0,canvas.width,canvas.height),px=frame.data,w=canvas.width,h=canvas.height,queue=new Int32Array(w*h);let head=0,tail=0;const background=i=>{const r=px[i],g=px[i+1],b=px[i+2];return px[i+3]&&Math.max(r,g,b)-Math.min(r,g,b)<18&&(r+g+b)/3>218};const seed=i=>{if(background(i)){px[i+3]=0;queue[tail++]=i/4}};for(let x=0;x<w;x++){seed(x*4);seed(((h-1)*w+x)*4)}for(let y=1;y<h-1;y++){seed(y*w*4);seed((y*w+w-1)*4)}const visit=n=>{const i=n*4;if(background(i)){px[i+3]=0;queue[tail++]=n}};while(head<tail){const n=queue[head++],x=n%w,y=(n/w)|0;if(x>0)visit(n-1);if(x<w-1)visit(n+1);if(y>0)visit(n-w);if(y<h-1)visit(n+w)}ctx.putImageData(frame,0,0);checkerCleanUrl=canvas.toDataURL('image/png');$$('[data-cutout="checker"]').forEach(img=>img.src=checkerCleanUrl);checkerCleaning=false;}
function saveCart(){localStorage.setItem('lumora-cart',JSON.stringify(cart));renderCart();}
function add(id,quantity=1){const product=products.find(p=>p.id===id);if(!product)return;const count=Math.max(1,Math.min(20,Math.floor(Number(quantity)||1)));const previous=cart[id]||0;cart[id]=Math.min(20,previous+count);saveCart();toast(cart[id]===previous?`Maximum quantity is 20`:`${product.name} added to your bag`);}
function renderCart(){if(window.LumoraFeatures){window.LumoraFeatures.renderCart();return}if(window.LumoraFeatures&&$('.coupon-form')){window.LumoraFeatures.renderCart();return}let count=0,total=0,lines=[];for(const [id,qty] of Object.entries(cart)){const p=products.find(x=>x.id===id);if(!p||qty<1)continue;count+=qty;total+=p.price*qty;lines.push(`<article class="cart-line"><img src="${p.img}" alt="" ${p.cutout?'data-cutout="checker"':''}><div><h3>${p.name}</h3><p>${p.subtitle}</p><div class="quantity-control"><button data-qty="${id}" data-delta="-1" aria-label="Decrease quantity">−</button><span>${qty}</span><button data-qty="${id}" data-delta="1" aria-label="Increase quantity">+</button></div><button class="remove-line" data-remove="${id}">Remove</button></div><span class="line-price">${money(p.price*qty)}</span></article>`)}$('.cart-count').textContent=count;$('.drawer-count').textContent=`(${count})`;$('.cart-items').innerHTML=lines.join('');$('.subtotal strong').textContent=money(total);$('.shipping-remaining').textContent=money(Math.max(0,65-total));const empty=count===0;$('.cart-empty').style.display=empty?'block':'none';$('.cart-summary').style.display=empty?'none':'block';hydrateCheckerCutouts();}
function openCart(){$('.overlay').hidden=false;$('.cart-drawer').hidden=false;document.body.style.overflow='hidden';$('.drawer-close').focus()}
function closeCart(){$('.overlay').hidden=true;$('.cart-drawer').hidden=true;document.body.style.overflow=''}
function toast(msg){const t=$('.toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),2200)}

function closeMenu(){
  const nav=$('.main-nav'), button=$('.menu-toggle');
  if(!nav||!button)return;
  nav.classList.remove('open');button.setAttribute('aria-expanded','false');button.setAttribute('aria-label','Open menu');
}
document.addEventListener('click',event=>{
  const target=event.target;
  const addButton=target.closest('[data-add]');
  if(addButton){event.preventDefault();add(addButton.dataset.add);return}
  const qty=target.closest('[data-qty]');
  if(qty){const id=qty.dataset.qty;cart[id]=Math.min(20,(cart[id]||0)+Number(qty.dataset.delta));if(cart[id]<1)delete cart[id];saveCart();return}
  const remove=target.closest('[data-remove]');
  if(remove){delete cart[remove.dataset.remove];saveCart();return}
  if(target.closest('.cart-trigger')){event.preventDefault();closeMenu();openCart();return}
  if(target.closest('.drawer-close')||target.classList.contains('overlay')||target.closest('.close-and-shop'))closeCart();
  if(target.closest('.menu-toggle')){
    const nav=$('.main-nav'),button=$('.menu-toggle'),open=nav.classList.toggle('open');
    button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Close menu':'Open menu');
  } else if(target.closest('.main-nav a')||!target.closest('.site-header'))closeMenu();
  if(target.closest('.search-open')){
    const input=$('.shop-search input');
    if(input){input.focus();$('#shop').scrollIntoView({behavior:'smooth'})}
    else location.href='index.html?search=1#shop';
  }
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  if($('.main-nav')?.classList.contains('open')){closeMenu();$('.menu-toggle').focus()}
  if(!$('.cart-drawer').hidden)closeCart();
});
$('.checkout-button').addEventListener('click',()=>{
  if(Object.values(cart).some(qty=>Number.isSafeInteger(qty)&&qty>0))location.href='checkout.html';
});
document.addEventListener('load',event=>{if(event.target.matches?.('[data-cutout="checker"]'))hydrateCheckerCutouts()},true);
document.addEventListener('lumora:currencychange',renderCart);
renderCart();
if(new URLSearchParams(location.search).get('bag')==='1'){
  openCart();
  const url=new URL(location.href);url.searchParams.delete('bag');history.replaceState(null,'',url);
}
