// --- SHARED GLOBALS & DATA ---
window.projectsData = [];
window.teamData = [];
window.reelTicker = null;
window.boundResize = null;
window.boundWheel = null;
window.boundTouchStart = null;
window.boundTouchMove = null;
window.footerReqId = null;
window.footerScrollTrigger = null;
window.footerResizeHandler = null;

// --- TEAM LOGIC ---
window.fetchTeam = async function () {
    try {
        const response = await fetch('/api/team?t=' + new Date().getTime());
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Team API failed with status ${response.status}`);
        }
        window.teamData = await response.json();
    } catch (e) {
        console.error("Fetch Team Error:", e.message);
        console.error("Using fallback team data");
        window.teamData = [{ name: "Saswat Mohanty", role: "Apex", year: "2028", img: "" }];
    }
};

window.renderTeam = function (filterValue, delay = 0) {
    const grid = document.getElementById('team-grid');
    if (!grid) return;
    if (window.cleanupDevCard) window.cleanupDevCard();

    // Only kill card-specific triggers, never the team footer trigger or crystal footer trigger
    if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.getAll().forEach(st => {
            if (st !== window.teamFooterScrollTrigger && st !== window.footerScrollTrigger) {
                st.kill();
            }
        });
    }

    grid.innerHTML = '';
    const cleanFilter = filterValue.replace('Batch-', '').toLowerCase();

    const isMemberAlumni = (m) => {
        return m.isAlumni === true ||
               (m.tag || '').toString().toLowerCase() === 'alumni' ||
               (m.year || '').toString().toLowerCase() === 'alumni';
    };

    const getMemberBatch = (m) => {
        let b = (m.batch || m.year || '').toString().replace('Batch-', '').trim().toLowerCase();
        if (b === 'alumni') b = (m.batch || '').toString().replace('Batch-', '').trim().toLowerCase();
        return b;
    };

    let filteredData;
    if (cleanFilter === 'all') {
        filteredData = window.teamData.filter(m => !isMemberAlumni(m));
    } else if (cleanFilter === 'alumni') {
        filteredData = window.teamData.filter(m => isMemberAlumni(m));
    } else {
        filteredData = window.teamData.filter(m => getMemberBatch(m) === cleanFilter);
    }

    // Keep Srinibas Das and Sonakshi Pradhan together and at the top of 2027 and ALL
    if (cleanFilter === 'all' || cleanFilter === '2027') {
        const leaders = [];
        const nonLeaders = [];
        filteredData.forEach(member => {
            const isLeader = member.name && (
                member.name.toLowerCase().includes('srinibas') ||
                member.name.toLowerCase().includes('srinivas') ||
                member.name.toLowerCase().includes('sonakshi')
            );
            if (isLeader) {
                leaders.push(member);
            } else {
                nonLeaders.push(member);
            }
        });
        leaders.sort((a, b) => (a.id || 0) - (b.id || 0));
        filteredData = [...leaders, ...nonLeaders];
    }

    // Ensure 2028 batch order: Aryan Rajguru -> Subhashree Sahu -> Saswat Mohanty -> remaining
    function orderBatch2028(list) {
        const top3 = [];
        const findAndAdd = (predicate) => {
            const idx = list.findIndex(predicate);
            if (idx !== -1 && !top3.includes(list[idx])) {
                top3.push(list[idx]);
            }
        };
        findAndAdd(m => m.name && m.name.toLowerCase().includes('aryan'));
        findAndAdd(m => m.name && m.name.toLowerCase().includes('subhashree'));
        findAndAdd(m => m.name && m.name.toLowerCase().includes('saswat') && m.name.toLowerCase().includes('mohanty'));
        const rest = list.filter(m => !top3.includes(m));
        return [...top3, ...rest];
    }

    if (cleanFilter === '2028') {
        filteredData = orderBatch2028(filteredData);
    } else if (cleanFilter === 'all') {
        const y27 = filteredData.filter(m => (m.year || '').toString().replace('Batch-', '') === '2027');
        const y28 = filteredData.filter(m => (m.year || '').toString().replace('Batch-', '') === '2028');
        const others = filteredData.filter(m => (m.year || '').toString().replace('Batch-', '') !== '2027' && (m.year || '').toString().replace('Batch-', '') !== '2028');
        filteredData = [...y27, ...orderBatch2028(y28), ...others];
    }

    if (filteredData.length === 0) {
        const emptyNotice = document.createElement('div');
        emptyNotice.className = 'empty-team-notice';
        emptyNotice.style.cssText = 'grid-column: 1 / -1; width: 100%; text-align: center; padding: 4rem 1rem; color: rgba(255,255,255,0.4); font-family: "Syncopate", sans-serif; font-size: 0.85rem; letter-spacing: 2px;';
        emptyNotice.innerHTML = `
            <p style="color: rgba(255,255,255,0.4);">NO MEMBERS IN ${filterValue.toUpperCase()}</p>
        `;
        grid.appendChild(emptyNotice);
    } else {
        filteredData.forEach(member => {
            const isSaswatDev = member.name && member.name.toLowerCase().includes('saswat') && member.name.toLowerCase().includes('mohanty');
            const isAlumni = isMemberAlumni(member);

            const avatarHtml = member.img
                ? `<img src="${encodeURI(member.img)}" class="card-avatar ${isSaswatDev ? 'dev-avatar' : ''}" alt="${member.name}" loading="lazy">`
                : `<div class="card-avatar ${isSaswatDev ? 'dev-avatar' : ''}"></div>`;

            let tagHtml = '';
            if (isSaswatDev) {
                tagHtml = ''; // No member tag for Saswat
            } else if (member.tag) {
                let tagClass = '';
                let tagLabel = '';
                if (member.tag === 'coordinator') {
                    tagClass = 'tag-golden';
                    tagLabel = 'Coordinator';
                    tagHtml = `<div class="member-tag ${tagClass}">${tagLabel}</div>`;
                } else if (member.tag === 'asst_coordinator' || member.tag === 'asst-coordinator') {
                    tagClass = 'tag-silver';
                    tagLabel = 'Asst. Coordinator';
                    tagHtml = `<div class="member-tag ${tagClass}">${tagLabel}</div>`;
                } else if (member.tag === 'ex_coordinator' || member.tag === 'ex-coordinator') {
                    tagHtml = ''; // Don't give ex-coordinators any badge
                } else if (member.tag === 'alumni' || isAlumni) {
                    tagClass = 'tag-diamond';
                    tagLabel = 'Alumni';
                    tagHtml = `<div class="member-tag ${tagClass}">${tagLabel}</div>`;
                }
            } else if (isAlumni) {
                tagHtml = `<div class="member-tag tag-diamond">Alumni</div>`;
            }

            const rawB = getMemberBatch(member);
            const batchDisplay = rawB ? 'Batch-' + rawB : (isAlumni ? 'Alumni' : 'Batch-2028');

            const card = document.createElement('div');
            card.className = `team-card-wrapper ${isSaswatDev ? 'dev-card' : ''} ${isAlumni ? 'alumni-card' : ''}`;

            if (isSaswatDev) {
                card.innerHTML = `
                <div class="card-inner">
                    <div class="card-front">
                        <div class="dev-surface-clip">
                            <div class="dev-micro-grid"></div>
                            <canvas class="dev-math-canvas" data-face="front"></canvas>
                            <div class="dev-fresnel-sheen"></div>
                            <div class="dev-aperture-flash"></div>
                            <div class="dev-bezel"></div>
                        </div>
                        <div class="dev-hud-corners"><span></span><span></span><span></span><span></span></div>
                        <div class="dev-telemetry">
                            <span><i class="dev-telemetry-dot"></i>SYS // ARCHITECT</span>
                            <span class="dev-telemetry-coords">θ 00.0° · φ 00.0°</span>
                        </div>
                        <div class="dev-avatar-stage">
                            ${avatarHtml}
                        </div>
                        <div class="dev-front-content">
                            <h2>${member.name}</h2>
                            <div class="card-role"><div class="role-dot"></div>${member.role || 'Web Dev and AI/ML'}</div>
                            <p class="dev-batch-label">${batchDisplay}</p>
                        </div>
                    </div>
                    <div class="card-back">
                        <div class="dev-surface-clip">
                            <div class="dev-micro-grid"></div>
                            <canvas class="dev-math-canvas" data-face="back"></canvas>
                            <div class="dev-fresnel-sheen"></div>
                            <div class="dev-aperture-flash"></div>
                            <div class="dev-bezel"></div>
                        </div>
                        <div class="dev-hud-corners"><span></span><span></span><span></span><span></span></div>
                        <div class="dev-back-content">
                            <div class="dev-reveal-tag">
                                <span>◈</span> SITE ARCHITECT
                            </div>
                            <h2 class="dev-reveal-title" data-final-text="This website is developed by This guy!">This website is developed by This guy!</h2>
                            <div class="social-links dev-social-links">
                                <a href="${member.linkedin || 'https://www.linkedin.com/in/saswat-mohanty-0a4549331/'}" target="_blank" rel="noopener">
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.2a1.62 1.62 0 1 0 1.62 1.62A1.62 1.62 0 0 0 7.83 6.2Z"/></svg>
                                    LinkedIn
                                </a>
                                <a href="${member.github || 'https://github.com/SazWhatician'}" target="_blank" rel="noopener">
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.1-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2Z"/></svg>
                                    GitHub
                                </a>
                            </div>
                        </div>
                    </div>
                </div>`;
            } else {
                card.innerHTML = `
                <div class="card-inner" onclick="this.parentElement.classList.toggle('flipped')">
                    <div class="card-front">
                        ${avatarHtml}
                        <h2>${member.name}</h2>
                        ${tagHtml}
                        ${member.role ? `<div class="card-role"><div class="role-dot"></div>${member.role}</div>` : ''}
                        <p style="margin-top: 0.6rem;">${batchDisplay}</p>
                    </div>
                    <div class="card-back">
                        <div class="social-links">
                            <a href="${member.linkedin || '#'}" target="_blank" onclick="event.stopPropagation()">LinkedIn</a>
                            <a href="${member.github || '#'}" target="_blank" onclick="event.stopPropagation()">GitHub</a>
                        </div>
                    </div>
                </div>`;
            }
            grid.appendChild(card);
            if (isSaswatDev && window.initDevCard) {
                window.initDevCard(card);
            }
        });

        gsap.fromTo(".team-card-wrapper", { autoAlpha: 0, y: 40, scale: 0.95 }, {
            autoAlpha: 1, y: 0, scale: 1, duration: 0.6, ease: "power3.out", stagger: 0.05, delay: delay,
            onComplete: () => {
                if (typeof ScrollTrigger !== 'undefined') {
                    ScrollTrigger.refresh();
                }
            }
        });
    }

    setTimeout(() => {
        if (typeof ScrollTrigger !== 'undefined') {
            ScrollTrigger.refresh();
        }
    }, 100);
};

// --- MATHEMATICAL SPECIAL DEV CARD ENGINE ---
window._devCardCleanupFn = null;

window.cleanupDevCard = function () {
    if (typeof window._devCardCleanupFn === 'function') {
        window._devCardCleanupFn();
        window._devCardCleanupFn = null;
    }
};

window.initDevCard = function (cardEl) {
    window.cleanupDevCard();
    if (!cardEl || typeof gsap === 'undefined') return;

    const cardInner = cardEl.querySelector('.card-inner');
    const frontCanvas = cardEl.querySelector('canvas[data-face="front"]');
    const backCanvas = cardEl.querySelector('canvas[data-face="back"]');
    const frontCtx = frontCanvas ? frontCanvas.getContext('2d') : null;
    const backCtx = backCanvas ? backCanvas.getContext('2d') : null;
    const avatarEl = cardEl.querySelector('.dev-avatar');
    const frontCoordsEl = cardEl.querySelector('.card-front .dev-telemetry-coords');
    const backTitleEl = cardEl.querySelector('.dev-reveal-title');
    const flashes = cardEl.querySelectorAll('.dev-aperture-flash');
    const backStaggerEls = cardEl.querySelectorAll('.dev-reveal-tag, .dev-reveal-title, .dev-social-links a');

    if (!cardInner || !frontCtx || !backCtx) return;

    const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ~2.399963 rad
    const PHI = (1 + Math.sqrt(5)) / 2;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 1. Canvas Sizing & Avatar Center Lock
    let width = cardEl.offsetWidth || 300;
    let height = cardEl.offsetHeight || 380;
    let avatarCx = width * 0.5;
    let avatarCy = height * 0.32;
    let avatarR = 67;

    function measureGeometry() {
        width = cardEl.offsetWidth || 300;
        height = cardEl.offsetHeight || 380;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        [frontCanvas, backCanvas].forEach(c => {
            c.width = Math.round(width * dpr);
            c.height = Math.round(height * dpr);
        });
        frontCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        backCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (avatarEl) {
            const stageEl = avatarEl.closest('.dev-avatar-stage');
            const avW = avatarEl.offsetWidth;
            const avH = avatarEl.offsetHeight;
            if (avW > 0 && stageEl) {
                const lx = stageEl.offsetLeft + avatarEl.offsetLeft + avW * 0.5;
                const ly = stageEl.offsetTop + avatarEl.offsetTop + avH * 0.5;
                const persp = 1400 / (1400 - 38);
                avatarCx = width * 0.5 + (lx - width * 0.5) * persp;
                avatarCy = height * 0.5 + (ly - height * 0.5) * persp;
                avatarR = (avW * 0.5) * persp;
            } else {
                avatarCx = width * 0.5;
                avatarCy = height * 0.31;
                avatarR = width < 220 ? 36 : 67;
            }
        }
    }
    measureGeometry();

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(measureGeometry);
        resizeObserver.observe(cardEl);
    }

    // 2. Second-Order Damped Harmonic Oscillator State (Tilt + Pointer)
    const phys = {
        rx: 0, ry: 0, vx: 0, vy: 0,
        targetRx: 0, targetRy: 0,
        mx: 0, my: 0, targetMx: 0, targetMy: 0,
        hover: 0, isHovering: false,
        omega: 11.5, // natural frequency (rad/s)
        zeta: 0.68   // slightly underdamped for tactile micro-settle
    };

    // Flip & visual impulse proxy (animated by GSAP)
    const fx = {
        flipY: 0,
        flipX: 0,
        flipZ: 0,
        liftZ: 0,
        scale: 1,
        coil: 0,        // contracts Superformula during anticipation
        shockRadius: 0, // radial singularity ring
        shockAlpha: 0,
        isFlipped: false,
        showingBack: false,
        isFlipping: false
    };

    // 3. Real-Time 3D Lorenz Strange Attractor Initialization (σ=10, ρ=28, β=8/3)
    const SIGMA = 10, RHO = 28, BETA = 8 / 3, LDT = 0.0062;
    const LORENZ_LEN = 540;
    const lorenzPts = [];
    let lx = 0.1, ly = 0.0, lz = 0.0;

    function stepLorenz() {
        // 4th-order Runge-Kutta (RK4) for crisp manifold stability
        const f = (x, y, z) => [SIGMA * (y - x), x * (RHO - z) - y, x * y - BETA * z];
        const k1 = f(lx, ly, lz);
        const k2 = f(lx + 0.5 * LDT * k1[0], ly + 0.5 * LDT * k1[1], lz + 0.5 * LDT * k1[2]);
        const k3 = f(lx + 0.5 * LDT * k2[0], ly + 0.5 * LDT * k2[1], lz + 0.5 * LDT * k2[2]);
        const k4 = f(lx + LDT * k3[0], ly + LDT * k3[1], lz + LDT * k3[2]);
        lx += (LDT / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
        ly += (LDT / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
        lz += (LDT / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
        return { x: lx, y: ly, z: lz - 25 }; // center butterfly wings on origin
    }

    for (let i = 0; i < 320; i++) stepLorenz(); // burn-in onto attractor
    for (let i = 0; i < LORENZ_LEN; i++) lorenzPts.push(stepLorenz());

    // 4. Gielis Superformula Evaluator
    function superformula(phi, m, n1, n2, n3) {
        const a = Math.pow(Math.abs(Math.cos((m * phi) * 0.25)), n2);
        const b = Math.pow(Math.abs(Math.sin((m * phi) * 0.25)), n3);
        const sum = a + b;
        return sum === 0 ? 0 : Math.pow(sum, -1 / n1);
    }

    // 5. Analytical Damped Cosine Ease (C1 continuous, exact 0 -> 1 with 6.6% settle)
    function dampedHarmonicEase(t) {
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        return 1 - Math.exp(-5.5 * t) * Math.cos(2.5 * Math.PI * t) * (1 - t);
    }

    // 6. Deterministic Trigonometric Phase-Decode Reveal for Back Headline
    let decodeTween = null;
    const MATH_GLYPHS = 'ΣΔΩΦλ∂πθ01';
    function runPhaseDecode() {
        if (!backTitleEl) return;
        const targetText = backTitleEl.getAttribute('data-final-text') || backTitleEl.textContent;
        if (decodeTween) decodeTween.kill();
        if (reducedMotion) {
            backTitleEl.textContent = targetText;
            return;
        }
        const proxy = { p: 0 };
        const len = targetText.length;
        decodeTween = gsap.to(proxy, {
            p: 1,
            duration: 0.78,
            ease: 'power2.out',
            onUpdate: () => {
                let out = '';
                const waveFront = proxy.p * (len + 7);
                for (let i = 0; i < len; i++) {
                    const ch = targetText[i];
                    if (ch === ' ') {
                        out += ' ';
                        continue;
                    }
                    const d = waveFront - i;
                    if (d >= 5) {
                        out += ch;
                    } else if (d > 0) {
                        const idx = Math.floor(Math.abs(Math.sin(i * 12.9898 + proxy.p * 38.0)) * MATH_GLYPHS.length);
                        out += MATH_GLYPHS[idx];
                    } else {
                        out += '·';
                    }
                }
                backTitleEl.textContent = out;
            },
            onComplete: () => {
                backTitleEl.textContent = targetText;
            }
        });
    }

    // 7. Signature Helical Gimbal Flip (3-Stage GSAP Timeline)
    let flipTl = null;
    function triggerHelicalFlip() {
        const toBack = !fx.isFlipped;
        fx.isFlipped = toBack;
        fx.isFlipping = true;
        cardEl.classList.add('is-elevated');

        if (flipTl) flipTl.kill();
        if (decodeTween) decodeTween.kill();

        const isMobile = window.innerWidth <= 640;
        const zLift = isMobile ? 55 : 118;
        const dir = toBack ? 1 : -1;
        const startY = fx.flipY;
        const endY = toBack ? 180 : 0;

        if (reducedMotion) {
            fx.showingBack = toBack;
            cardEl.classList.toggle('is-flipped', toBack);
            gsap.to(fx, {
                flipY: endY,
                duration: 0.45,
                ease: 'power2.inOut',
                onComplete: () => {
                    fx.isFlipping = false;
                    if (!phys.isHovering) cardEl.classList.remove('is-elevated');
                }
            });
            return;
        }

        // Pre-hide back elements for kinetic cascade
        if (toBack) {
            gsap.set(backStaggerEls, { opacity: 0, y: 16 });
        }

        flipTl = gsap.timeline({
            onComplete: () => {
                fx.isFlipping = false;
                if (!phys.isHovering) cardEl.classList.remove('is-elevated');
            }
        });

        // STAGE 1: Coil & Counter-Torque Anticipation (0.00s -> 0.16s)
        flipTl.to(fx, {
            flipY: startY - dir * 16,
            flipX: 7 * dir,
            flipZ: -3.2 * dir,
            liftZ: -44,
            scale: 0.945,
            coil: 1,
            duration: 0.16,
            ease: 'power2.inOut'
        }, 0);

        // STAGE 2: Helical Gimbal Inversion through 90° Singularity (0.16s -> 0.68s)
        flipTl.to(fx, {
            flipY: endY + dir * 13,
            flipX: -12 * dir,
            flipZ: 6.2 * dir,
            duration: 0.52,
            ease: 'expo.inOut'
        }, 0.16);

        // Parabolic Z-Arc peaking right at the 90° singularity
        flipTl.to(fx, {
            keyframes: [
                { liftZ: zLift, scale: 1.075, duration: 0.26, ease: 'power2.out' },
                { liftZ: 18, scale: 1.015, duration: 0.26, ease: 'power2.in' }
            ]
        }, 0.16);

        // Exact 90° Singularity Event: Face Switch + Shockwave + Fresnel Aperture Sweep
        flipTl.call(() => {
            fx.showingBack = toBack;
            cardEl.classList.toggle('is-flipped', toBack);
            fx.shockRadius = 0.08;
            fx.shockAlpha = 1;
            gsap.to(fx, { shockRadius: 1.55, shockAlpha: 0, duration: 0.72, ease: 'power3.out' });

            gsap.fromTo(flashes,
                { xPercent: -130, opacity: 0.95 },
                { xPercent: 140, opacity: 0, duration: 0.52, ease: 'power2.out' }
            );
        }, null, 0.42);

        // STAGE 3: Analytical Damped Cosine Landing (0.68s -> 1.18s)
        flipTl.to(fx, {
            flipY: endY,
            flipX: 0,
            flipZ: 0,
            liftZ: 0,
            scale: 1,
            coil: 0,
            duration: 0.52,
            ease: dampedHarmonicEase
        }, 0.68);

        // Kinetic Golden-Ratio Stagger + Phase-Decode on Back Reveal
        if (toBack) {
            flipTl.to(backStaggerEls, {
                opacity: 1,
                y: 0,
                duration: 0.46,
                stagger: 0.065,
                ease: 'power3.out'
            }, 0.56);
            flipTl.call(runPhaseDecode, null, 0.58);
        }
    }

    // 8. Canvas Renderers
    function drawFrontCanvas(time) {
        frontCtx.clearRect(0, 0, width, height);

        const px = (phys.mx * 0.5 + 0.5) * width;
        const py = (phys.my * 0.5 + 0.5) * height;
        const energy = phys.hover;
        const coilFactor = 1 - fx.coil * 0.26;
        const baseScale = Math.min(width, height) * 0.44 * coilFactor;

        // A. Nested Gielis Superformula Geodesics with Cursor Dipole Distortion
        const m = 6;
        const n1 = 1.65 + Math.sin(time * 0.65) * 0.35 + energy * 0.4;
        const n2 = 1.35 + Math.cos(time * 0.65 * PHI) * 0.45;
        const n3 = 1.35 + Math.sin(time * 0.52) * 0.45;

        const layers = 4;
        const steps = 110;
        const sigmaSq = (width * 0.34) * (width * 0.34);

        for (let l = 0; l < layers; l++) {
            const frac = (l + 1) / layers;
            const radius = (avatarR + 18 + frac * baseScale * 0.72) * coilFactor;
            const rot = time * (l % 2 === 0 ? 0.14 : -0.11) + l * 0.45;

            frontCtx.beginPath();
            for (let i = 0; i <= steps; i++) {
                const phi = (i / steps) * Math.PI * 2;
                const sf = superformula(phi, m, n1, n2, n3);
                const r = radius * (0.78 + 0.22 * sf);
                let x = avatarCx + Math.cos(phi + rot) * r;
                let y = avatarCy + Math.sin(phi + rot) * r;

                // Smooth 2D Gaussian dipole attraction toward pointer
                if (energy > 0.01) {
                    const dx = px - x;
                    const dy = py - y;
                    const distSq = dx * dx + dy * dy;
                    const pull = Math.exp(-distSq / (2 * sigmaSq)) * (16 * energy);
                    const invDist = 1 / Math.sqrt(distSq + 90);
                    x += dx * invDist * pull;
                    y += dy * invDist * pull;
                }

                if (i === 0) frontCtx.moveTo(x, y);
                else frontCtx.lineTo(x, y);
            }
            frontCtx.closePath();

            const alpha = (0.09 + (1 - frac) * 0.16 + energy * 0.14);
            frontCtx.strokeStyle = l === 0
                ? `rgba(134, 239, 172, ${Math.min(0.65, alpha + 0.12)})`
                : `rgba(43, 166, 72, ${alpha})`;
            frontCtx.lineWidth = l === 0 ? 1.15 : 0.85;
            frontCtx.stroke();
        }

        // B. Golden-Angle Phyllotaxis Halo (strictly outside avatar portrait)
        const cSpread = Math.min(width, height) * 0.044 * coilFactor;
        const cursorAngle = Math.atan2(py - avatarCy, px - avatarCx);

        for (let k = 14; k < 72; k++) {
            const r = avatarR + 9 + Math.sqrt(k - 13) * cSpread * 2.15;
            const theta = k * GOLDEN_ANGLE + time * 0.12;
            const wave = Math.sin(k * 0.35 - time * 2.4);
            const rx = avatarCx + Math.cos(theta) * (r + wave * 2.2);
            const ry = avatarCy + Math.sin(theta) * (r + wave * 2.2);

            const angDiff = Math.cos(theta - cursorAngle);
            const highlight = Math.max(0, angDiff) * energy;
            const dotR = 0.85 + (wave * 0.5 + 0.5) * 0.75 + highlight * 1.15;
            const alpha = 0.14 + (wave * 0.5 + 0.5) * 0.25 + highlight * 0.55;

            frontCtx.beginPath();
            frontCtx.arc(rx, ry, dotR, 0, Math.PI * 2);
            frontCtx.fillStyle = highlight > 0.45
                ? `rgba(167, 243, 208, ${Math.min(0.95, alpha)})`
                : `rgba(74, 222, 128, ${Math.min(0.85, alpha)})`;
            frontCtx.fill();
        }

        // C. Precision Orbital Vernier Caliper Ring around Avatar
        const ringR = avatarR + 11;
        frontCtx.save();
        frontCtx.translate(avatarCx, avatarCy);
        frontCtx.rotate(time * 0.22 + phys.ry * 0.03);

        // Dashed outer gauge
        frontCtx.beginPath();
        frontCtx.setLineDash([4, 6]);
        frontCtx.arc(0, 0, ringR, 0, Math.PI * 2);
        frontCtx.strokeStyle = `rgba(134, 239, 172, ${0.26 + energy * 0.38})`;
        frontCtx.lineWidth = 1;
        frontCtx.stroke();
        frontCtx.setLineDash([]);

        // 24 calibrated radial ticks
        for (let t = 0; t < 24; t++) {
            const a = (t / 24) * Math.PI * 2;
            const major = t % 6 === 0;
            const len = major ? 6.5 : 3;
            frontCtx.beginPath();
            frontCtx.moveTo(Math.cos(a) * (ringR + 1.5), Math.sin(a) * (ringR + 1.5));
            frontCtx.lineTo(Math.cos(a) * (ringR + 1.5 + len), Math.sin(a) * (ringR + 1.5 + len));
            frontCtx.strokeStyle = major
                ? `rgba(167, 243, 208, ${0.55 + energy * 0.4})`
                : `rgba(74, 222, 128, ${0.22 + energy * 0.25})`;
            frontCtx.lineWidth = major ? 1.3 : 0.8;
            frontCtx.stroke();
        }
        frontCtx.restore();

        // Active cursor-tracking phase arc
        frontCtx.beginPath();
        frontCtx.arc(avatarCx, avatarCy, ringR + 4, cursorAngle - 0.45, cursorAngle + 0.45);
        frontCtx.strokeStyle = `rgba(167, 243, 208, ${0.35 + energy * 0.6})`;
        frontCtx.lineWidth = 1.6;
        frontCtx.stroke();

        // Singularity shockwave ring on return flip
        if (fx.shockAlpha > 0.01) {
            frontCtx.beginPath();
            frontCtx.arc(avatarCx, avatarCy, fx.shockRadius * Math.max(width, height) * 0.6, 0, Math.PI * 2);
            frontCtx.strokeStyle = `rgba(167, 243, 208, ${fx.shockAlpha * 0.55})`;
            frontCtx.lineWidth = 2.2 * fx.shockAlpha;
            frontCtx.stroke();
        }
    }

    function drawBackCanvas(time) {
        backCtx.clearRect(0, 0, width, height);

        // Advance Lorenz strange attractor 2 RK4 steps per frame
        if (!reducedMotion) {
            lorenzPts.shift();
            lorenzPts.push(stepLorenz());
            lorenzPts.shift();
            lorenzPts.push(stepLorenz());
        }

        const cx = width * 0.5;
        const cy = height * 0.5;
        const scale = Math.min(width, height) * 0.0215;

        // Coupled 3D rotation matrix (ambient spin + live card tilt)
        const ay = time * 0.34 + phys.ry * 0.045;
        const ax = 0.28 + Math.sin(time * 0.23) * 0.18 + phys.rx * 0.045;
        const cosY = Math.cos(ay), sinY = Math.sin(ay);
        const cosX = Math.cos(ax), sinX = Math.sin(ax);
        const focal = 68;

        const projected = new Array(LORENZ_LEN);
        for (let i = 0; i < LORENZ_LEN; i++) {
            const p = lorenzPts[i];
            const x1 = p.x * cosY - p.z * sinY;
            const z1 = p.x * sinY + p.z * cosY;
            const y2 = p.y * cosX - z1 * sinX;
            const z2 = p.y * sinX + z1 * cosX;
            const persp = focal / (focal + z2 * 0.45);
            projected[i] = {
                x: cx + x1 * scale * persp,
                y: cy + y2 * scale * persp,
                d: persp
            };
        }

        // Draw segmented luminous trajectory (tail -> head brightness gradient)
        const segSize = 18;
        for (let s = 0; s < LORENZ_LEN - 1; s += segSize) {
            const end = Math.min(LORENZ_LEN - 1, s + segSize);
            const ratio = s / LORENZ_LEN;
            backCtx.beginPath();
            backCtx.moveTo(projected[s].x, projected[s].y);
            for (let i = s + 1; i <= end; i++) {
                backCtx.lineTo(projected[i].x, projected[i].y);
            }
            const alpha = 0.06 + Math.pow(ratio, 1.8) * 0.48;
            if (ratio > 0.82) {
                backCtx.strokeStyle = `rgba(167, 243, 208, ${alpha})`;
                backCtx.lineWidth = 1.45;
            } else if (ratio > 0.45) {
                backCtx.strokeStyle = `rgba(74, 222, 128, ${alpha})`;
                backCtx.lineWidth = 1.05;
            } else {
                backCtx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.65})`;
                backCtx.lineWidth = 0.8;
            }
            backCtx.stroke();
        }

        // 3 Luminous Phase Packets racing along the strange attractor
        for (let p = 0; p < 3; p++) {
            const idx = Math.floor(((time * 95 + p * 180) % LORENZ_LEN));
            const pt = projected[idx];
            if (!pt) continue;
            const grad = backCtx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 11);
            grad.addColorStop(0, 'rgba(236, 253, 245, 0.95)');
            grad.addColorStop(0.35, 'rgba(74, 222, 128, 0.55)');
            grad.addColorStop(1, 'rgba(43, 166, 72, 0)');
            backCtx.fillStyle = grad;
            backCtx.beginPath();
            backCtx.arc(pt.x, pt.y, 11, 0, Math.PI * 2);
            backCtx.fill();
        }

        // Singularity shockwave ring on flip reveal
        if (fx.shockAlpha > 0.01) {
            backCtx.beginPath();
            backCtx.arc(cx, cy, fx.shockRadius * Math.max(width, height) * 0.65, 0, Math.PI * 2);
            backCtx.strokeStyle = `rgba(167, 243, 208, ${fx.shockAlpha * 0.65})`;
            backCtx.lineWidth = 2.4 * fx.shockAlpha;
            backCtx.stroke();
        }
    }

    // 9. Master GSAP Ticker Loop (60fps synchronized physics + rendering)
    let lastTime = performance.now() * 0.001;
    let frameCount = 0;

    function tick() {
        if (!document.body.contains(cardEl)) {
            window.cleanupDevCard();
            return;
        }
        const now = performance.now() * 0.001;
        const dt = Math.min(0.033, Math.max(0.001, now - lastTime));
        lastTime = now;
        frameCount++;

        // Autonomous gentle Lissajous breathing when idle/mobile
        if (!phys.isHovering && !reducedMotion) {
            phys.targetMx = Math.sin(now * 0.55) * 0.28;
            phys.targetMy = Math.cos(now * 0.55 * PHI) * 0.24;
            phys.targetRx = -phys.targetMy * 4.5;
            phys.targetRy = phys.targetMx * 4.5;
        }

        // Second-order damped harmonic oscillator integration
        const k = phys.omega * phys.omega;
        const c = 2 * phys.zeta * phys.omega;

        const ax = k * (phys.targetRx - phys.rx) - c * phys.vx;
        const ay = k * (phys.targetRy - phys.ry) - c * phys.vy;
        phys.vx += ax * dt;
        phys.vy += ay * dt;
        phys.rx += phys.vx * dt;
        phys.ry += phys.vy * dt;

        phys.mx += (phys.targetMx - phys.mx) * Math.min(1, dt * 10);
        phys.my += (phys.targetMy - phys.my) * Math.min(1, dt * 10);
        phys.hover += ((phys.isHovering ? 1 : 0) - phys.hover) * Math.min(1, dt * 7);

        // Update optical CSS variables (Fresnel specular & conic bezel angle)
        const angleDeg = (Math.atan2(phys.my, phys.mx) * (180 / Math.PI) + 90).toFixed(1);
        cardEl.style.setProperty('--mx', `${((phys.mx * 0.5 + 0.5) * 100).toFixed(1)}%`);
        cardEl.style.setProperty('--my', `${((phys.my * 0.5 + 0.5) * 100).toFixed(1)}%`);
        cardEl.style.setProperty('--pointer-angle', `${angleDeg}deg`);
        cardEl.style.setProperty('--hover-energy', phys.hover.toFixed(3));

        // Update live telemetry coordinates every 4 frames (zero layout thrash)
        if (frontCoordsEl && !fx.showingBack && frameCount % 4 === 0) {
            const tStr = (phys.rx >= 0 ? '+' : '') + phys.rx.toFixed(1);
            const pStr = (phys.ry >= 0 ? '+' : '') + phys.ry.toFixed(1);
            frontCoordsEl.textContent = `θ ${tStr}° · φ ${pStr}°`;
        }

        // Compose final 3D transform (tilt dampens cleanly during flip singularity)
        const tiltWeight = fx.isFlipping ? 0.25 : 1;
        const flipSign = fx.showingBack ? -1 : 1;
        gsap.set(cardInner, {
            rotationX: fx.flipX + phys.rx * tiltWeight,
            rotationY: fx.flipY + phys.ry * tiltWeight * flipSign,
            rotationZ: fx.flipZ,
            z: fx.liftZ,
            scale: fx.scale
        });

        // Render only the currently visible mathematical canvas
        if (fx.showingBack) {
            drawBackCanvas(now);
        } else {
            drawFrontCanvas(now);
        }
    }

    gsap.ticker.add(tick);

    // 10. Pointer & Click Listeners
    function onPointerMove(e) {
        if (e.pointerType === 'touch') return;
        const rect = cardEl.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        phys.isHovering = true;
        phys.targetMx = Math.max(-1, Math.min(1, nx));
        phys.targetMy = Math.max(-1, Math.min(1, ny));
        phys.targetRx = -phys.targetMy * 13.5;
        phys.targetRy = phys.targetMx * 13.5;
    }

    function onPointerEnter(e) {
        if (e.pointerType === 'touch') return;
        phys.isHovering = true;
        cardEl.classList.add('is-elevated');
        measureGeometry();
    }

    function onPointerLeave() {
        phys.isHovering = false;
        phys.targetRx = 0;
        phys.targetRy = 0;
        if (!fx.isFlipping) cardEl.classList.remove('is-elevated');
    }

    function onCardClick(e) {
        if (e.target.closest('a')) return; // Let LinkedIn/GitHub links open cleanly
        e.stopPropagation();
        triggerHelicalFlip();
    }

    cardEl.addEventListener('pointermove', onPointerMove);
    cardEl.addEventListener('pointerenter', onPointerEnter);
    cardEl.addEventListener('pointerleave', onPointerLeave);
    cardEl.addEventListener('click', onCardClick);

    // Cleanup handle for filter switches & Barba page leaves
    window._devCardCleanupFn = function () {
        gsap.ticker.remove(tick);
        if (flipTl) flipTl.kill();
        if (decodeTween) decodeTween.kill();
        if (resizeObserver) resizeObserver.disconnect();
        cardEl.removeEventListener('pointermove', onPointerMove);
        cardEl.removeEventListener('pointerenter', onPointerEnter);
        cardEl.removeEventListener('pointerleave', onPointerLeave);
        cardEl.removeEventListener('click', onCardClick);
    };
};

