/**
 * AURUM Landing - App Logic
 * Tech stack: GSAP, ScrollTrigger, Lenis, Canvas
 */

// --- Configuration ---
const FRAME_COUNT = 192;
const FRAME_PATH = (index) => `frames/frame_${index.toString().padStart(4, '0')}.jpg`;
const FRAME_SPEED = 2.2; // Accelerated playback to finish by ~50-60% scroll
const SCROLL_HEIGHT = 800; // vh units

// --- State ---
const frames = [];
const state = {
    currentFrame: 0,
    loadedCount: 0,
    isFirstLoad: true
};

// --- DOM Elements ---
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const loader = document.getElementById('loader');
const loaderBar = document.getElementById('loader-bar');
const loaderPercent = document.getElementById('loader-percent');
const scrollContainer = document.getElementById('scroll-container');
const heroSection = document.querySelector('.hero-standalone');
const canvasWrap = document.querySelector('.canvas-wrap');
const darkOverlay = document.getElementById('dark-overlay');

// --- Initialization ---
function init() {
    setupLenis();
    preloadFrames();
    setupCanvas();
    setupAudio();
    window.addEventListener('resize', setupCanvas);
}

// 1. Lenis Smooth Scroll
let lenis;

function setupLenis() {
    lenis = new Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true
    });

    lenis.on('scroll', ScrollTrigger.update);

    gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
    });

    gsap.ticker.lagSmoothing(0);
}

// 2. Preload Frames (Sequential for priority, then parallel)
function preloadFrames() {
    // First pass: Rapid load for first 10 frames
    // Second pass: All remaining
    for (let i = 1; i <= FRAME_COUNT; i++) {
        const img = new Image();
        img.onload = () => {
            state.loadedCount++;
            updateLoader();
            if (state.loadedCount === FRAME_COUNT) {
                showEnterButton();
            }
        };
        img.onerror = () => {
            console.error(`Failed to load frame ${i}`);
            state.loadedCount++; // Minimal impact, continue
            if (state.loadedCount === FRAME_COUNT) {
                showEnterButton();
            }
        };
        img.src = FRAME_PATH(i);
        frames[i - 1] = img;
    }
}

function updateLoader() {
    const progress = Math.round((state.loadedCount / FRAME_COUNT) * 100);
    loaderBar.style.width = `${progress}%`;
    loaderPercent.innerText = `${progress}%`;
}

function showEnterButton() {
    const enterBtn = document.getElementById('enter-btn');
    gsap.to(['#loader-bar-wrap', '#loader-percent'], { opacity: 0, duration: 0.5, display: 'none' });
    enterBtn.style.display = 'inline-block';
    gsap.to(enterBtn, { opacity: 1, duration: 1, delay: 0.5 });

    enterBtn.addEventListener('click', () => {
        if (window.startAudioExperience) window.startAudioExperience();
        startExperience();
    });
}


function startExperience() {
    gsap.to(loader, {
        opacity: 0,
        pointerEvents: 'none',
        duration: 1,
        ease: 'power2.inOut',
        onComplete: () => {
            document.body.classList.remove('loading');
            initScrollAnimations();
        }
    });
}

// 3. Canvas Setup & Drawing
function setupCanvas() {
    canvas.width = window.innerWidth * window.devicePixelRatio;
    canvas.height = window.innerHeight * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    renderFrame(state.currentFrame);
}

function renderFrame(index) {
    const img = frames[index];
    if (!img) return;

    const cw = window.innerWidth;
    const ch = window.innerHeight;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    const scale = Math.max(cw / iw, ch / ih) * 0.88; // Padded cover
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;

    // Background fill (pure black for Aurum)
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, dx, dy, dw, dh);
}

