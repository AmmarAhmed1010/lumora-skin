let category='All',query='';
const productPreviews=[{name:'Sunscreen',photo:'assets/lumora-edit-sunscreen.jpg'},{name:'Glow Toner',photo:'assets/lumora-glow-toner-photo.jpg'}];
function previewCard(p){
  return `<article class="product-card preview-card"><div class="product-visual"><img class="product-photo" src="${p.photo}" alt="LUMORA ${p.name}" loading="lazy" decoding="async"><span class="product-badge">PRODUCT PREVIEW</span></div><div class="product-meta"><div class="product-name">${p.name}</div></div><a class="text-link preview-link" href="#contact">Ask about this product →</a></article>`;
}
function productCard(p,i){return window.LumoraFeatures.productCard(p,i)}
function renderProducts(){
  const items=products.filter(p=>(category==='All'||p.category===category)&&`${p.name} ${p.subtitle} ${p.category}`.toLowerCase().includes(query.toLowerCase()));
  $('#product-grid').innerHTML=items.length?items.map(productCard).join(''):'<p class="no-results">No products found. Try another search.</p>';
  $('#arrival-grid').innerHTML=products.slice().reverse().map(productCard).join('')+productPreviews.map(previewCard).join('');
}
function selectCategory(value){
  category=value;
  $$('.filter-chip').forEach(button=>button.classList.toggle('active',button.dataset.category===value));
  renderProducts();
}
document.addEventListener('click',event=>{
  const collection=event.target.closest('[data-collection]');
  const filter=event.target.closest('.filter-chip');
  if(collection)selectCategory(collection.dataset.collection);
  if(filter)selectCategory(filter.dataset.category);
});
const sectionNav=$('#main-nav');
const sectionLinks=$$('[data-nav-section]',sectionNav);
const navSections=sectionLinks.map(link=>({link,section:document.getElementById(link.dataset.navSection)})).filter(item=>item.section).sort((a,b)=>a.section.compareDocumentPosition(b.section)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
function setActiveSection(id){sectionLinks.forEach(link=>{if(link.dataset.navSection===id)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')})}
sectionNav.addEventListener('click',event=>{const link=event.target.closest('[data-nav-section]');if(link)setActiveSection(link.dataset.navSection)});
let scrollFrame=0;
function syncSectionFromScroll(){
  cancelAnimationFrame(scrollFrame);
  scrollFrame=requestAnimationFrame(()=>{
    const marker=$('.site-header').getBoundingClientRect().bottom+Math.min(150,innerHeight*.22);
    let current=null;
    for(const item of navSections){if(item.section.getBoundingClientRect().top<=marker)current=item;else break}
    setActiveSection(current?current.link.dataset.navSection:'shop');
  });
}
window.addEventListener('scroll',syncSectionFromScroll,{passive:true});
window.addEventListener('hashchange',syncSectionFromScroll);
$('.shop-search input').addEventListener('input',event=>{query=event.target.value;renderProducts()});
$('.contact-form').addEventListener('submit',event=>{
  event.preventDefault();if(!event.target.checkValidity())return;
  const form=new FormData(event.target),body=`From: ${form.get('name')} (${form.get('email')})\n\n${form.get('message')}`;
  location.href=`mailto:lumoraskincare@gmail.com?subject=${encodeURIComponent('Website enquiry')}&body=${encodeURIComponent(body)}`;
  $('.contact-message').textContent='Your email app will open with this message ready to send.';
});
document.addEventListener('lumora:currencychange',renderProducts);
renderProducts();syncSectionFromScroll();
if(new URLSearchParams(location.search).has('search'))$('.shop-search input').focus();
const photoDialog=$('.collection-photo-dialog');
if(photoDialog){
  $('.collection-photo-grid').addEventListener('click',event=>{
    const photo=event.target.closest('.collection-photo');if(!photo)return;
    const image=photoDialog.querySelector('img');image.src=photo.dataset.photoSrc;image.alt=photo.dataset.photoLabel;
    photoDialog.querySelector('p').textContent=photo.dataset.photoLabel;photoDialog.showModal();
  });
  $('.photo-dialog-close').addEventListener('click',()=>photoDialog.close());
  photoDialog.addEventListener('click',event=>{if(event.target===photoDialog)photoDialog.close()});
}