window.initFilters = function () {
    const buttons = document.querySelectorAll('.filter-btn');
    buttons.forEach(btn => {
        btn.onclick = (e) => {
            const btnEl = e.currentTarget || e.target.closest('.filter-btn');
            if (!btnEl) return;
            const filterVal = btnEl.getAttribute('data-filter');
            buttons.forEach(b => b.classList.remove('active'));
            btnEl.classList.add('active');

            const cards = document.querySelectorAll('.team-card-wrapper');
            if (cards.length > 0) {
                gsap.to(cards, {
                    autoAlpha: 0, y: -20, duration: 0.25, stagger: 0.015, ease: "power2.in",
                    onComplete: () => {
                        window.renderTeam(filterVal, 0);
                    }
                });
            } else {
                window.renderTeam(filterVal, 0);
            }
        };
    });
};

window.animateHero = function (delay = 0) {
    const titleEl = document.getElementById('heroTitle');
    if (!titleEl) return;
    const text = "OUR TEAM";
    titleEl.innerHTML = '';
    text.split('').forEach((char, i) => {
        const span = document.createElement('span');
        span.className = 'letter';
        span.textContent = char === ' ' ? '\u00A0' : char;
        titleEl.appendChild(span);
    });

    const letters = titleEl.querySelectorAll('.letter');
    gsap.to(letters, {
        opacity: 1, y: 0, duration: 0.6, stagger: 0.06, ease: "power4.out",
        delay: delay + 0.2,
        onComplete: () => {
            letters.forEach((l, i) => {
                setTimeout(() => l.classList.add('revealed'), i * 80);
            });
        }
    });

    gsap.to('#heroSubtitle', { opacity: 1, y: 0, duration: 0.8, ease: "power3.out", delay: delay + 0.8 });
    gsap.to('#heroLine', { opacity: 1, scaleX: 1, duration: 0.6, ease: "power2.out", delay: delay + 1 });

    gsap.to('.circuit-line', { strokeDashoffset: 0, duration: 2.5, stagger: 0.15, ease: "power1.inOut", delay: delay + 0.3 });
    gsap.to('.circuit-dot', { opacity: 1, duration: 0.4, stagger: 0.08, ease: "power2.out", delay: delay + 1.2 });
    gsap.to('.circuit-dot', {
        r: 6, opacity: 0.5, duration: 1.5,
        stagger: { each: 0.2, repeat: -1, yoyo: true },
        ease: "sine.inOut", delay: delay + 2
    });
};

