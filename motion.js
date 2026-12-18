// Reveal off-screen content once, keeping it visible when motion is disabled.
(() => {
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  if(preference.matches||!('IntersectionObserver' in window))return;
  const elements=[...document.querySelectorAll(
    'main > section:not(.hero), .product-information, .related-page'
  )].filter(element=>element.getBoundingClientRect().top>=innerHeight);
  if(!elements.length)return;
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  },{threshold:0,rootMargin:'0px 0px -24px 0px'});
  for(const element of elements){
    element.classList.add('motion-ready');
    observer.observe(element);
  }
  preference.addEventListener('change',event=>{
    if(!event.matches)return;
    observer.disconnect();
    elements.forEach(element=>element.classList.remove('motion-ready','is-visible'));
  });
  // In-page links should show their destination immediately.
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href^="#"]');
    if(!link)return;
    const target=document.getElementById(decodeURIComponent(link.hash.slice(1)));
    if(target?.classList.contains('motion-ready')){
      target.classList.add('is-visible');
      observer.unobserve(target);
    }
  });
})();
