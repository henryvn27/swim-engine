import Swiper from 'swiper';
import {EffectCards, EffectCoverflow, Mousewheel} from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/effect-cards';
import 'swiper/css/effect-coverflow';
import {modeCardMotion} from './mode-card-motion.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Swiper owns translation and gesture state. Buttons remain the source of existing
// app selection events. Only an explicit activation of the current card can launch it.
export function cardSelector(rail, {effect, getKey, onSelect, onActivate}) {
  const cards = [...rail.querySelectorAll('button')];
  const wrapper = document.createElement('div');
  wrapper.className = 'swiper-wrapper';
  rail.classList.add('swiper');
  rail.append(wrapper);
  for (const button of cards) {
    button.classList.add('swiper-slide');
    button.tabIndex = -1;
    wrapper.append(button);
  }

  const modeMotion=effect==='cards'?modeCardMotion(rail):null;
  let slider,syncing=false,gestureIndex=null,selectedIndex=null,ignorePointerClickUntil=0;
  const selectIndex=index=>{
    if((modeMotion&&index===selectedIndex)||!cards[index])return;
    selectedIndex=index;onSelect(getKey(cards[index]));
  };
  const duration = () => reducedMotion.matches ? 0 : 310;

  function paint(instance, preserveFocus = false) {
    const active = cards[instance.activeIndex];
    const focused = rail.contains(document.activeElement);
    cards.forEach((card, index) => {
      const inStack = Math.abs(index - instance.activeIndex) <= 1;
      card.toggleAttribute('data-card-outside', !inStack);
      card.toggleAttribute('data-card-center', card === active);
      card.tabIndex = card === active ? 0 : -1;
      if(onActivate)card.setAttribute('aria-description',card===active?'Start this mode':'Select this mode');
      if (inStack) card.removeAttribute('aria-hidden');
      else card.setAttribute('aria-hidden', 'true');
    });
    if (preserveFocus && focused) active?.focus({preventScroll:true});
  }

  function ensure(initialSlide) {
    if (slider) return;
    slider = new Swiper(rail, {
      init:false, modules:[EffectCards, EffectCoverflow, Mousewheel],
      effect, initialSlide, speed:duration(), centeredSlides:true,
      slidesPerView:effect === 'cards' ? 1 : 'auto',
      grabCursor:true, touchEventsTarget:'container', threshold:8, touchAngle:35,
      resistanceRatio:.68, longSwipesRatio:.24,
      mousewheel:{forceToAxis:true, releaseOnEdges:true, thresholdDelta:12, thresholdTime:170},
      cardsEffect:{perSlideRotate:5, perSlideOffset:13, slideShadows:false},
      coverflowEffect:{rotate:39, depth:115, stretch:'68%', modifier:1, slideShadows:false},
      on:{
        slideChange(instance) {
          if(modeMotion&&gestureIndex!==null)return;
          paint(instance,!syncing);
          if(!syncing)selectIndex(instance.activeIndex);
        },
        touchStart(instance) { gestureIndex = instance.activeIndex; },
        touchEnd(instance) {
          if(!modeMotion){gestureIndex=null;return;}
          const gesture=gestureIndex;
          queueMicrotask(()=>{
            if(gestureIndex!==gesture||gestureIndex===null)return;
            gestureIndex=null;paint(instance,true);selectIndex(instance.activeIndex);
          });
        },
        setTranslate(instance) {modeMotion?.translate(instance);},
        setTransition(instance,duration) {modeMotion?.transition(duration);},
      },
    });
    if(modeMotion){
      const original=slider.getTranslate.bind(slider);
      slider.getTranslate=axis=>slider.animating&&slider.touchEventsData.isTouched?
        modeMotion.inFlight(slider):original(axis);
    }
    syncing = true;
    slider.init();
    syncing = false;
    paint(slider);
    selectedIndex=slider.activeIndex;
  }

  function show(key, animate = true) {
    const index = cards.findIndex(card => getKey(card) === key);
    if (index < 0 || !rail.clientWidth) return;
    ensure(index);
    syncing = true;
    if (!animate || slider.width !== rail.clientWidth) slider.update();
    slider.slideTo(index, animate ? duration() : 0);
    syncing = false;
    paint(slider);
  }

  function cancel() {
    if (gestureIndex === null || !slider) return;
    const index = gestureIndex;
    gestureIndex = null;
    // Some browsers don't let Swiper treat pointercancel as pointerup.
    // Clear only the in-flight gesture and restore the origin without a choice.
    Object.assign(slider.touchEventsData, {
      isTouched:false, isMoved:false, pointerId:null, touchId:null, startMoving:false,
    });
    slider.allowClick=true;
    if(modeMotion){
      ignorePointerClickUntil=performance.now()+duration();
      syncing=true;
      slider.slideTo(index,duration());
      syncing=false;
    }else slider.slideTo(index,duration());
    paint(slider);
  }

  rail.addEventListener('pointercancel', cancel, true);
  rail.addEventListener('touchcancel', cancel, true);
  window.addEventListener('blur', cancel);
  reducedMotion.addEventListener('change', () => {
    if(!slider)return;
    slider.params.speed=duration();
    if(modeMotion&&reducedMotion.matches&&slider.animating){
      slider.setTransition(0);slider.slideTo(slider.activeIndex,0);
    }
  });

  for (const card of cards) card.addEventListener('click', event => {
    if ((slider&&!slider.allowClick)||(event.detail&&performance.now()<ignorePointerClickUntil))return;
    const index=cards.indexOf(card);
    const key = getKey(card);
    if(onActivate&&index===selectedIndex&&index===slider?.activeIndex){onActivate(key);return;}
    show(key);
    selectIndex(index);
  });

  rail.addEventListener('keydown', event => {
    const from = cards.indexOf(event.target);
    if (from < 0 || event.altKey || event.metaKey || event.ctrlKey) return;
    const step = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-1, ArrowDown:1}[event.key];
    const to = step ? Math.max(0,Math.min(cards.length-1,from+step)) :
      event.key === 'Home' ? 0 : event.key === 'End' ? cards.length-1 : -1;
    if (to < 0) return;
    event.stopPropagation();
    event.preventDefault();
    const key = getKey(cards[to]);
    show(key);
    selectIndex(to);
    cards[to].focus({preventScroll:true});
  });
  return {show(key,animate){show(key,animate);selectedIndex=cards.findIndex(card=>getKey(card)===key);}};
}