// --- PROJECTS LOGIC ---
window.fetchProjects = async function () {
    try {
        const response = await fetch('/api/projects?t=' + new Date().getTime());
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Projects API failed with status ${response.status}`);
        }
        window.projectsData = await response.json();
    } catch (e) {
        window.projectsData = [{ title: "eNIGGmA", desc: "No data found", img: "", link: "#" }];
    }
};

window.cleanupProjectReel = function () {
    if (window.boundResize) window.removeEventListener('resize', window.boundResize);
    if (window.boundWheel) window.removeEventListener('wheel', window.boundWheel);
    if (window.boundTouchStart) window.removeEventListener('touchstart', window.boundTouchStart);
    if (window.boundTouchMove) window.removeEventListener('touchmove', window.boundTouchMove);
    if (window.reelTicker && typeof gsap !== 'undefined') gsap.ticker.remove(window.reelTicker);
};

window.initProjectReel = function (delay = 0) {
    window.cleanupProjectReel();
    const container = document.querySelector('.reel-container');
    if (!container) return;
    container.innerHTML = '';

    const totalProjects = String(window.projectsData.length).padStart(2, '0');

    window.projectsData.forEach((proj, i) => {
        const item = document.createElement('div');
        item.className = 'project-item';
        const projectLink = proj.link || '#';
        item.innerHTML = `
            <div class="project-content">
                <div class="project-counter">${String(i + 1).padStart(2, '0')}<span>/${totalProjects}</span></div>
                <a href="${projectLink}" target="_blank" class="project-image-wrap">
                    <img src="${proj.img}" class="project-image" alt="${proj.title}" loading="lazy">
                </a>
                <div class="project-info">
                    <h2 class="project-title"><a href="${projectLink}" target="_blank">${proj.title}</a></h2>
                    <p class="project-desc">${proj.desc}</p>
                </div>
            </div>`;
        container.appendChild(item);
    });

    const items = document.querySelectorAll('.project-item');
    let windowHeight = window.innerHeight;
    let totalHeight = items.length * windowHeight;
    let y = 0, targetY = 0, touchStartY = 0;

    window.boundResize = () => { windowHeight = window.innerHeight; totalHeight = items.length * windowHeight; };
    window.boundWheel = (e) => { targetY -= e.deltaY * 1.5; };
    window.boundTouchStart = (e) => { touchStartY = e.touches[0].clientY; };
    window.boundTouchMove = (e) => { const touchY = e.touches[0].clientY; targetY -= (touchStartY - touchY) * 2.5; touchStartY = touchY; };

    window.addEventListener('resize', window.boundResize);
    window.addEventListener('wheel', window.boundWheel);
    window.addEventListener('touchstart', window.boundTouchStart, { passive: true });
    window.addEventListener('touchmove', window.boundTouchMove, { passive: true });

    window.reelTicker = () => {
        y += (targetY - y) * 0.08;
        items.forEach((item, i) => {
            let offset = (i * windowHeight) + y;
            let wrapped = gsap.utils.wrap(-windowHeight, totalHeight - windowHeight, offset);
            gsap.set(item, { y: wrapped });
            let normalized = wrapped / windowHeight;
            gsap.set(item.querySelector('.project-image'), { y: normalized * 20 + "%" });
            const distFromCenter = Math.abs(normalized);
            if (distFromCenter < 0.3) { item.classList.add('is-active'); } else { item.classList.remove('is-active'); }
            gsap.set(item.querySelector('.project-content'), { opacity: 1 - (distFromCenter * 0.6), scale: 1 - (distFromCenter * 0.1) });
        });
    };
    gsap.ticker.add(window.reelTicker);

    gsap.fromTo('.project-counter', { autoAlpha: 0, x: -50 }, { autoAlpha: 1, x: 0, duration: 0.4, ease: 'power4.out', delay: delay });
    gsap.fromTo('.project-image-wrap', { scale: 0.8, filter: 'blur(10px)', autoAlpha: 0 }, { scale: 1, filter: 'blur(0px)', autoAlpha: 1, duration: 1.2, ease: 'power3.out', delay: delay + 0.1 });
    gsap.fromTo(['.project-title', '.project-desc'], { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.1, delay: delay + 0.2 });
};

// --- CONTACT LOGIC ---
window.initContactPage = function (delay = 0) {
    const form = document.getElementById('contact-form');
    const status = document.getElementById('form-status');
    const btn = document.getElementById('submit-btn');

    if (!form) return;

    gsap.to("#contact-form", { opacity: 1, y: 0, duration: 1, ease: "power3.out", delay: delay + 0.5 });
    gsap.fromTo("#contact-title", { x: -50, opacity: 0 }, { x: 0, opacity: 1, duration: 1, ease: "power3.out", delay: delay + 0.2 });
    gsap.fromTo("#contact-sub", { opacity: 0 }, { opacity: 1, duration: 1, ease: "power3.out", delay: delay + 0.4 });

    form.onsubmit = function (e) {
        e.preventDefault();
        gsap.to(btn, { scale: 0.95, duration: 0.1, yoyo: true, repeat: 1 });
        btn.innerText = "ENCRYPTING DATA...";
        btn.classList.add('animate-pulse');
        btn.disabled = true;

        const formData = new FormData(this);
        const object = Object.fromEntries(formData);
        fetch("/api/contact", {
            method: "POST",
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(object)
        })
            .then(res => {
                if (!res.ok) throw new Error("Server transmission error");
                return res.json();
            })
            .then(() => {
                btn.classList.remove('animate-pulse');
                let tl = gsap.timeline();
                tl.to(btn, { opacity: 0, duration: 0.2 })
                    .call(() => {
                        btn.innerText = "TRANSMISSION SUCCESSFUL";
                        btn.style.background = "#2BA648";
                        btn.style.color = "#000";
                        form.reset();
                    })
                    .to(btn, { opacity: 1, duration: 0.4, ease: "power2.out" })
                    .to(status, { opacity: 1, text: "Data received by ENIGMA mainframe.", color: "#2BA648", duration: 0.5 });
            })
            .catch((error) => {
                btn.classList.remove('animate-pulse');
                btn.innerText = "SYSTEM FAILURE - RETRY";
                btn.disabled = false;
                gsap.to(status, { opacity: 1, text: "Transmission failed. Connection lost.", color: "red", duration: 0.5 });
            });
    };
};

// --- FOOTER CRYSTAL 3D SCENE ---
window.cleanupFooterCrystal = function () {
    if (window.footerReqId) {
        cancelAnimationFrame(window.footerReqId);
        window.footerReqId = null;
    }
    if (window.footerScrollTrigger) {
        window.footerScrollTrigger.kill();
        window.footerScrollTrigger = null;
    }
    if (window.footerResizeHandler) {
        window.removeEventListener('resize', window.footerResizeHandler);
        window.footerResizeHandler = null;
    }
    const container = document.getElementById('footer-canvas');
    if (container) container.innerHTML = '';
};

window.initFooterCrystal = function () {
    window.cleanupFooterCrystal();
    const footerContainerEl = document.getElementById('footer-canvas');
    if (!footerContainerEl || typeof THREE === 'undefined') return;

    // Safety: if container is not laid out yet (0 size), retry in 100ms
    if (footerContainerEl.offsetWidth === 0 || footerContainerEl.offsetHeight === 0) {
        setTimeout(window.initFooterCrystal, 100);
        return;
    }

    if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.refresh();
    }

    const footerScene = new THREE.Scene();
    footerScene.fog = new THREE.FogExp2(0x000000, 0.1);

    const footerCamera = new THREE.PerspectiveCamera(75, footerContainerEl.offsetWidth / footerContainerEl.offsetHeight, 0.1, 1000);
    footerCamera.position.set(0, 0, 5);
    const footerRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    footerRenderer.setSize(footerContainerEl.offsetWidth, footerContainerEl.offsetHeight);
    footerRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    footerRenderer.toneMapping = THREE.ReinhardToneMapping;
    footerContainerEl.innerHTML = '';
    footerContainerEl.appendChild(footerRenderer.domElement);

    footerScene.add(new THREE.AmbientLight(0x000000));

    const pointLight = new THREE.PointLight(0x2BA648, 5, 50);
    pointLight.position.set(0, 0, 0);
    footerScene.add(pointLight);

    const rimLight = new THREE.DirectionalLight(0x185D28, 4);
    rimLight.position.set(5, 5, 5);
    footerScene.add(rimLight);

    const crystalGroup = new THREE.Group();
    footerScene.add(crystalGroup);

    const innerCrystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.2, 0),
        new THREE.MeshStandardMaterial({
            color: 0x2BA648,
            emissive: 0x0F3918,
            emissiveIntensity: 1,
            roughness: 0.1,
            metalness: 0.8
        })
    );
    crystalGroup.add(innerCrystal);

    const outerCage = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.6, 0),
        new THREE.MeshStandardMaterial({
            color: 0xffffff,
            wireframe: true,
            transparent: true,
            opacity: 0.25
        })
    );
    crystalGroup.add(outerCage);

    const particlesGeo = new THREE.BufferGeometry();
    const posArray = new Float32Array(800 * 3);
    for (let i = 0; i < 800 * 3; i++) posArray[i] = (Math.random() - 0.5) * 12;
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    const particles = new THREE.Points(
        particlesGeo,
        new THREE.PointsMaterial({ size: 0.015, color: 0x2BA648, transparent: true, opacity: 0.6 })
    );
    crystalGroup.add(particles);

    const footerMouse = { x: 0, y: 0 };
    const footerEl = document.querySelector('footer');
    if (footerEl) {
        footerEl.addEventListener('mousemove', (e) => {
            footerMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
            footerMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
        });
    }

    const footerContentContainer = document.querySelector('.footer-container');
    let scrollProgress = 0;

    if (typeof ScrollTrigger !== 'undefined' && typeof gsap !== 'undefined' && footerContentContainer) {
        gsap.set(footerContentContainer, { yPercent: -50 });
        const trigger = ScrollTrigger.create({
            trigger: footerEl || 'footer',
            start: 'top bottom',
            end: 'bottom bottom',
            scrub: true,
            onUpdate: (self) => {
                scrollProgress = self.progress;
                gsap.set(footerContentContainer, { yPercent: -50 * (1 - scrollProgress) });
            },
            onRefresh: (self) => {
                scrollProgress = self.progress;
                gsap.set(footerContentContainer, { yPercent: -50 * (1 - scrollProgress) });
            }
        });
        window.footerScrollTrigger = trigger;
        if (trigger.progress !== undefined) {
            scrollProgress = trigger.progress;
            gsap.set(footerContentContainer, { yPercent: -50 * (1 - scrollProgress) });
        }
    }

    const resizeHandler = () => {
        if (!document.getElementById('footer-canvas')) return;
        footerCamera.aspect = footerContainerEl.offsetWidth / footerContainerEl.offsetHeight;
        footerCamera.updateProjectionMatrix();
        footerRenderer.setSize(footerContainerEl.offsetWidth, footerContainerEl.offsetHeight);
    };
    window.footerResizeHandler = resizeHandler;
    window.addEventListener('resize', resizeHandler);

    function animateFooter() {
        if (!document.getElementById('footer-canvas')) {
            window.cleanupFooterCrystal();
            return;
        }
        window.footerReqId = requestAnimationFrame(animateFooter);
        const time = performance.now() * 0.001;

        innerCrystal.rotation.y += 0.01;
        innerCrystal.rotation.x += 0.005;
        outerCage.rotation.y -= 0.005;
        outerCage.rotation.z += 0.002;
        particles.rotation.y += 0.001;

        const scale = 1 + Math.sin(time * 2) * 0.05;
        innerCrystal.scale.set(scale, scale, scale);

        const targetZ = -5 + (scrollProgress * 5);
        crystalGroup.position.z += (targetZ - crystalGroup.position.z) * 0.05;
        crystalGroup.rotation.x += (footerMouse.y * 0.2 - crystalGroup.rotation.x) * 0.05;
        crystalGroup.rotation.y += (footerMouse.x * 0.2 - crystalGroup.rotation.y) * 0.05;

        footerRenderer.render(footerScene, footerCamera);
    }
    animateFooter();
};

// --- TEAM 3D FOOTER (DODECAHEDRON + TORUS SYSTEM) ---
window.cleanupTeamFooter = function () {
    if (window.teamFooterReqId) {
        cancelAnimationFrame(window.teamFooterReqId);
        window.teamFooterReqId = null;
    }
    if (window.teamFooterScrollTrigger) {
        window.teamFooterScrollTrigger.kill();
        window.teamFooterScrollTrigger = null;
    }
};

window.initTeamLenis = function() {
    if (typeof Lenis === 'undefined') return;
    if (window.teamLenis) {
        if (window.teamLenisTicker) gsap.ticker.remove(window.teamLenisTicker);
        window.teamLenis.destroy();
        window.teamLenis = null;
    }
    window.teamLenis = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        direction: 'vertical',
        gestureDirection: 'vertical',
        smooth: true,
        mouseMultiplier: 0.95,
        smoothTouch: false,
        touchMultiplier: 1.5,
        infinite: false
    });
    if (typeof ScrollTrigger !== 'undefined') {
        window.teamLenis.on('scroll', ScrollTrigger.update);
    }
    window.teamLenisTicker = (time) => { window.teamLenis.raf(time * 1000); };
    gsap.ticker.add(window.teamLenisTicker);
    gsap.ticker.lagSmoothing(0);
};

window.cleanupTeamLenis = function() {
    if (window.teamLenisTicker) {
        gsap.ticker.remove(window.teamLenisTicker);
        window.teamLenisTicker = null;
    }
    if (window.teamLenis) {
        window.teamLenis.destroy();
        window.teamLenis = null;
    }
};

window.initTeamFooter = function () {
    window.cleanupTeamFooter();
    const footerContainerEl = document.getElementById('footer-canvas');
    if (!footerContainerEl || typeof THREE === 'undefined') return;

    // Safety: if container is not laid out yet (0 size), retry in 100ms
    if (footerContainerEl.offsetWidth === 0 || footerContainerEl.offsetHeight === 0) {
        setTimeout(window.initTeamFooter, 100);
        return;
    }

    if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.refresh();
    }

    const footerScene = new THREE.Scene();
    footerScene.fog = new THREE.FogExp2(0x000000, 0.1);

    const footerCamera = new THREE.PerspectiveCamera(75, footerContainerEl.offsetWidth / footerContainerEl.offsetHeight, 0.1, 1000);
    footerCamera.position.set(0, 0, 5);
    const footerRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    footerRenderer.setSize(footerContainerEl.offsetWidth, footerContainerEl.offsetHeight);
    footerRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    footerRenderer.toneMapping = THREE.ReinhardToneMapping;
    footerContainerEl.innerHTML = '';
    footerContainerEl.appendChild(footerRenderer.domElement);

    footerScene.add(new THREE.AmbientLight(0x000000));

    const pointLight = new THREE.PointLight(0x2BA648, 6, 50);
    pointLight.position.set(0, 0, 0);
    footerScene.add(pointLight);

    const rimLight = new THREE.DirectionalLight(0x185D28, 4);
    rimLight.position.set(5, 5, 5);
    footerScene.add(rimLight);

    const teamFooterGroup = new THREE.Group();
    footerScene.add(teamFooterGroup);

    // Inner Dodecahedron (glowing cyber core)
    const innerGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const innerMat = new THREE.MeshStandardMaterial({
        color: 0x2BA648,
        emissive: 0x0A2B12,
        emissiveIntensity: 1.2,
        roughness: 0.1,
        metalness: 0.9
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    teamFooterGroup.add(innerMesh);

    // Outer Cage Dodecahedron
    const outerGeo = new THREE.DodecahedronGeometry(1.35, 0);
    const outerMat = new THREE.MeshStandardMaterial({
        color: 0x2BA648,
        wireframe: true,
        transparent: true,
        opacity: 0.3
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    teamFooterGroup.add(outerMesh);

    // Orbiting Torus Ring
    const torusGeo = new THREE.TorusGeometry(1.8, 0.02, 8, 64);
    const torusMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.25
    });
    const torusMesh = new THREE.Mesh(torusGeo, torusMat);
    torusMesh.rotation.x = Math.PI / 3;
    teamFooterGroup.add(torusMesh);

    // Floating Particles
    const particlesGeo = new THREE.BufferGeometry();
    const posArray = new Float32Array(600 * 3);
    for (let i = 0; i < 600 * 3; i++) posArray[i] = (Math.random() - 0.5) * 12;
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    const particles = new THREE.Points(
        particlesGeo,
        new THREE.PointsMaterial({ size: 0.015, color: 0x2BA648, transparent: true, opacity: 0.5 })
    );
    teamFooterGroup.add(particles);

    const footerMouse = { x: 0, y: 0 };
    const footerEl = document.querySelector('footer');
    if (footerEl) {
        footerEl.addEventListener('mousemove', (e) => {
            footerMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
            footerMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
        });
    }

    let modelBaseZ = -5;
    const footerContainer = document.querySelector(".footer-container");
    if (footerContainer && typeof gsap !== 'undefined') {
        gsap.set(footerContainer, { yPercent: -50 });

        const trigger = ScrollTrigger.create({
            trigger: footerEl,
            start: "top bottom",
            end: "bottom bottom",
            scrub: true,
            onUpdate: (self) => {
                const progress = self.progress;
                const yValue = -50 * (1 - progress);
                gsap.set(footerContainer, { yPercent: yValue });
                modelBaseZ = -5 + (progress * 5);
            },
            onRefresh: (self) => {
                const progress = self.progress;
                const yValue = -50 * (1 - progress);
                gsap.set(footerContainer, { yPercent: yValue });
                modelBaseZ = -5 + (progress * 5);
            }
        });
        window.teamFooterScrollTrigger = trigger;
        if (trigger.progress !== undefined) {
            const progress = trigger.progress;
            const yValue = -50 * (1 - progress);
            gsap.set(footerContainer, { yPercent: yValue });
            modelBaseZ = -5 + (progress * 5);
        }
    }

    const resizeHandler = () => {
        if (!document.getElementById('footer-canvas')) return;
        footerCamera.aspect = footerContainerEl.offsetWidth / footerContainerEl.offsetHeight;
        footerCamera.updateProjectionMatrix();
        footerRenderer.setSize(footerContainerEl.offsetWidth, footerContainerEl.offsetHeight);
    };
    window.addEventListener('resize', resizeHandler);

    function animateTeamFooter() {
        if (!document.getElementById('footer-canvas')) {
            window.cleanupTeamFooter();
            window.removeEventListener('resize', resizeHandler);
            return;
        }
        window.teamFooterReqId = requestAnimationFrame(animateTeamFooter);
        const time = performance.now() * 0.001;

        innerMesh.rotation.y += 0.01;
        innerMesh.rotation.x += 0.005;
        outerMesh.rotation.y -= 0.005;
        outerMesh.rotation.z += 0.002;
        torusMesh.rotation.z += 0.008;
        particles.rotation.y += 0.001;

        const scale = 1 + Math.sin(time * 2) * 0.05;
        innerMesh.scale.set(scale, scale, scale);

        teamFooterGroup.position.z += (modelBaseZ - teamFooterGroup.position.z) * 0.05;
        teamFooterGroup.rotation.x += (footerMouse.y * 0.2 - teamFooterGroup.rotation.x) * 0.05;
        teamFooterGroup.rotation.y += (footerMouse.x * 0.2 - teamFooterGroup.rotation.y) * 0.05;

        footerRenderer.render(footerScene, footerCamera);
    }
    animateTeamFooter();
};

// --- BRUTALIST EVENTS JS ENGINE ---
const brutalEventsData = [
    { id: '01', title: "DevTalk 2026", date: "JAN 24-25, 2026", img: "events-assets/DevTalk2026.webp", status: "CLOSED", desc: "We are excited to announce our upcoming Dev Talk, jointly organised by CSE Society, VSSUT, Burla and Enigma, Web and Coding cell of VSSUT, Burla, where real-world development meets real experiences. From building at scale to navigating the tech ecosystem, this session brings perspectives shaped by practice, not theory.\n\nJoin us as our speakers share insights, journeys, and lessons that matter to anyone serious about technology and growth.\n\nDate: 24th - 25th January, 2026\nVenue: E-learning center, VSSUT Burla\n\nRegistrations starting soon!!", link: "https://devtalk.enigmavssut.in/", closed: true },
    { id: '02', title: "Algowars", date: "JAN 17, 2026", img: "events-assets/Algowars.webp", status: "CLOSED", desc: "Beneath a silent sky, two challengers face each other in stillness. One problem lies between them, sharp and unforgiving. Each choice cuts deep, each line written shifts fate. When the answer is found, one rises forward while the other fades. Only resolve endures.\n\nEvent Details\nDate: 17th January 2026\nTime: 3:00 - 5:00 p.m.\nVenue: E-learning centre\n\nStep into the challenge and prove your skill where discipline and clarity define victory.", link: null, closed: true },
    { id: '03', title: "Scribe Sigil", date: "JAN 18, 2026", img: "events-assets/Scribe sigil.webp", status: "CLOSED", desc: "Tokyo never sleeps, and neither do its secrets!\nEvery shadow hides a cipher.\nEvery sound hums with a clue.\nEvery frame, page, and pixel dares you to look closer.\n\nThis isn\u2019t a race; it\u2019s a game.\n\nDecode the unseen, hear what silence hides, and read what the ink lingers to say, because Tokyo is testing you.\n\nEvent details\nDate - 18th January, 2026\nTime - 10:00 a.m. - 1:00 p.m.\nVenue - E-learning center\n\nWelcome to the hunt!", link: null, closed: true },
    { id: '04', title: "Codebid", date: "JAN 16, 2026", img: "events-assets/Codebid.webp", status: "CLOSED", desc: "Under the flickering neon haze of Tokyo\u2019s midnight skyline, there is an arena where logic shines brighter than Kinka and Kobana and victories are forged over bids and bytes.\n\nStep into the glow to build your dominion or vanish in Tokyo\u2019s endless dark.\n\nEvent details\nDate - 16th January, 2026\nTime - 2:00 - 5:00 p.m.\nVenue - E-learning centre\n\nThe arena calls, will your logic cut through?", link: null, closed: true },
    { id: '05', title: "Hack The Bot", date: "JAN 17, 2026", img: "events-assets/Hack the Bot.webp", status: "CLOSED", desc: "Neon rain drips through a sleepless city. Beneath the concrete and cables, something ancient and artificial is awake, holding a truth that could rewrite everything. This is not a game of speed, but of choice. Every word you type shapes the path you walk. By the time the sun rises, the city will no longer be the same.\n\nEvent details\nDate \u2014 17th January 2026\nTime \u2014 10 am \u2013 12 pm\nVenue \u2014 E-learning Centre\n\nFollow what calls you beyond control. Discover what waits in the dark.", link: null, closed: true },
    { id: '06', title: "Intra-Club Hackathon", date: "JAN 2026", img: "events-assets/intrahack.webp", status: "CLOSED", desc: "A 5-6 hour coding marathon where innovators from our club collaborated to build impactful projects. It fosters teamwork, creativity, and cross-domain learning.", link: null, closed: true },
    { id: '07', title: "8 Bit Prompt", date: "NOV 22, 2025", img: "events-assets/8bitprompt.webp", status: "CLOSED", desc: "At *8 Bit Prompt*, creativity meets technology as young minds step into a world where ideas become creations. Through the power of prompting, participants will think, imagine, and build, discovering how the right words can transform simple thoughts into something extraordinary. Every prompt opens a new level, every idea sparks innovation, and every creator begins with a single thought.", link: null, closed: true }
];

const EVENT_ARCHIVE_PAGE_SIZE = 6;

function extractEventYear(dateStr) {
    if (!dateStr) return 'OTHER';
    const match = String(dateStr).match(/\b(19|20)\d{2}\b/);
    return match ? match[0] : 'OTHER';
}

function escapeEventHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function filterArchivedEvents(events, yearFilter, searchQuery) {
    const safeEvents = Array.isArray(events) ? events : [];
    const activeYear = (yearFilter || 'ALL').toUpperCase();
    const q = (searchQuery || '').trim().toLowerCase();

    return safeEvents.filter((ev) => {
        if (activeYear !== 'ALL' && extractEventYear(ev.date) !== activeYear) {
            return false;
        }
        if (!q) return true;
        const haystack = [ev.id, ev.title, ev.date, ev.status, ev.desc]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        return haystack.includes(q);
    });
}

window._eventArchiveHelpers = {
    PAGE_SIZE: EVENT_ARCHIVE_PAGE_SIZE,
    extractEventYear,
    escapeEventHtml,
    filterArchivedEvents
};


// --- EVENTS 3D COMPUTER TERMINAL MODEL ---
function ensureGLTFLoader() {
    return new Promise((resolve) => {
        if (typeof THREE !== 'undefined' && typeof THREE.GLTFLoader !== 'undefined') {
            return resolve(true);
        }
        const script = document.createElement('script');
        script.src = 'js/GLTFLoader.js';
        script.onload = () => resolve(true);
        script.onerror = () => {
            console.error('Failed to load GLTFLoader.js');
            resolve(false);
        };
        document.head.appendChild(script);
    });
}

window.initEventsTerminalModel = async function () {
    window.cleanupEventsTerminalModel();

    const footerContainerEl = document.getElementById('footer-canvas');
    if (!footerContainerEl || typeof THREE === 'undefined') return;

    // Safety: if container is not laid out yet (0 size), retry in 100ms
    if (footerContainerEl.offsetWidth === 0 || footerContainerEl.offsetHeight === 0) {
        setTimeout(window.initEventsTerminalModel, 100);
        return;
    }

    await ensureGLTFLoader();
    if (typeof THREE.GLTFLoader === 'undefined') return;

    if (!document.getElementById('footer-canvas')) return;

    if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.refresh();
    }

    const width = footerContainerEl.offsetWidth || window.innerWidth;
    const height = footerContainerEl.offsetHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000000, 0.08);
    window.eventsTerminalScene = scene;

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    camera.position.set(0, 0, 6.0);
    window.eventsTerminalCamera = camera;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ReinhardToneMapping;
    footerContainerEl.innerHTML = '';
    footerContainerEl.appendChild(renderer.domElement);
    window.eventsTerminalRenderer = renderer;

    // Rich studio & cyber lighting for the terminal in the footer
    const ambientLight = new THREE.AmbientLight(0xffffff, 2.0);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 3.0);
    dirLight.position.set(5, 8, 6);
    scene.add(dirLight);

    const greenFill = new THREE.PointLight(0x2BA648, 6.0, 30);
    greenFill.position.set(0, 0, 2);
    scene.add(greenFill);

    const rimLight = new THREE.DirectionalLight(0x185D28, 3.5);
    rimLight.position.set(-6, 4, -4);
    scene.add(rimLight);

    // Green cyber particle field
    const particlesGeo = new THREE.BufferGeometry();
    const posArray = new Float32Array(500 * 3);
    for (let i = 0; i < 500 * 3; i++) posArray[i] = (Math.random() - 0.5) * 14;
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    const particles = new THREE.Points(
        particlesGeo,
        new THREE.PointsMaterial({ size: 0.018, color: 0x2BA648, transparent: true, opacity: 0.55 })
    );
    scene.add(particles);
    window.eventsTerminalParticles = particles;

    const terminalGroup = new THREE.Group();
    scene.add(terminalGroup);
    window.eventsTerminalGroup = terminalGroup;

    const loader = new THREE.GLTFLoader();
    loader.load('events-assets/computer_terminal.glb', (gltf) => {
        if (!window.eventsTerminalScene) return;
        const model = gltf.scene;

        // Auto center bounding box
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        model.position.x -= center.x;
        model.position.y -= center.y;
        model.position.z -= center.z;

        const maxDim = Math.max(size.x, size.y, size.z);
        // Prominent responsive scale tailored for footer
        const targetScale = (window.innerWidth < 768 ? 3.0 : 4.4) / maxDim;
        terminalGroup.scale.set(targetScale, targetScale, targetScale);

        // Angled perspective so CRT monitor and keys glow towards viewer
        terminalGroup.rotation.y = -0.32;
        terminalGroup.rotation.x = 0.16;
        terminalGroup.position.y = -0.2;

        terminalGroup.add(model);

        if (typeof gsap !== 'undefined') {
            gsap.from(terminalGroup.scale, {
                x: 0.001, y: 0.001, z: 0.001,
                duration: 1.4,
                ease: 'power3.out'
            });
            gsap.from(terminalGroup.rotation, {
                y: -Math.PI * 0.7,
                duration: 1.6,
                ease: 'power3.out'
            });
        }
    }, undefined, (err) => {
        console.error('Failed to load computer_terminal.glb:', err);
    });

    // Interactive mouse rotation tracking
    let targetRotX = 0.16;
    let targetRotY = -0.32;
    let currentRotX = 0.16;
    let currentRotY = -0.32;
    let modelBaseZ = -3.5;

    const footerEl = document.querySelector('footer');
    window.eventsTerminalMouseMove = (e) => {
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = (e.clientY / window.innerHeight) * 2 - 1;
        targetRotY = -0.32 + nx * 0.45;
        targetRotX = 0.16 + ny * 0.25;
    };
    window.addEventListener('mousemove', window.eventsTerminalMouseMove);

    // Scroll parallax with GSAP ScrollTrigger for footer expansion
    const footerContainer = document.querySelector(".footer-container");
    if (footerContainer && footerEl && typeof gsap !== 'undefined') {
        gsap.set(footerContainer, { yPercent: -50 });

        const trigger = ScrollTrigger.create({
            trigger: footerEl,
            start: "top bottom",
            end: "bottom bottom",
            scrub: true,
            onUpdate: (self) => {
                const progress = self.progress;
                const yValue = -50 * (1 - progress);
                gsap.set(footerContainer, { yPercent: yValue });
                modelBaseZ = -4.5 + (progress * 4.5); // Zooms forward organically as user reaches footer
            }
        });
        window.eventsTerminalScrollTrigger = trigger;
    }

    // Responsive resize handler
    window.eventsTerminalResize = () => {
        if (!footerContainerEl || !renderer || !camera) return;
        const w = footerContainerEl.offsetWidth || window.innerWidth;
        const h = footerContainerEl.offsetHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    };
    window.addEventListener('resize', window.eventsTerminalResize);

    // Render loop with subtle organic float
    const clock = new THREE.Clock();
    window.eventsTerminalReqId = null;

    function animateTerminal() {
        if (!document.getElementById('footer-canvas')) {
            window.cleanupEventsTerminalModel();
            return;
        }
        window.eventsTerminalReqId = requestAnimationFrame(animateTerminal);
        const time = clock.getElapsedTime();

        currentRotX += (targetRotX - currentRotX) * 0.05;
        currentRotY += (targetRotY - currentRotY) * 0.05;

        if (terminalGroup) {
            terminalGroup.position.z += (modelBaseZ - terminalGroup.position.z) * 0.05;
            terminalGroup.position.y = -0.2 + Math.sin(time * 1.5) * 0.06;
            terminalGroup.rotation.x = currentRotX + Math.sin(time * 1.2) * 0.015;
            terminalGroup.rotation.y = currentRotY;
        }
        if (particles) {
            particles.rotation.y += 0.0008;
        }

        renderer.render(scene, camera);
    }
    animateTerminal();
};

window.cleanupEventsTerminalModel = function () {
    if (window.eventsTerminalReqId) {
        cancelAnimationFrame(window.eventsTerminalReqId);
        window.eventsTerminalReqId = null;
    }
    if (window.eventsTerminalScrollTrigger) {
        window.eventsTerminalScrollTrigger.kill();
        window.eventsTerminalScrollTrigger = null;
    }
    if (window.eventsTerminalMouseMove) {
        window.removeEventListener('mousemove', window.eventsTerminalMouseMove);
        window.eventsTerminalMouseMove = null;
    }
    if (window.eventsTerminalResize) {
        window.removeEventListener('resize', window.eventsTerminalResize);
        window.eventsTerminalResize = null;
    }
    if (window.eventsTerminalRenderer) {
        window.eventsTerminalRenderer.dispose();
        window.eventsTerminalRenderer = null;
    }
    if (window.eventsTerminalScene) {
        window.eventsTerminalScene.traverse((obj) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) {
                    obj.material.forEach(m => m.dispose());
                } else {
                    obj.material.dispose();
                }
            }
        });
        window.eventsTerminalScene = null;
    }
    window.eventsTerminalGroup = null;
    window.eventsTerminalCamera = null;
    window.eventsTerminalParticles = null;
    const container = document.getElementById('footer-canvas');
    if (container) container.innerHTML = '';
};

window.initEventsBrutalist = function () {
    window.cleanupEventsBrutalist();
    document.body.style.overflow = 'auto'; // allow scrolling now

    // Initialize 3D Computer Terminal in Footer
    setTimeout(() => {
        if (window.initEventsTerminalModel) window.initEventsTerminalModel();
    }, 150);

    // 1. Initialize Lenis specific to events if needed
    if (typeof Lenis !== 'undefined') {
        window.eventsLenis = new Lenis({
            duration: 1.2,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            direction: 'vertical',
            gestureDirection: 'vertical',
            smooth: true,
            mouseMultiplier: 1,
            smoothTouch: false,
            touchMultiplier: 2,
        });
        window.eventsLenis.on('scroll', ScrollTrigger.update);
        window.eventsLenisTicker = (time) => { window.eventsLenis.raf(time * 1000); };
        gsap.ticker.add(window.eventsLenisTicker);
    }

    // 2. Data Splitting
    const topEvents = brutalEventsData.slice(0, 3);
    const pastEvents = brutalEventsData.slice(3);

    // 3. Inject Top 3 Highlights
    const highlightContainer = document.getElementById('highlight-events');
    if (highlightContainer) {
        // clear out anything but the snake svg
        const existingBlocks = highlightContainer.querySelectorAll('.highlight-block');
        existingBlocks.forEach(el => el.remove());

        topEvents.forEach((ev, i) => {
            const isEven = i % 2 !== 0; // alternate layout
            const shortDesc = ev.desc.split('\n\n')[0]; // first paragraph only for cards
            const block = document.createElement('div');
            block.className = `highlight-block w-full py-10 md:py-16 md:min-h-[90vh] flex flex-col ${isEven ? 'md:flex-row-reverse' : 'md:flex-row'} items-center justify-center px-4 sm:px-8 md:px-20 relative overflow-hidden gap-6 sm:gap-10 md:gap-16 z-10`;
            block.innerHTML = `
                <div class="h-img-wrap w-full md:w-[45%] h-[30vh] sm:h-[40vh] md:h-[60vh] relative overflow-hidden rounded-[16px] sm:rounded-[20px] md:rounded-[40px] border border-white/10 z-10" data-cursor-hover>
                    <img src="${ev.img}" class="h-img w-full h-[120%] top-[-10%] left-0 absolute object-cover" alt="${ev.title}" loading="lazy">
                    <div class="absolute inset-0 bg-black/20 transition-colors duration-500 hover:bg-transparent"></div>
                </div>
                <div class="h-content-wrap w-full md:w-[45%] flex flex-col justify-center items-center text-center ${isEven ? 'md:items-end md:text-right' : 'md:items-start md:text-left'} z-20">
                    <div class="text-orbitGreen font-syncopate text-[10px] md:text-xs tracking-[0.3em] mb-2 sm:mb-4">${String(i + 1).padStart(2, '0')} // RECORD</div>
                    <h2 class="h-title font-syncopate text-2xl sm:text-4xl md:text-[5vw] font-bold text-white uppercase leading-[0.85] tracking-tighter" style="text-shadow: 0 10px 30px rgba(0,0,0,0.8);">${ev.title}</h2>
                    <div class="h-date text-white/50 font-host text-xs sm:text-sm md:text-lg mt-3 sm:mt-6 tracking-[0.2em] uppercase">${ev.date} / ${ev.status}</div>
                    <p class="h-desc text-white/80 font-host text-xs sm:text-sm md:text-xl mt-3 sm:mt-6 max-w-lg leading-relaxed">${shortDesc}</p>
                    <button class="h-btn mt-5 sm:mt-8 px-5 py-3 sm:px-6 sm:py-4 md:px-8 border border-white/20 text-white font-syncopate text-[10px] md:text-xs tracking-[0.2em] relative overflow-hidden group hover:border-orbitGreen active:border-orbitGreen" onclick="window.openDetailViewStatic(${i})">
                        <span class="relative z-10 group-hover:text-black transition-colors duration-300">ENTER</span>
                        <div class="absolute inset-0 bg-orbitGreen translate-y-[100%] group-hover:translate-y-0 group-active:translate-y-0 transition-transform duration-300 ease-in-out"></div>
                    </button>
                </div>
            `;
            highlightContainer.appendChild(block);
        });
    }

    // 4. Inject Past Events Archive Menu (Searchable, Filterable, Paginated)
    const archiveSection = document.getElementById('past-events-section');
    const archiveList = document.getElementById('event-archive-list');
    const archiveFilters = document.getElementById('event-archive-filters');
    const archiveSearchInput = document.getElementById('event-archive-search-input');
    const archiveSearchClear = document.getElementById('event-archive-search-clear');
    const archiveCountEl = document.getElementById('event-archive-count');
    const archivePaginationEl = document.getElementById('event-archive-pagination');

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clampVal = (v, min, max) => Math.max(min, Math.min(max, v));
    const archiveDampedEase = (t) => {
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        return 1 - Math.exp(-5.5 * t) * Math.cos(2.5 * Math.PI * t) * (1 - t);
    };

    const archiveState = {
        year: 'ALL',
        query: '',
        visibleCount: EVENT_ARCHIVE_PAGE_SIZE
    };

    // Hover Preview Portal Controller (matches blog archive behavior)
    let eventPortal = null;
    const portalEl = document.getElementById('event-archive-preview-portal');
    const portalImg = document.getElementById('event-portal-img');
    const portalMeta = document.getElementById('event-portal-meta');

    if (portalEl && typeof gsap !== 'undefined' && !prefersReducedMotion) {
        const pxTo = gsap.quickTo(portalEl, 'x', { duration: 0.42, ease: 'power3.out' });
        const pyTo = gsap.quickTo(portalEl, 'y', { duration: 0.42, ease: 'power3.out' });
        const pRotTo = gsap.quickTo(portalEl, 'rotation', { duration: 0.5, ease: 'power3.out' });
        let lastPointerX = 0;

        eventPortal = {
            show(ev, e) {
                if (!ev || window.innerWidth <= 1024) return;
                if (!ev.img) {
                    if (portalImg) portalImg.removeAttribute('src');
                    this.hide();
                    return;
                }
                if (portalImg) portalImg.src = ev.img;
                if (portalMeta) portalMeta.textContent = `${extractEventYear(ev.date)} // ${ev.status || 'ARCHIVED'}`;
                lastPointerX = e.clientX;
                pxTo(e.clientX + 26);
                pyTo(e.clientY - 88);
                gsap.to(portalEl, { opacity: 1, scale: 1, duration: 0.35, ease: 'expo.out', overwrite: 'auto' });
            },
            move(e) {
                if (window.innerWidth <= 1024) return;
                const vx = e.clientX - lastPointerX;
                lastPointerX = e.clientX;
                pxTo(e.clientX + 26);
                pyTo(e.clientY - 88);
                pRotTo(clampVal(vx * 0.45, -10, 10));
            },
            hide() {
                pRotTo(0);
                gsap.to(portalEl, { opacity: 0, scale: 0.84, duration: 0.25, ease: 'power2.in', overwrite: 'auto' });
            }
        };
    }
    window._eventArchivePortal = eventPortal;

    function moveEventFilterPill(activeBtn, immediate = false) {
        if (!archiveFilters || !activeBtn) return;
        let pill = archiveFilters.querySelector('.event-filter-active-pill');
        if (!pill) {
            pill = document.createElement('div');
            pill.className = 'event-filter-active-pill';
            pill.setAttribute('aria-hidden', 'true');
            archiveFilters.prepend(pill);
        }
        const props = {
            x: activeBtn.offsetLeft,
            y: activeBtn.offsetTop,
            width: activeBtn.offsetWidth,
            height: activeBtn.offsetHeight
        };
        if (typeof gsap === 'undefined' || immediate || prefersReducedMotion) {
            if (typeof gsap !== 'undefined') {
                gsap.set(pill, props);
            } else {
                pill.style.transform = `translate3d(${props.x}px, ${props.y}px, 0)`;
                pill.style.width = `${props.width}px`;
                pill.style.height = `${props.height}px`;
            }
        } else {
            gsap.to(pill, { ...props, duration: 0.52, ease: archiveDampedEase });
        }
    }

    function refreshAfterArchiveChange() {
        if (window.eventsLenis && typeof window.eventsLenis.resize === 'function') {
            window.eventsLenis.resize();
        }
        if (typeof ScrollTrigger !== 'undefined') {
            requestAnimationFrame(() => ScrollTrigger.refresh());
        }
    }

    function buildEventArchiveRow(ev, displayIdx) {
        const shortDesc = (ev.desc || '').split('\n\n')[0].replace(/\*/g, '');
        const yearLabel = extractEventYear(ev.date);
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'event-archive-row';
        row.dataset.eventId = ev.id;
        row.setAttribute('aria-label', `Open details for ${ev.title}`);
        row.setAttribute('data-cursor-hover', '');
        row.innerHTML = `
            <div class="event-row-meta">
                <span class="event-row-num">${escapeEventHtml(String(displayIdx + 1).padStart(2, '0'))}</span>
                <span class="event-row-date">${escapeEventHtml(ev.date)}</span>
            </div>
            <div class="event-row-info">
                <div class="event-row-badges">
                    <span class="event-row-status-pill">${escapeEventHtml(ev.status || 'ARCHIVED')}</span>
                    <span class="event-row-year-tag">${escapeEventHtml(yearLabel)}</span>
                </div>
                <h3 class="event-row-title">${escapeEventHtml(ev.title)}</h3>
                <p class="event-row-summary">${escapeEventHtml(shortDesc)}</p>
            </div>
            <div class="event-row-visual">
                <div class="event-row-thumb-box">
                    <img src="${escapeEventHtml(ev.img)}" alt="${escapeEventHtml(ev.title)}" class="event-row-thumb-img" loading="lazy">
                </div>
                <span class="event-row-arrow-btn" aria-hidden="true">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"/>
                    </svg>
                </span>
            </div>
        `;

        row.addEventListener('click', () => {
            if (eventPortal) eventPortal.hide();
            window.openDetailViewById(ev.id);
        });

        const arrowBtn = row.querySelector('.event-row-arrow-btn');
        const axTo = (arrowBtn && typeof gsap !== 'undefined' && !prefersReducedMotion)
            ? gsap.quickTo(arrowBtn, 'x', { duration: 0.35, ease: 'power3.out' })
            : null;
        const ayTo = (arrowBtn && typeof gsap !== 'undefined' && !prefersReducedMotion)
            ? gsap.quickTo(arrowBtn, 'y', { duration: 0.35, ease: 'power3.out' })
            : null;

        row.addEventListener('pointerenter', (e) => {
            if (eventPortal) eventPortal.show(ev, e);
        });
        row.addEventListener('pointermove', (e) => {
            const rect = row.getBoundingClientRect();
            row.style.setProperty('--rmx', `${e.clientX - rect.left}px`);
            row.style.setProperty('--rmy', `${e.clientY - rect.top}px`);
            if (eventPortal) eventPortal.move(e);
            if (arrowBtn && axTo && ayTo) {
                const ar = arrowBtn.getBoundingClientRect();
                const dx = e.clientX - (ar.left + ar.width * 0.5);
                const dy = e.clientY - (ar.top + ar.height * 0.5);
                axTo(clampVal(dx * 0.12, -8, 8));
                ayTo(clampVal(dy * 0.12, -8, 8));
            }
        });
        row.addEventListener('pointerleave', () => {
            if (eventPortal) eventPortal.hide();
            if (axTo && ayTo) { axTo(0); ayTo(0); }
        });

        return row;
    }

    function renderEventArchive(animateRows = false) {
        if (!archiveList) return;
        if (eventPortal) eventPortal.hide();
        const filtered = filterArchivedEvents(pastEvents, archiveState.year, archiveState.query);
        const total = filtered.length;
        const visibleItems = filtered.slice(0, archiveState.visibleCount);

        archiveList.innerHTML = '';

        if (total === 0) {
            const hasFilters = archiveState.year !== 'ALL' || archiveState.query.trim().length > 0;
            const emptyDiv = document.createElement('div');
            emptyDiv.className = 'event-archive-empty';
            const msg = pastEvents.length === 0
                ? 'NO PAST EVENTS ARCHIVED YET'
                : `NO EVENTS MATCH CRITERIA [ YEAR: ${archiveState.year}${archiveState.query.trim() ? ` // QUERY: "${archiveState.query.trim()}"` : ''} ]`;
            const msgEl = document.createElement('p');
            msgEl.className = 'event-archive-empty-text';
            msgEl.textContent = msg;
            emptyDiv.appendChild(msgEl);

            if (hasFilters) {
                const resetBtn = document.createElement('button');
                resetBtn.type = 'button';
                resetBtn.className = 'event-archive-page-btn secondary';
                resetBtn.textContent = 'CLEAR FILTERS';
                resetBtn.addEventListener('click', () => {
                    archiveState.year = 'ALL';
                    archiveState.query = '';
                    archiveState.visibleCount = EVENT_ARCHIVE_PAGE_SIZE;
                    if (archiveSearchInput) archiveSearchInput.value = '';
                    if (archiveSearchClear) archiveSearchClear.style.display = 'none';
                    if (archiveFilters) {
                        archiveFilters.querySelectorAll('.event-filter-btn').forEach((b) => {
                            b.classList.toggle('active', b.dataset.year === 'ALL');
                        });
                        const allBtn = archiveFilters.querySelector('.event-filter-btn[data-year="ALL"]');
                        if (allBtn) moveEventFilterPill(allBtn, false);
                    }
                    renderEventArchive(true);
                });
                emptyDiv.appendChild(resetBtn);
            }
            archiveList.appendChild(emptyDiv);
        } else {
            const frag = document.createDocumentFragment();
            visibleItems.forEach((ev, idx) => {
                frag.appendChild(buildEventArchiveRow(ev, idx));
            });
            archiveList.appendChild(frag);

            if (animateRows && typeof gsap !== 'undefined' && !prefersReducedMotion) {
                gsap.fromTo(
                    archiveList.querySelectorAll('.event-archive-row'),
                    { opacity: 0, y: 18 },
                    { opacity: 1, y: 0, duration: 0.42, stagger: 0.04, ease: 'power3.out', clearProps: 'transform' }
                );
            }
        }

        if (archiveCountEl) {
            if (pastEvents.length === 0) {
                archiveCountEl.textContent = '';
            } else {
                archiveCountEl.textContent = `SHOWING ${visibleItems.length} OF ${total} ARCHIVED ${total === 1 ? 'EVENT' : 'EVENTS'}`;
            }
        }

        if (archivePaginationEl) {
            archivePaginationEl.innerHTML = '';
            const remaining = total - visibleItems.length;
            if (remaining > 0) {
                const nextBatch = Math.min(remaining, EVENT_ARCHIVE_PAGE_SIZE);
                const moreBtn = document.createElement('button');
                moreBtn.type = 'button';
                moreBtn.id = 'event-archive-show-more';
                moreBtn.className = 'event-archive-page-btn';
                moreBtn.textContent = `SHOW MORE (+${nextBatch})`;
                moreBtn.addEventListener('click', () => {
                    archiveState.visibleCount += EVENT_ARCHIVE_PAGE_SIZE;
                    renderEventArchive(false);
                });
                archivePaginationEl.appendChild(moreBtn);
            }
            if (total > EVENT_ARCHIVE_PAGE_SIZE && visibleItems.length > EVENT_ARCHIVE_PAGE_SIZE) {
                const lessBtn = document.createElement('button');
                lessBtn.type = 'button';
                lessBtn.id = 'event-archive-show-less';
                lessBtn.className = 'event-archive-page-btn secondary';
                lessBtn.textContent = 'SHOW LESS';
                lessBtn.addEventListener('click', () => {
                    archiveState.visibleCount = EVENT_ARCHIVE_PAGE_SIZE;
                    renderEventArchive(true);
                    if (archiveSection) {
                        if (window.eventsLenis && typeof window.eventsLenis.scrollTo === 'function') {
                            window.eventsLenis.scrollTo(archiveSection, { immediate: prefersReducedMotion });
                        } else {
                            archiveSection.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
                        }
                    }
                });
                archivePaginationEl.appendChild(lessBtn);
            }
        }

        refreshAfterArchiveChange();
    }

    if (archiveFilters) {
        const yearSet = new Set();
        pastEvents.forEach((ev) => yearSet.add(extractEventYear(ev.date)));
        const sortedYears = Array.from(yearSet).sort((a, b) => {
            if (a === 'OTHER') return 1;
            if (b === 'OTHER') return -1;
            return b.localeCompare(a);
        });
        const years = ['ALL', ...sortedYears];
        archiveFilters.innerHTML = `<div class="event-filter-active-pill" aria-hidden="true"></div>` +
            years.map((yr) => {
                const label = yr === 'ALL' ? 'All' : yr;
                const active = archiveState.year === yr ? 'active' : '';
                return `<button type="button" class="event-filter-btn ${active}" data-year="${escapeEventHtml(yr)}">${escapeEventHtml(label)}</button>`;
            }).join('');

        archiveFilters.querySelectorAll('.event-filter-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const year = btn.dataset.year;
                if (archiveState.year === year) return;
                archiveState.year = year;
                archiveState.visibleCount = EVENT_ARCHIVE_PAGE_SIZE;
                archiveFilters.querySelectorAll('.event-filter-btn').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                moveEventFilterPill(btn, false);
                renderEventArchive(true);
            });
        });

        const initialActiveBtn = archiveFilters.querySelector('.event-filter-btn.active');
        requestAnimationFrame(() => moveEventFilterPill(initialActiveBtn, true));
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                if (!document.body.contains(archiveFilters)) return;
                const currentActive = archiveFilters.querySelector('.event-filter-btn.active');
                if (currentActive) moveEventFilterPill(currentActive, true);
            });
        }
        window._eventArchiveResizeHandler = () => {
            if (!document.body.contains(archiveFilters)) return;
            if (eventPortal && window.innerWidth <= 1024) eventPortal.hide();
            const currentActive = archiveFilters.querySelector('.event-filter-btn.active');
            if (currentActive) moveEventFilterPill(currentActive, true);
        };
        window.addEventListener('resize', window._eventArchiveResizeHandler, { passive: true });
    }

    if (archiveSearchInput) {
        window._eventArchiveSearchInputEl = archiveSearchInput;
        window._eventArchiveSearchInputHandler = (e) => {
            archiveState.query = e.target.value;
            archiveState.visibleCount = EVENT_ARCHIVE_PAGE_SIZE;
            if (archiveSearchClear) archiveSearchClear.style.display = archiveState.query ? 'block' : 'none';
            renderEventArchive(true);
        };
        archiveSearchInput.addEventListener('input', window._eventArchiveSearchInputHandler);
    }

    if (archiveSearchClear) {
        window._eventArchiveSearchClearEl = archiveSearchClear;
        window._eventArchiveSearchClearHandler = () => {
            if (archiveSearchInput) {
                archiveSearchInput.value = '';
                archiveSearchInput.focus();
            }
            archiveState.query = '';
            archiveState.visibleCount = EVENT_ARCHIVE_PAGE_SIZE;
            archiveSearchClear.style.display = 'none';
            renderEventArchive(true);
        };
        archiveSearchClear.addEventListener('click', window._eventArchiveSearchClearHandler);
    }

    renderEventArchive(false);

    // --- ANIMATIONS ---
    if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.refresh();

        // Intro Animation
        const tl = gsap.timeline();
        tl.fromTo('#hero-title-main',
            { y: 100, opacity: 0, scale: 0.9, filter: 'blur(10px)' },
            { y: 0, opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1.5, ease: 'power4.out', delay: 0.2 }
        )
            .fromTo('#hero-sub-text',
                { y: 20, opacity: 0 },
                { y: 0, opacity: 1, duration: 1, ease: 'power3.out' }, '-=1'
            )
            .fromTo('#scroll-indicator',
                { opacity: 0 },
                { opacity: 1, duration: 1 }, '-=0.5'
            );

        // Hero Parallax (triggered after intro)
        gsap.to('.events-hero-parallax-wrap', {
            y: 150, scale: 0.95,
            scrollTrigger: { trigger: '.events-hero-new', start: 'top top', end: 'bottom top', scrub: true }
        });
        gsap.to('#hero-sub-text, #scroll-indicator', {
            y: -75, opacity: 0,
            scrollTrigger: { trigger: '.events-hero-new', start: 'top top', end: 'bottom top', scrub: true }
        });

        // Highlights Scroll Effects
        const blocks = gsap.utils.toArray('.highlight-block');
        blocks.forEach((block, i) => {
            const imgWrap = block.querySelector('.h-img-wrap');
            const img = block.querySelector('.h-img');
            const title = block.querySelector('.h-title');
            const extras = block.querySelectorAll('.h-date, .h-desc, .h-btn');

            // Image parallax mapping (-10% to +10%)
            gsap.to(img, {
                yPercent: 20,
                ease: "none",
                scrollTrigger: { trigger: block, start: "top bottom", end: "bottom top", scrub: true }
            });

            // Scrolldriven Entrance Reveal
            gsap.fromTo(imgWrap,
                { scale: 0.8, opacity: 0, y: 80 },
                {
                    scale: 1, opacity: 1, y: 0,
                    ease: "none",
                    scrollTrigger: { trigger: block, start: "top 95%", end: "center 65%", scrub: 1 }
                }
            );

            gsap.fromTo(title,
                { opacity: 0, x: i % 2 !== 0 ? 80 : -80 },
                {
                    opacity: 1, x: 0,
                    ease: "none",
                    scrollTrigger: { trigger: block, start: "top 85%", end: "center 55%", scrub: 1 }
                }
            );

            gsap.fromTo(extras,
                { opacity: 0, y: 40 },
                {
                    opacity: 1, y: 0, stagger: 0.1,
                    ease: "none",
                    scrollTrigger: { trigger: block, start: "top 75%", end: "center 45%", scrub: 1 }
                }
            );
        });

        // Laser Beam Drawing Anim
        const laserWrap = document.getElementById('laser-wrapper');
        if (laserWrap) {
            gsap.to(laserWrap, {
                clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)',
                ease: 'none',
                scrollTrigger: {
                    trigger: '#highlight-events',
                    start: 'top center',
                    end: 'bottom bottom',
                    scrub: 0.5
                }
            });
        }

        // Subtle velocity-coupled skew across the archive menu (matches blog archive)
        if (archiveSection && archiveList && !prefersReducedMotion) {
            const archiveSkewSetter = gsap.quickTo(archiveList, 'skewY', { duration: 0.45, ease: 'power3.out' });
            ScrollTrigger.create({
                trigger: '#past-events-section',
                start: 'top bottom',
                end: 'bottom top',
                onUpdate: (self) => {
                    const skew = clampVal(self.getVelocity() / -950, -2.6, 2.6);
                    archiveSkewSetter(skew);
                }
            });
        }
    }

    window.openDetailViewStatic = function (index) {
        const data = brutalEventsData[index];
        if (data) openDetailView(data, null);
    };
    window.openDetailViewById = function (id) {
        const data = brutalEventsData.find((ev) => ev.id === id);
        if (data) openDetailView(data, null);
    };
    // 8. Detail View Logic
    const detailView = document.getElementById('dossier-detail');
    const btnCloseDetail = document.getElementById('btn-close-detail');
    const detailImg = document.getElementById('detail-img-node');
    const detailTitle = document.getElementById('detail-title-node');
    const detailDate = document.getElementById('detail-date-node');
    const detailDesc = document.getElementById('detail-desc-node');

    function openDetailView(data, originCard) {
        if (window.eventsLenis) window.eventsLenis.stop();
        document.body.style.overflow = 'hidden';

        // Push a history state so mobile back button closes modal
        window._detailModalOpen = true;
        history.pushState({ modal: 'detail' }, '');

        detailImg.src = data.img;
        detailTitle.innerText = data.title;
        detailDate.innerText = data.date;
        detailDesc.innerText = data.desc;
        detailTitle.classList.remove('scrambled');

        // Update register button based on event status
        const registerBtn = document.getElementById('detail-register-btn');
        if (registerBtn) {
            const newBtn = registerBtn.cloneNode(true);
            registerBtn.parentNode.replaceChild(newBtn, registerBtn);
            if (data.closed) {
                if (data.link) {
                    newBtn.innerText = 'VISIT SITE';
                    newBtn.style.borderColor = '';
                    newBtn.style.color = '';
                    newBtn.style.cursor = 'pointer';
                    newBtn.onclick = () => window.open(data.link, '_blank');
                } else {
                    newBtn.innerText = 'REGISTRATION CLOSED';
                    newBtn.style.borderColor = 'rgba(255,255,255,0.15)';
                    newBtn.style.color = 'rgba(255,255,255,0.4)';
                    newBtn.style.cursor = 'not-allowed';
                    newBtn.onclick = (e) => {
                        e.preventDefault();
                        gsap.to(newBtn, { x: -5, duration: 0.05, yoyo: true, repeat: 5, ease: 'power2.inOut', onComplete: () => gsap.set(newBtn, { x: 0 }) });
                    };
                }
            } else if (data.link) {
                newBtn.innerText = 'REGISTER NOW';
                newBtn.style.borderColor = '';
                newBtn.style.color = '';
                newBtn.style.cursor = 'pointer';
                newBtn.onclick = () => window.open(data.link, '_blank');
            }
        }

        gsap.set(detailView, { opacity: 0, pointerEvents: 'auto' });
        gsap.set(detailImg, { scale: 1.2, filter: 'grayscale(100%)' });
        gsap.set('.detail-content > *', { y: 30, opacity: 0 });

        const tl = gsap.timeline();
        tl.to(detailView, { opacity: 1, duration: 0.4, ease: "power2.inOut" })
            .to(detailImg, { scale: 1, filter: 'grayscale(0%)', duration: 1, ease: "expo.out" }, "-=0.2")
            .to('.detail-content > *', { y: 0, opacity: 1, duration: 0.8, stagger: 0.1, ease: "expo.out" }, "-=0.8")
            .call(() => { if (typeof scrambleText === 'function') scrambleText(detailTitle); }, null, "-=0.6");
    }

    // Shared close function for detail modal
    function closeDetailView() {
        if (!window._detailModalOpen) return;
        window._detailModalOpen = false;

        const tl = gsap.timeline({
            onComplete: () => {
                gsap.set(detailView, { pointerEvents: 'none' });
                document.body.style.overflow = '';
                if (window.eventsLenis) window.eventsLenis.start();
                // Trigger the 3D scene reset (legacy)
                if (window.tvResetScene) window.tvResetScene();
            }
        });

        tl.to('.detail-content > *', { y: -20, opacity: 0, duration: 0.3, stagger: -0.05, ease: "power2.in" })
            .to(detailImg, { scale: 1.1, filter: 'grayscale(100%)', duration: 0.4, ease: "power2.inOut" }, 0)
            .to(detailView, { opacity: 0, duration: 0.4, ease: "power2.inOut" }, 0.2);
    }

    if (btnCloseDetail) {
        btnCloseDetail.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (window._detailModalOpen) {
                // closeDetailView will set the flag to false
                closeDetailView();
                // Pop the history state we pushed when opening
                history.back();
            }
        });
    }

    // Handle browser back button to close modals
    window._eventsPopstateHandler = function (e) {
        if (window._detailModalOpen) {
            closeDetailView();
            // Prevent default navigation — the popstate already consumed the history entry
            return;
        }
        if (window._calendarModalOpen) {
            const calendarModal = document.getElementById('cyber-calendar-modal');
            if (calendarModal) {
                calendarModal.classList.remove('active');
                if (window.eventsLenis) window.eventsLenis.start();
                document.body.style.overflow = '';
            }
            window._calendarModalOpen = false;
            return;
        }
    };
    window.addEventListener('popstate', window._eventsPopstateHandler);

    // 9. Calendar Logic
    const btnOpenCalendar = document.getElementById('btn-open-calendar');
    const btnCloseCalendar = document.getElementById('btn-close-calendar');
    const calendarModal = document.getElementById('cyber-calendar-modal');

    if (btnOpenCalendar && btnCloseCalendar && calendarModal) {
        btnOpenCalendar.addEventListener('click', () => {
            calendarModal.classList.add('active');
            if (window.eventsLenis) window.eventsLenis.stop();
            document.body.style.overflow = 'hidden';
            window._calendarModalOpen = true;
            history.pushState({ modal: 'calendar' }, '');
            renderCalendar(currentDate);
        });

        function closeCalendarModal() {
            calendarModal.classList.remove('active');
            if (window.eventsLenis) window.eventsLenis.start();
            document.body.style.overflow = '';
            window._calendarModalOpen = false;
        }

        btnCloseCalendar.addEventListener('click', () => {
            if (window._calendarModalOpen) {
                window._calendarModalOpen = false;
                history.back();
            }
            closeCalendarModal();
        });

        // Close on background click
        calendarModal.addEventListener('click', (e) => {
            if (e.target === calendarModal) {
                if (window._calendarModalOpen) {
                    window._calendarModalOpen = false;
                    history.back();
                }
                closeCalendarModal();
            }
        });
    }

    // Calendar Generation
    const calGrid = document.getElementById('cal-grid');
    const calMonthYear = document.getElementById('cal-month-year');
    const calPrev = document.getElementById('cal-prev');
    const calNext = document.getElementById('cal-next');

    // Dates for events to highlight
    const eventDates = brutalEventsData.map(ev => new Date(ev.date));
    let currentDate = new Date(2026, 0, 1); // January 2026

    function renderCalendar(date) {
        if (!calGrid || !calMonthYear) return;

        const year = date.getFullYear();
        const month = date.getMonth();

        const monthNames = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
        calMonthYear.innerText = `${monthNames[month]} ${year}`;

        calGrid.innerHTML = '';

        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        // Empty slots
        for (let i = 0; i < firstDay; i++) {
            calGrid.insertAdjacentHTML('beforeend', `<div class="cal-day empty"></div>`);
        }

        // Days
        for (let i = 1; i <= daysInMonth; i++) {
            const currentDayDate = new Date(year, month, i);
            const eventDataObj = brutalEventsData.find(ed => {
                const edDate = new Date(ed.date);
                return edDate.getFullYear() === year && edDate.getMonth() === month && edDate.getDate() === i;
            });
            const hasEvent = !!eventDataObj;
            const dataIndex = brutalEventsData.indexOf(eventDataObj);

            const className = hasEvent ? 'cal-day has-event' : 'cal-day';
            const clickEvent = hasEvent ? `onclick="window.openDetailViewForCal(${dataIndex})"` : '';
            calGrid.insertAdjacentHTML('beforeend', `<div class="${className}" ${clickEvent} data-cursor-hover>${i}</div>`);
        }

    }

    // Expose openDetailView to global scope so inline onclick can access it
    window.openDetailViewForCal = function (index) {
        const calendarModal = document.getElementById('cyber-calendar-modal');
        if (calendarModal) {
            calendarModal.classList.remove('active');
        }
        setTimeout(() => {
            const data = brutalEventsData[index];
            if (data) {
                // mock origin card for the visual flow
                const mockObj = document.createElement('div');
                openDetailView(data, mockObj);
            }
        }, 400); // Wait for modal to close
    };

    if (calPrev && calNext) {
        calPrev.addEventListener('click', () => {
            currentDate.setMonth(currentDate.getMonth() - 1);
            renderCalendar(currentDate);
        });

        calNext.addEventListener('click', () => {
            currentDate.setMonth(currentDate.getMonth() + 1);
            renderCalendar(currentDate);
        });
    }
};

