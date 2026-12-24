// Product-specific editorial details and matching images.
const productDetails={
  'dew-cleanser':{
    photos:['assets/collection-photos/cleanser-stone.jpg'],
    benefits:['Gently removes daily buildup','Leaves skin feeling fresh and comfortable','Soft, low-foam texture'],
    skin:'Suggested for normal and combination skin.'
  },
  'cloud-cream':{
    photos:['assets/collection-photos/cream-stone.jpg'],
    benefits:['Comforts dry, thirsty skin','Helps skin feel soft and supple','Cushiony texture that melts into skin'],
    skin:'Suggested for dry and normal skin.'
  },
  'glow-serum':{
    photos:['assets/collection-photos/serum-stone.jpg'],
    benefits:['Adds a light layer of hydration','Leaves skin looking dewy','Weightless daily texture'],
    skin:'Suggested for normal, dry, and combination skin.'
  },
  'eye-cream':{
    photos:['assets/collection-photos/eye-cream-tube.jpg'],
    benefits:['Comforts the delicate eye area','Adds a light layer of moisture','Silky texture for daily use'],
    skin:'Suggested for normal and dry skin around the eyes.'
  }
};
const productId=new URLSearchParams(location.search).get('id');
const product=products.find(item=>item.id===productId);
if(!product){
  $('.product-not-found').hidden=false;
  document.title='Product not found | LUMORA SKIN CARE';
} else {
  try {
    const previous=JSON.parse(localStorage.getItem('lumora-recent')||'[]');
    const ids=Array.isArray(previous)?previous:[];
    localStorage.setItem('lumora-recent',JSON.stringify([product.id,...ids.filter(id=>id!==product.id)].slice(0,8)));
  } catch {}
  const details=productDetails[product.id];
  const photos=[{src:product.gallery},{src:details.photos[0]},{src:product.img,contain:true}];
  let currentPhoto=0;
  document.title=`${product.name} | LUMORA SKIN CARE`;
  $('.breadcrumb-name').textContent=product.name;
  $('.product-category').textContent=`${product.category.toUpperCase()} · LUMORA DAILY`;
  $('.detail-name').textContent=product.name;
  const reviewLink=document.createElement('a');
  reviewLink.href='index.html?reviewProduct='+encodeURIComponent(product.id)+'#reviews';
  reviewLink.textContent='Read customer reviews →';
  $('.detail-rating').replaceChildren(reviewLink);
  $('.detail-price').dataset.usdAmount=product.price;
  $('.detail-price').textContent=money(product.price);
  function updateVolumePricing(){
    $('.detail-unit-price').textContent=LumoraVolume.unitLabel(product, true);
    const amount=Number($('.volume-amount').value);
    const ml=amount*($('.volume-unit').value==='L'?1000:1);
    $('.volume-result').textContent=Number.isFinite(ml)&&ml>0&&ml<=100000
      ? 'Estimated price · '+money(LumoraVolume.priceFor(product,ml))
      : 'Enter a volume up to 100,000 ml.';
  }
  $('.volume-amount').addEventListener('input',updateVolumePricing);
  $('.volume-unit').addEventListener('change',updateVolumePricing);
  document.addEventListener('lumora:currencychange',updateVolumePricing);
  updateVolumePricing();
  $('.detail-description').textContent=product.description;
  $('.detail-use').textContent=product.use;
  $('.detail-skin').textContent=details.skin;
  details.benefits.forEach(benefit=>{const li=document.createElement('li');li.textContent=benefit;$('.benefit-list').append(li)});
  product.ingredients.split(' · ').forEach(ingredient=>{const li=document.createElement('li');li.textContent=ingredient;$('.ingredient-list').append(li)});
  const thumbs=$('.product-thumbnails');
  photos.forEach((photo,index)=>{
    const button=document.createElement('button');button.type='button';button.className='product-thumb';
    button.setAttribute('aria-label',`Show product image ${index+1}`);
    const image=document.createElement('img');image.src=photo.src;image.alt='';
    if(photo.contain)image.classList.add('contain');
    button.append(image);button.addEventListener('click',()=>showPhoto(index));thumbs.append(button);
  });
  function showPhoto(index){
    currentPhoto=(index+photos.length)%photos.length;
    const photo=photos[currentPhoto],image=$('.stage-image');
    image.src=photo.src;image.alt=`${product.name}, image ${currentPhoto+1} of ${photos.length}`;
    image.classList.toggle('contain',Boolean(photo.contain));
    [...thumbs.children].forEach((button,i)=>button.setAttribute('aria-pressed',String(i===currentPhoto)));
  }
  $('.stage-prev').addEventListener('click',()=>showPhoto(currentPhoto-1));
  $('.stage-next').addEventListener('click',()=>showPhoto(currentPhoto+1));
  $('.product-gallery').addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();showPhoto(currentPhoto+(event.key==='ArrowRight'?1:-1));
      if(event.target.classList.contains('product-thumb'))thumbs.children[currentPhoto].focus();
    }
  });
  const zoom=$('.zoom-dialog'),viewport=$('.zoom-viewport'),zoomImage=$('.zoom-image'),scale=$('.zoom-scale');
  function setZoom(enabled){
    viewport.classList.toggle('is-zoomed',enabled);scale.setAttribute('aria-pressed',String(enabled));
    scale.textContent=enabled?'Zoom out':'Zoom in';
    if(!enabled){viewport.scrollTop=0;viewport.scrollLeft=0}
  }
  $('.stage-zoom').addEventListener('click',()=>{
    const photo=photos[currentPhoto];zoomImage.src=photo.src;zoomImage.alt=`${product.name}, image ${currentPhoto+1}`;
    $('.zoom-caption').textContent=`Image ${currentPhoto+1} of ${photos.length}`;setZoom(false);zoom.showModal();
  });
  scale.addEventListener('click',()=>setZoom(!viewport.classList.contains('is-zoomed')));
  zoomImage.addEventListener('click',event=>{
    const rect=zoomImage.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width,y=(event.clientY-rect.top)/rect.height;
    const enable=!viewport.classList.contains('is-zoomed');setZoom(enable);
    if(enable){viewport.scrollLeft=x*zoomImage.clientWidth-viewport.clientWidth/2;viewport.scrollTop=y*zoomImage.clientHeight-viewport.clientHeight/2}
  });
  $('.zoom-close').addEventListener('click',()=>zoom.close());
  zoom.addEventListener('click',event=>{if(event.target===zoom)zoom.close()});
  const quantity=$('#product-quantity');
  const clamp=()=>{quantity.value=String(Math.max(1,Math.min(20,Math.floor(Number(quantity.value)||1))));return Number(quantity.value)};
  $('.quantity-minus').addEventListener('click',()=>{quantity.value=String(clamp()-1);clamp()});
  $('.quantity-plus').addEventListener('click',()=>{quantity.value=String(clamp()+1);clamp()});
  quantity.addEventListener('change',clamp);
  $('.purchase-form').addEventListener('submit',event=>{event.preventDefault();add(product.id,clamp());openCart()});
  showPhoto(0);$('.product-content').hidden=false;
}
