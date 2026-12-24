const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const smooth=x=>x*x*(3-2*x);

// Cards keep their layered layout; one progress value drives lift, brightness,
// labels and the far-card fade. No active-index crossing changes their appearance.
export function modeCardPose(progress){
 const p=clamp(progress,-4,4),d=Math.abs(p),side=-Math.sign(p);
 const lift=d<1?Math.sin(Math.PI*d):0;
 return {
  x:side*(13*d+18*lift),
  y:-5*lift,
  z:-100*d,
  rotate:side*(5*d+3*lift),
  scale:1-.035*Math.min(d,2)-.025*lift,
  opacity:1-smooth(clamp((d-1)/.65,0,1)),
  light:.71+.29*(1-smooth(clamp(d,0,1))),
  label:1-smooth(clamp((d-.13)/.8,0,1)),
 };
}

export function modeCardMotion(rail){
 const tracker=document.createElement('i');
 tracker.className='mode-motion-tracker';tracker.setAttribute('aria-hidden','true');
 rail.append(tracker);
 return {
  translate(slider){
   tracker.style.transform='translate3d('+slider.translate+'px,0,0)';
   for(const slide of slider.slides){
    const p=modeCardPose(slide.progress||0);
    slide.style.transform=`translate3d(calc(${-(slide.swiperSlideOffset||0)}px + ${p.x}%),${p.y}% ,${p.z}px) rotateZ(${p.rotate}deg) scale(${p.scale})`;
    slide.style.opacity=String(p.opacity);
    slide.style.setProperty('--mode-card-light',p.light);
    slide.style.setProperty('--mode-card-label',p.label);
   }
  },
  transition(duration){rail.style.setProperty('--mode-motion-duration',duration+'ms');},
  // Swiper Cards virtualTranslate normally returns the *destination*, not the
  // frame the player grabbed. The invisible compositor tracker returns that frame.
  inFlight(slider){
   const t=getComputedStyle(tracker).transform;
   const x=t==='none'?0:new DOMMatrixReadOnly(t).m41;
   return slider.rtlTranslate?-x:x;
  },
 };
}