window.cleanupEventsBrutalist = function () {
    // Clean up popstate handler for modal back button
    if (window._eventsPopstateHandler) {
        window.removeEventListener('popstate', window._eventsPopstateHandler);
        window._eventsPopstateHandler = null;
    }
    window._detailModalOpen = false;
    window._calendarModalOpen = false;

    if (window.eventsLenisTicker) { gsap.ticker.remove(window.eventsLenisTicker); window.eventsLenisTicker = null; }
    if (window.eventsLenis) { window.eventsLenis.destroy(); window.eventsLenis = null; }
    if (window.marqueeTl) { window.marqueeTl.kill(); window.marqueeTl = null; }

    if (window.introReqId) { cancelAnimationFrame(window.introReqId); window.introReqId = null; }
    if (window.introMouseMove) { document.removeEventListener('mousemove', window.introMouseMove); window.introMouseMove = null; }
    if (window.introResize) { window.removeEventListener('resize', window.introResize); window.introResize = null; }
    if (window._eventArchiveResizeHandler) { window.removeEventListener('resize', window._eventArchiveResizeHandler); window._eventArchiveResizeHandler = null; }
    if (window._eventArchiveSearchInputEl && window._eventArchiveSearchInputHandler) {
        window._eventArchiveSearchInputEl.removeEventListener('input', window._eventArchiveSearchInputHandler);
    }
    window._eventArchiveSearchInputEl = null;
    window._eventArchiveSearchInputHandler = null;
    if (window._eventArchiveSearchClearEl && window._eventArchiveSearchClearHandler) {
        window._eventArchiveSearchClearEl.removeEventListener('click', window._eventArchiveSearchClearHandler);
    }
    window._eventArchiveSearchClearEl = null;
    window._eventArchiveSearchClearHandler = null;
    if (window._eventArchivePortal) { window._eventArchivePortal.hide(); window._eventArchivePortal = null; }
    if (window.cleanupEventsTerminalModel) window.cleanupEventsTerminalModel();

    // Clear scramblers
    document.querySelectorAll('.decode-text').forEach(el => {
        if (el.scrambleInterval) clearInterval(el.scrambleInterval);
        el.classList.remove('scrambled');
    });

    if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.getAll().forEach(t => {
            if (t.vars.trigger) {
                const tr = t.vars.trigger;
                if (typeof tr === 'string') {
                    if (tr.includes('events') || tr.includes('highlight') || tr.includes('past')) t.kill();
                } else if (tr.classList && (tr.classList.contains('highlight-block') || tr.classList.contains('events-hero-new'))) {
                    t.kill();
                } else if (tr.id && tr.id.includes('events')) {
                    t.kill();
                }
            }
        });
    }

    document.body.style.overflow = '';
};