// 4. Scroll Animations (The Core)
function initScrollAnimations() {
    gsap.registerPlugin(ScrollTrigger);

    // 4a. Hero Reveal (Circle Wipe)
    ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
            const p = self.progress;

            // Hero opacity fade
            heroSection.style.opacity = Math.max(0, 1 - p * 12);
            heroSection.style.transform = `translateY(${p * -10}%)`;

            // Canvas Reveal (Expanding circle)
            const wipeProgress = Math.min(1, Math.max(0, (p - 0.02) / 0.08));
            const radius = wipeProgress * 80;
            canvasWrap.style.clipPath = `circle(${radius}% at 50% 50%)`;
        }
    });

    // 4b. Frame Update
    ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.1, // Slight lag for smoothness
        onUpdate: (self) => {
            const acceleratedProgress = Math.min(self.progress * FRAME_SPEED, 1);
            const index = Math.min(Math.floor(acceleratedProgress * (FRAME_COUNT - 1)), FRAME_COUNT - 1);

            if (index !== state.currentFrame) {
                state.currentFrame = index;
                requestAnimationFrame(() => renderFrame(state.currentFrame));
            }
        }
    });

    // 4c. Section Animations (Fade in/out based on data attrs)
    document.querySelectorAll('.scroll-section:not(.hero-standalone)').forEach(section => {
        const enter = parseFloat(section.dataset.enter) / 100;
        const leave = parseFloat(section.dataset.leave) / 100;
        const animationType = section.dataset.animation;
        const persist = section.dataset.persist === 'true';

        const children = section.querySelectorAll('.section-label, .section-heading, .section-body, .section-note, .cta-button, .stat');

        // Initial setup for children based on animation type
        const tl = gsap.timeline({ paused: true });

        switch (animationType) {
            case 'slide-left':
                tl.from(children, { x: -60, opacity: 0, stagger: 0.1, duration: 1, ease: 'power3.out' });
                break;
            case 'slide-right':
                tl.from(children, { x: 60, opacity: 0, stagger: 0.1, duration: 1, ease: 'power3.out' });
                break;
            case 'fade-up':
                tl.from(children, { y: 40, opacity: 0, stagger: 0.1, duration: 1, ease: 'power3.out' });
                break;
            case 'stagger-up':
                tl.from(children, { y: 60, opacity: 0, stagger: 0.15, duration: 1, ease: 'power3.out' });
                break;
            case 'clip-reveal':
                tl.from(children, { clipPath: 'inset(100% 0 0 0)', opacity: 0, stagger: 0.12, duration: 1.4, ease: 'power4.inOut' });
                break;
        }

        // Binding to scroll container progress
        ScrollTrigger.create({
            trigger: scrollContainer,
            start: "top top",
            end: "bottom bottom",
            onUpdate: (self) => {
                const p = self.progress;
                const active = p >= enter && (p <= leave || persist);

                if (active) {
                    section.classList.add('active');
                    gsap.to(section, { opacity: 1, visibility: 'visible', duration: 0.5 });
                    tl.play();
                } else {
                    section.classList.remove('active');
                    gsap.to(section, { opacity: 0, visibility: 'hidden', duration: 0.5 });
                    if (!persist) tl.reverse();
                }
            }
        });
    });

    // 4d. Counter Animations (Stats)
    document.querySelectorAll('.stat-number').forEach(el => {
        const value = parseFloat(el.dataset.value);
        const obj = { val: 0 };
        const tl = gsap.to(obj, {
            val: value,
            duration: 2,
            paused: true,
            ease: 'power2.out',
            onUpdate: () => {
                el.innerText = Math.round(obj.val);
            }
        });

        const section = el.closest('.scroll-section');
        const enter = parseFloat(section.dataset.enter) / 100;

        ScrollTrigger.create({
            trigger: scrollContainer,
            start: "top top",
            end: "bottom bottom",
            onUpdate: (self) => {
                if (self.progress >= enter) tl.play();
                else tl.reverse();
            }
        });
    });

    // 4e. Marquee Animation
    const marqueeText = document.querySelector('.marquee-text');
    gsap.to(marqueeText, {
        xPercent: -30,
        ease: 'none',
        scrollTrigger: {
            trigger: scrollContainer,
            start: "top top",
            end: "bottom bottom",
            scrub: true
        }
    });

    // 4f. Dark Overlay (Fade for stats)
    ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
            const p = self.progress;
            // Stat section is at 68-85
            const opacity = (p > 0.65 && p < 0.88) ? 0.9 : 0;
            gsap.to(darkOverlay, { opacity: opacity, duration: 0.8 });
        }
    });
}

// --- Journey System (Auto-Scroll) ---
function setupAudio() {
    let hasStarted = false;
    let isAutoScrolling = false;
    let autoScrollTimeouts = [];

    window.startAudioExperience = () => {
        if (hasStarted) return;
        hasStarted = true;

        startAutoJourney();
    };

    function startAutoJourney() {
        isAutoScrolling = true;

        const sections = [
            { el: document.querySelector('.hero-standalone'), delay: 800 },
            { el: document.querySelector('[data-animation="slide-left"]'), delay: 1800 },
            { el: document.querySelector('[data-animation="slide-right"]'), delay: 1800 },
            { el: document.querySelector('[data-animation="fade-up"]'), delay: 1800 },
            { el: document.querySelector('.section-stats'), delay: 2000 },
            { el: document.querySelector('[data-animation="clip-reveal"]'), delay: 0 }
        ];

        let currentIndex = 1;

        const nextStop = () => {
            if (!isAutoScrolling || currentIndex >= sections.length) {
                isAutoScrolling = false;
                return;
            }

            const target = sections[currentIndex].el;
            const pauseMs = sections[currentIndex].delay;

            lenis.scrollTo(target, {
                duration: 2.5,
                easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
                onComplete: () => {
                    if (!isAutoScrolling) return;
                    currentIndex++;
                    if (pauseMs > 0) {
                        const t = setTimeout(nextStop, pauseMs);
                        autoScrollTimeouts.push(t);
                    } else {
                        nextStop();
                    }
                }
            });
        };

        const t = setTimeout(nextStop, 1000);
        autoScrollTimeouts.push(t);
    }

    const cancelAutoJourney = () => {
        if (!isAutoScrolling) return;

        isAutoScrolling = false;
        lenis.stop();
        requestAnimationFrame(() => lenis.start());

        autoScrollTimeouts.forEach(clearTimeout);
        autoScrollTimeouts = [];

        console.log("Auto-journey cancelled by user");
    };

    const userEvents = ['wheel', 'touchstart', 'mousedown', 'keydown'];
    userEvents.forEach(e => window.addEventListener(e, cancelAutoJourney, { passive: true }));
}

// --- Start ---
init();
