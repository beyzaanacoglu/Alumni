import './styles/main.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Experience } from './webgl/Experience.js';

gsap.registerPlugin(ScrollTrigger);

// Resolve Alumni base prefix dynamically so routes work at both "/" and "/Alumni"
const BASE = window.location.pathname.toLowerCase().startsWith('/alumni') ? '/Alumni' : '';
document.querySelectorAll('[data-alumni-route]').forEach((el) => {
  const route = el.dataset.alumniRoute;
  el.setAttribute('href', `${BASE}${route}`);
});

const SCENES_META = [
  { num: '01', name: 'HERITAGE & DAWN' },
  { num: '02', name: 'BLUEPRINT & MIST' },
  { num: '03', name: 'BRIDGE OF GENERATIONS' },
  { num: '04', name: 'GLOBAL ALUMNI NETWORK' },
  { num: '05', name: 'THE FUTURE TOGETHER' }
];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 1. Initialize WebGL 5-Scene Heritage Experience
const canvas = document.getElementById('webgl-canvas');
const experience = new Experience(canvas, { reducedMotion });

// 2. Initialize Lenis Smooth Scroll
const lenis = new Lenis({
  duration: reducedMotion ? 0.01 : 1.35,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: !reducedMotion,
  touchMultiplier: 1.5
});

lenis.on('scroll', ScrollTrigger.update);

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});
gsap.ticker.lagSmoothing(0);

// 3. DOM References
const sceneLayers = Array.from(document.querySelectorAll('.scene-layer'));
const chapterDots = Array.from(document.querySelectorAll('.chapter-dot'));
const counterCurrent = document.getElementById('counter-current');
const counterName = document.getElementById('counter-name');
const ringProgress = document.getElementById('scroll-ring-progress');
const ringBtn = document.getElementById('scroll-ring-btn');
const ringCircumference = 2 * Math.PI * 24;

let activeSceneIndex = -1;

sceneLayers.forEach((layer, index) => {
  const lines = layer.querySelectorAll('.reveal-line');
  const cards = layer.querySelectorAll('.glass-card--stagger');
  const finalPanel = layer.querySelector('.glass-panel-final');
  const metrics = layer.querySelector('.metrics-strip');

  if (index === 0) {
    gsap.set(layer, { autoAlpha: 1 });
    if (!reducedMotion) {
      gsap.fromTo(
        lines,
        { yPercent: 110, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 1.25,
          stagger: 0.12,
          ease: 'power3.out',
          delay: 0.2
        }
      );
    }
  } else {
    gsap.set(layer, { autoAlpha: 0 });
    gsap.set(lines, { yPercent: reducedMotion ? 0 : 105, opacity: 0 });
    if (cards.length) gsap.set(cards, { y: reducedMotion ? 0 : 32, opacity: 0 });
    if (finalPanel) gsap.set(finalPanel, { y: reducedMotion ? 0 : 28, opacity: 0 });
    if (metrics) gsap.set(metrics, { y: reducedMotion ? 0 : 20, opacity: 0 });
  }
});

function activateScene(nextIndex) {
  if (nextIndex === activeSceneIndex) return;
  const prevIndex = activeSceneIndex;
  activeSceneIndex = nextIndex;

  const meta = SCENES_META[nextIndex];
  counterCurrent.textContent = meta.num;
  counterName.textContent = meta.name;

  chapterDots.forEach((dot, i) => {
    dot.classList.toggle('is-active', i === nextIndex);
  });

  if (prevIndex >= 0 && sceneLayers[prevIndex]) {
    const prevLayer = sceneLayers[prevIndex];
    prevLayer.classList.remove('is-interactive');
    gsap.killTweensOf(prevLayer);
    gsap.to(prevLayer, {
      autoAlpha: 0,
      duration: reducedMotion ? 0.15 : 0.55,
      ease: 'expo.inOut'
    });
  }

  const layer = sceneLayers[nextIndex];
  if (!layer) return;

  layer.classList.toggle('is-interactive', nextIndex === 2 || nextIndex === 4);
  gsap.killTweensOf(layer);
  gsap.to(layer, {
    autoAlpha: 1,
    duration: reducedMotion ? 0.15 : 0.7,
    ease: 'power3.out'
  });

  const lines = layer.querySelectorAll('.reveal-line');
  const cards = layer.querySelectorAll('.glass-card--stagger');
  const finalPanel = layer.querySelector('.glass-panel-final');
  const metrics = layer.querySelector('.metrics-strip');

  gsap.killTweensOf(lines);
  gsap.fromTo(
    lines,
    { yPercent: reducedMotion ? 0 : 105, opacity: 0 },
    {
      yPercent: 0,
      opacity: 1,
      duration: reducedMotion ? 0.2 : 1.05,
      stagger: 0.08,
      ease: 'power3.out',
      delay: 0.08
    }
  );

  if (cards.length) {
    gsap.killTweensOf(cards);
    gsap.fromTo(
      cards,
      { y: reducedMotion ? 0 : 32, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: reducedMotion ? 0.2 : 0.95,
        stagger: 0.12,
        ease: 'power3.out',
        delay: 0.22
      }
    );
  }

  if (metrics) {
    gsap.killTweensOf(metrics);
    gsap.fromTo(
      metrics,
      { y: reducedMotion ? 0 : 22, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: reducedMotion ? 0.2 : 0.9,
        ease: 'power3.out',
        delay: 0.28
      }
    );
  }

  if (finalPanel) {
    gsap.killTweensOf(finalPanel);
    gsap.fromTo(
      finalPanel,
      { y: reducedMotion ? 0 : 28, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: reducedMotion ? 0.2 : 1.0,
        ease: 'power3.out',
        delay: 0.25
      }
    );
  }
}

activateScene(0);

// 4. Master ScrollTrigger
ScrollTrigger.create({
  trigger: '.scroll-track',
  start: 'top top',
  end: 'bottom bottom',
  scrub: reducedMotion ? false : 1.1,
  onUpdate: (self) => {
    const raw = self.progress;
    const sceneProgress = raw * 4;
    experience.setProgress(sceneProgress);

    const offset = ringCircumference * (1 - raw);
    ringProgress.style.strokeDashoffset = `${offset}`;

    const nearest = Math.min(4, Math.max(0, Math.round(sceneProgress)));
    activateScene(nearest);

    const cue = document.querySelector('.hero-cue');
    if (cue) {
      cue.style.opacity = `${Math.max(0, 1 - raw * 10)}`;
    }
  }
});

// 5. Smooth Jump Navigation
function scrollToScene(index) {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const targetY = (index / 4) * maxScroll;
  lenis.scrollTo(targetY, {
    duration: reducedMotion ? 0.01 : 1.6,
    easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  });
}

document.querySelectorAll('[data-jump]').forEach((el) => {
  el.addEventListener('click', (e) => {
    e.preventDefault();
    const targetIndex = Number(el.dataset.jump);
    if (!Number.isNaN(targetIndex)) {
      scrollToScene(targetIndex);
    }
  });
});

ringBtn.addEventListener('click', () => {
  const next = activeSceneIndex < 4 ? activeSceneIndex + 1 : 0;
  scrollToScene(next);
});

// 6. Subtle Mouse Parallax
if (!reducedMotion) {
  window.addEventListener(
    'pointermove',
    (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -((e.clientY / window.innerHeight) * 2 - 1);
      experience.setMouse(nx, ny);
    },
    { passive: true }
  );
}