// --- BARBA CORE ---
window.initBarba = function () {
    if (window.barbaInitialized) return;
    if (typeof barba === 'undefined' || !document.querySelector('[data-barba="wrapper"]')) return;
    window.barbaInitialized = true;

    if (typeof ScrollTrigger !== 'undefined') {
        gsap.registerPlugin(ScrollTrigger);
    }

    barba.init({
        timeout: 5000,
        prevent: ({ el, href }) => {
            if (!el) return false;
            const linkHref = (el.getAttribute('href') || href || '').toLowerCase();
            const currentPath = (window.location.pathname || '').toLowerCase();
            return el.hasAttribute('data-barba-prevent') ||
                   linkHref === '#' ||
                   linkHref.startsWith('#') ||
                   linkHref.includes('blog') ||
                   currentPath.includes('blog');
        },
        transitions: [{
            name: 'fast-panel-wipe',
            leave(data) {
                if (window.closeGlobalMobileMenu) window.closeGlobalMobileMenu();
                const done = this.async();
                gsap.to('.transition-panel', { y: '0%', duration: 0.3, stagger: 0.04, ease: 'power2.inOut', onComplete: done });
            },
            enter(data) {
                if (window.closeGlobalMobileMenu) window.closeGlobalMobileMenu();
                const done = this.async();
                window.scrollTo(0, 0);
                if (window.blogLenis) window.blogLenis.scrollTo(0, { immediate: true });
                if (window.postLenis) window.postLenis.scrollTo(0, { immediate: true });
                if (window.eventsLenis) window.eventsLenis.scrollTo(0, { immediate: true });
                document.body.style.overflow = '';
                document.body.style.overflowY = 'auto';
                document.body.style.touchAction = 'auto';

                if (data.current.container) {
                    data.current.container.style.display = 'none';
                }

                const loader = document.getElementById('loading-screen');
                if (loader) loader.style.display = 'none';

                gsap.to('.transition-panel', {
                    y: '-100%', duration: 0.3, stagger: 0.04, ease: 'power2.inOut', onComplete: () => {
                        gsap.set('.transition-panel', { y: '100%' }); done();
                    }
                });
            }
        }],
        views: [
            {
                namespace: 'projects',
                beforeEnter(data) {
                    document.body.style.overflow = 'hidden';
                    document.body.style.touchAction = 'none';
                    const delay = (data.current && data.current.namespace) ? 0.35 : 0;
                    window.fetchProjects().then(() => window.initProjectReel(delay));
                },
                afterEnter() {
                    window.cleanupFooterCrystal();
                    if (window.cleanupTeamFooter) window.cleanupTeamFooter();
                },
                beforeLeave() {
                    window.cleanupProjectReel();
                    document.body.style.overflow = '';
                    document.body.style.overflowY = 'auto';
                    document.body.style.touchAction = 'auto';
                },
                beforeOnce(data) {
                    document.body.style.overflow = 'hidden';
                    document.body.style.touchAction = 'none';
                    window.fetchProjects().then(() => window.initProjectReel(0));
                },
                afterOnce() {
                    window.cleanupFooterCrystal();
                    if (window.cleanupTeamFooter) window.cleanupTeamFooter();
                }
            },
            {
                namespace: 'team',
                beforeEnter(data) {
                    document.body.style.overflowY = 'auto';
                    document.body.style.touchAction = 'auto';
                    if (window.initTeamLenis) window.initTeamLenis();
                    const delay = (data.current && data.current.namespace) ? 0.35 : 0;
                    window.animateHero(delay);
                    window.fetchTeam().then(() => {
                        window.renderTeam('all', delay + 0.6);
                        window.initFilters();

                        // Let grid paint and images start loading, then refresh ScrollTrigger & init footer
                        setTimeout(() => {
                            if (typeof ScrollTrigger !== 'undefined') {
                                ScrollTrigger.refresh();
                            }
                            if (window.initTeamFooter) window.initTeamFooter();
                        }, 200);
                    });
                },
                afterEnter() {
                },
                beforeLeave() {
                    if (window.cleanupDevCard) window.cleanupDevCard();
                    if (window.cleanupTeamLenis) window.cleanupTeamLenis();
                    if (window.cleanupTeamFooter) window.cleanupTeamFooter();
                },
                beforeOnce(data) {
                    document.body.style.overflowY = 'auto';
                    document.body.style.touchAction = 'auto';
                    if (window.initTeamLenis) window.initTeamLenis();
                    window.animateHero(0);
                    window.fetchTeam().then(() => {
                        window.renderTeam('all', 0.6);
                        window.initFilters();

                        // Let grid paint, then refresh ScrollTrigger & init footer
                        setTimeout(() => {
                            if (typeof ScrollTrigger !== 'undefined') {
                                ScrollTrigger.refresh();
                            }
                            if (window.initTeamFooter) window.initTeamFooter();
                        }, 200);
                    });
                },
                afterOnce() {
                }
            },
            {
                namespace: 'contact',
                beforeEnter(data) {
                    document.body.style.overflowY = 'auto';
                    document.body.style.touchAction = 'auto';
                    const delay = (data.current && data.current.namespace) ? 0.35 : 0;
                    window.initContactPage(delay);
                },
                afterEnter() {
                    if (window.initExpandingFooter) window.initExpandingFooter();
                },
                beforeLeave() {
                    if (window.cleanupExpandingFooter) window.cleanupExpandingFooter();
                },
                beforeOnce(data) {
                    document.body.style.overflowY = 'auto';
                    document.body.style.touchAction = 'auto';
                    window.initContactPage(0);
                },
                afterOnce() {
                    if (window.initExpandingFooter) window.initExpandingFooter();
                }
            },
            {
                namespace: 'events',
                beforeEnter(data) {
                    document.body.style.overflowY = 'auto';
                    document.body.style.touchAction = 'auto';
                    window.initEventsBrutalist();
                },
                afterEnter() {
                    if (typeof ScrollTrigger !== 'undefined') {
                        Promise.all(Array.from(document.images).filter(i => !i.complete).map(i => new Promise(r => { i.onload = i.onerror = r; }))).then(() => {
                            ScrollTrigger.refresh();
                        });
                    }
                    if (window.initEventsTerminalModel) {
                        setTimeout(() => {
                            window.initEventsTerminalModel();
                        }, 150);
                    }
                },
                beforeLeave() {
                    window.cleanupEventsBrutalist();
                    if (window.cleanupEventsTerminalModel) window.cleanupEventsTerminalModel();
                },
                beforeOnce(data) {
                    document.body.style.overflowY = 'auto';
                    document.body.style.touchAction = 'auto';
                    window.initEventsBrutalist();
                },
                afterOnce() {
                    if (typeof ScrollTrigger !== 'undefined') {
                        Promise.all(Array.from(document.images).filter(i => !i.complete).map(i => new Promise(r => { i.onload = i.onerror = r; }))).then(() => {
                            ScrollTrigger.refresh();
                        });
                    }
                    if (window.initEventsTerminalModel) {
                        setTimeout(() => {
                            window.initEventsTerminalModel();
                        }, 150);
                    }
                }
            },
            {
                namespace: 'blog',
                beforeEnter(data) {
                    document.body.style.overflowY = 'auto';
                    document.body.style.touchAction = 'auto';
                    if (window.initBlogPage) window.initBlogPage();
                },
                afterEnter() {
                    if (window.initFooterCrystal) {
                        setTimeout(() => window.initFooterCrystal(), 120);
                    }
                },
                beforeLeave() {
                    if (window.cleanupBlogPage) window.cleanupBlogPage();
                    if (window.cleanupBlogLenis) window.cleanupBlogLenis();
                    if (window.cleanupBlogFlowCanvas) window.cleanupBlogFlowCanvas();
                    if (window.cleanupFooterCrystal) window.cleanupFooterCrystal();
                },
                beforeOnce(data) {
                    document.body.style.overflowY = 'auto';
                    document.body.style.touchAction = 'auto';
                    if (window.initBlogPage) window.initBlogPage();
                },
                afterOnce() {
                    if (window.initFooterCrystal) {
                        setTimeout(() => window.initFooterCrystal(), 120);
                    }
                }
            },
            {
                namespace: 'blog-post',
                beforeEnter(data) {
                    document.body.style.overflowY = 'auto';
                    document.body.style.touchAction = 'auto';
                    if (window.initBlogPostPage) window.initBlogPostPage();
                },
                afterEnter() {
                    if (window.initFooterCrystal) {
                        setTimeout(() => window.initFooterCrystal(), 120);
                    }
                },
                beforeLeave() {
                    if (window.cleanupBlogPostPage) window.cleanupBlogPostPage();
                    if (window.cleanupPostLenis) window.cleanupPostLenis();
                    if (window.cleanupFooterCrystal) window.cleanupFooterCrystal();
                },
                beforeOnce(data) {
                    document.body.style.overflowY = 'auto';
                    document.body.style.touchAction = 'auto';
                    if (window.initBlogPostPage) window.initBlogPostPage();
                },
                afterOnce() {
                    if (window.initFooterCrystal) {
                        setTimeout(() => window.initFooterCrystal(), 120);
                    }
                }
            }
        ]
    });
};

// --- UNIFIED GLOBAL MOBILE MENU ---
window.initGlobalMobileMenu = function () {
    // Inject master mobile menu styles to ensure consistent, glitch-free presentation across all pages & Barba transitions
    if (!document.getElementById('enigma-mobile-menu-styles')) {
        var menuStyle = document.createElement('style');
        menuStyle.id = 'enigma-mobile-menu-styles';
        menuStyle.textContent = `
            :root {
                --clip-origin: calc(100% - 46px) 46px;
            }
            nav {
                position: fixed !important;
                top: 0 !important;
                left: 0 !important;
                width: 100% !important;
                z-index: 3500 !important;
                background: transparent !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                border-bottom: none !important;
            }
            @media (max-width: 768px) {
                nav {
                    padding: 1.5rem !important;
                    display: flex !important;
                    flex-direction: row !important;
                    justify-content: space-between !important;
                    align-items: center !important;
                }
                .nav-items { display: none !important; }
                .hamburger { display: flex !important; }
            }
            .hamburger {
                display: none;
                position: relative;
                width: 44px;
                height: 44px;
                justify-content: center;
                align-items: center;
                cursor: pointer;
                z-index: 3600;
                touch-action: manipulation;
                -webkit-tap-highlight-color: transparent;
                user-select: none;
                -webkit-user-select: none;
                background: transparent;
                border: none;
                outline: none;
                padding: 0;
            }
            .hamburger-lines {
                width: 24px;
                height: 14px;
                position: relative;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                pointer-events: none;
            }
            .hamburger-lines span {
                display: block;
                width: 100%;
                height: 2px;
                background-color: #ffffff;
                border-radius: 2px;
                transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease, background-color 0.3s ease;
                transform-origin: center;
                will-change: transform, opacity;
            }
            .hamburger.active .hamburger-lines span:nth-child(1) {
                transform: translateY(6px) rotate(45deg);
                background-color: #2BA648;
            }
            .hamburger.active .hamburger-lines span:nth-child(2) {
                opacity: 0;
                transform: scaleX(0);
            }
            .hamburger.active .hamburger-lines span:nth-child(3) {
                transform: translateY(-6px) rotate(-45deg);
                background-color: #2BA648;
            }
            .mobile-menu-close {
                display: none !important;
            }
            .mobile-menu {
                position: fixed !important;
                inset: 0 !important;
                width: 100vw !important;
                width: 100% !important;
                height: 100vh !important;
                height: 100dvh !important;
                background: #080808 !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                display: flex !important;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                gap: 2.25rem;
                z-index: 3000 !important;
                clip-path: circle(0% at var(--clip-origin, calc(100% - 46px) 46px));
                -webkit-clip-path: circle(0% at var(--clip-origin, calc(100% - 46px) 46px));
                visibility: hidden;
                pointer-events: none;
                overscroll-behavior: contain;
                touch-action: none;
                -webkit-backface-visibility: hidden;
                backface-visibility: hidden;
                transform: translate3d(0, 0, 0);
                -webkit-transform: translate3d(0, 0, 0);
                will-change: clip-path;
                transition: clip-path 0.4s cubic-bezier(0.16, 1, 0.3, 1), 
                            -webkit-clip-path 0.4s cubic-bezier(0.16, 1, 0.3, 1), 
                            visibility 0s linear 0.4s;
            }
            .mobile-menu.active {
                clip-path: circle(150% at var(--clip-origin, calc(100% - 46px) 46px));
                -webkit-clip-path: circle(150% at var(--clip-origin, calc(100% - 46px) 46px));
                visibility: visible;
                pointer-events: auto;
                transition: clip-path 0.45s cubic-bezier(0.16, 1, 0.3, 1), 
                            -webkit-clip-path 0.45s cubic-bezier(0.16, 1, 0.3, 1), 
                            visibility 0s linear 0s;
            }
            .mobile-menu a {
                font-size: clamp(1.8rem, 6vw, 2.4rem);
                font-family: 'Syncopate', sans-serif;
                font-weight: 700;
                color: rgba(255, 255, 255, 0.7);
                text-decoration: none;
                text-transform: uppercase;
                letter-spacing: 0.1em;
                opacity: 0;
                transform: translateY(20px);
                transition: opacity 0.2s ease, transform 0.2s ease, color 0.3s ease, text-shadow 0.3s ease;
                touch-action: manipulation;
                -webkit-tap-highlight-color: transparent;
            }
            .mobile-menu.active a {
                opacity: 1;
                transform: translateY(0);
                transition: opacity 0.35s cubic-bezier(0.16, 1, 0.3, 1), 
                            transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), 
                            color 0.3s ease, 
                            text-shadow 0.3s ease;
            }
            .mobile-menu.active a:nth-of-type(1) { transition-delay: 0.08s; }
            .mobile-menu.active a:nth-of-type(2) { transition-delay: 0.13s; }
            .mobile-menu.active a:nth-of-type(3) { transition-delay: 0.18s; }
            .mobile-menu.active a:nth-of-type(4) { transition-delay: 0.23s; }
            .mobile-menu.active a:nth-of-type(5) { transition-delay: 0.28s; }
            .mobile-menu a:hover,
            .mobile-menu a:active {
                color: #2BA648;
                text-shadow: 0 0 20px rgba(43, 166, 72, 0.6), 0 0 40px rgba(43, 166, 72, 0.3);
                transform: scale(1.05);
            }
        `;
        document.head.appendChild(menuStyle);
    }

    if (window._mobileMenuInitialized) return;
    window._mobileMenuInitialized = true;

    var _prevOverflow = '';

    function updateClipOrigin(burgerEl) {
        if (!burgerEl) burgerEl = document.querySelector('.hamburger, #hamburger');
        if (!burgerEl) return;
        var rect = burgerEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            var x = Math.round(rect.left + rect.width / 2) + 'px';
            var y = Math.round(rect.top + rect.height / 2) + 'px';
            document.documentElement.style.setProperty('--clip-origin', x + ' ' + y);
        }
    }

    function closeAllMenus() {
        var menus = document.querySelectorAll('.mobile-menu, #mobile-menu');
        var burgers = document.querySelectorAll('.hamburger, #hamburger');
        menus.forEach(function (m) { m.classList.remove('active'); });
        burgers.forEach(function (h) { h.classList.remove('active'); });
        document.body.style.overflow = _prevOverflow;
    }

    function toggleMenu(sourceBtn) {
        var anyActive = false;
        var menus = document.querySelectorAll('.mobile-menu, #mobile-menu');
        var burgers = document.querySelectorAll('.hamburger, #hamburger');
        menus.forEach(function (m) {
            if (m.classList.contains('active')) anyActive = true;
        });

        if (anyActive) {
            closeAllMenus();
        } else {
            updateClipOrigin(sourceBtn);
            _prevOverflow = document.body.style.overflow || '';
            menus.forEach(function (m) { m.classList.add('active'); });
            burgers.forEach(function (h) { h.classList.add('active'); });
            document.body.style.overflow = 'hidden';
        }
    }

    window.closeGlobalMobileMenu = closeAllMenus;
    window.toggleGlobalMobileMenu = toggleMenu;

    document.addEventListener('click', function (e) {
        var hamburgerBtn = e.target.closest('.hamburger, #hamburger');
        var closeBtn = e.target.closest('.mobile-menu-close, #mobile-menu-close');
        var menuLink = e.target.closest('.mobile-menu a');
        var navLogo = e.target.closest('nav .logo a');

        if (hamburgerBtn) {
            e.preventDefault();
            e.stopPropagation();
            toggleMenu(hamburgerBtn);
        } else if (closeBtn) {
            e.preventDefault();
            e.stopPropagation();
            closeAllMenus();
        } else if (menuLink || navLogo) {
            closeAllMenus();
        }
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            closeAllMenus();
        }
    });

    window.addEventListener('resize', function () {
        updateClipOrigin();
    }, { passive: true });
};

function onDomReady() {
    const loader = document.getElementById('loading-screen');
    if (loader) { gsap.to(loader, { opacity: 0, duration: 0.5, delay: 0.2, onComplete: () => loader.style.display = 'none' }); }
    window.initGlobalMobileMenu();
    window.initBarba();
}

if (document.readyState === 'complete' || document.readyState === 'interactive') {
    onDomReady();
} else {
    document.addEventListener('DOMContentLoaded', onDomReady);
}

// --- EXPANDING 3D FOOTER LOGIC ---
window.footerExpandingReqId = null;
window.footerExpandingMouse = { x: 0, y: 0 };

window.initExpandingFooter = function () {
    const container = document.getElementById("footer-canvas");
    const footerElement = document.querySelector("footer");

    if (!container || !footerElement || typeof THREE === 'undefined' || typeof gsap === 'undefined') return;

    window.cleanupExpandingFooter(); // ensure clean state

    const scene = new THREE.Scene();
    window.footerExpandingScene = scene;

    const camera = new THREE.PerspectiveCamera(50, container.offsetWidth / container.offsetHeight, 0.1, 1000);
    camera.position.set(0, 0, 3);
    window.footerExpandingCamera = camera;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(container.offsetWidth, container.offsetHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);
    window.footerExpandingRenderer = renderer;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 2);
    directionalLight.position.set(1, 1, 2);
    scene.add(directionalLight);

    const mouseHandler = (e) => {
        window.footerExpandingMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
        window.footerExpandingMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener("mousemove", mouseHandler);
    window.footerExpandingMouseHandler = mouseHandler;

    const geometry = new THREE.TorusKnotGeometry(0.6, 0.2, 100, 16);
    const material = new THREE.MeshNormalMaterial({ wireframe: true });
    const model = new THREE.Mesh(geometry, material);
    scene.add(model);

    let modelBaseRotationX = 0.5;
    let modelBaseZ = -1;

    const footerContainer = document.querySelector(".footer-container");
    gsap.set(footerContainer, { yPercent: -50 });

    const trigger = ScrollTrigger.create({
        trigger: footerElement,
        start: "top bottom",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
            const progress = self.progress;
            const yValue = -50 * (1 - progress);
            gsap.set(footerContainer, { yPercent: yValue });
            modelBaseZ = -5 + (progress * 5);
            modelBaseRotationX = 0.5 + (progress * 0.5);
        }
    });
    window.footerExpandingScrollTrigger = trigger;

    function animate() {
        window.footerExpandingReqId = requestAnimationFrame(animate);

        const targetRotationY = window.footerExpandingMouse.x * 0.5;
        const targetRotationX = (-window.footerExpandingMouse.y * 0.5) + modelBaseRotationX;

        model.rotation.y += (targetRotationY - model.rotation.y) * 0.05;
        model.rotation.x += (targetRotationX - model.rotation.x) * 0.05;
        model.position.z += (modelBaseZ - model.position.z) * 0.05;

        renderer.render(scene, camera);
    }
    animate();

    const resizeHandler = () => {
        if (!container) return;
        camera.aspect = container.offsetWidth / container.offsetHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.offsetWidth, container.offsetHeight);
    };
    window.addEventListener("resize", resizeHandler);
    window.footerExpandingResizeHandler = resizeHandler;
};

window.cleanupExpandingFooter = function () {
    if (window.footerExpandingReqId) {
        cancelAnimationFrame(window.footerExpandingReqId);
        window.footerExpandingReqId = null;
    }
    if (window.footerExpandingScrollTrigger) {
        window.footerExpandingScrollTrigger.kill();
        window.footerExpandingScrollTrigger = null;
    }
    if (window.footerExpandingMouseHandler) {
        window.removeEventListener('mousemove', window.footerExpandingMouseHandler);
        window.footerExpandingMouseHandler = null;
    }
    if (window.footerExpandingResizeHandler) {
        window.removeEventListener('resize', window.footerExpandingResizeHandler);
        window.footerExpandingResizeHandler = null;
    }
    if (window.footerExpandingRenderer) {
        window.footerExpandingRenderer.dispose();
        const container = document.getElementById("footer-canvas");
        if (container) container.innerHTML = '';
        window.footerExpandingRenderer = null;
    }
    if (window.footerExpandingScene) {
        window.footerExpandingScene.clear();
        window.footerExpandingScene = null;
    }
};
