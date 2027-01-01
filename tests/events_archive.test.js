const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadEventsHelpers() {
    const commonPath = path.join(__dirname, '..', 'public', 'js', 'common.js');
    const source = fs.readFileSync(commonPath, 'utf8');

    const startMarker = 'const brutalEventsData = [';
    const endMarker = 'window._eventArchiveHelpers = {';
    const startIdx = source.indexOf(startMarker);
    const endIdx = source.indexOf(endMarker);
    assert.ok(startIdx !== -1 && endIdx !== -1, 'Could not locate event archive helpers in public/js/common.js');

    const blockEnd = source.indexOf('};', endIdx) + 2;
    const snippet = source.slice(startIdx, blockEnd);

    const sandbox = { window: {} };
    vm.createContext(sandbox);
    vm.runInContext(`${snippet}\nthis.brutalEventsData = brutalEventsData;`, sandbox);

    return {
        brutalEventsData: sandbox.brutalEventsData,
        helpers: sandbox.window._eventArchiveHelpers,
        source
    };
}

function createMockElement(tag, id = '') {
    const listeners = new Map();
    const classes = new Set();
    const attrs = new Map();
    const el = {
        tagName: tag.toUpperCase(),
        id,
        textContent: '',
        innerHTML: '',
        value: '',
        type: '',
        src: '',
        dataset: {},
        style: {
            props: {},
            setProperty(k, v) { this.props[k] = v; },
            getPropertyValue(k) { return this.props[k] || ''; }
        },
        children: [],
        offsetLeft: 0,
        offsetTop: 0,
        offsetWidth: 80,
        offsetHeight: 36,
        classList: {
            add(...names) { names.forEach((n) => classes.add(n)); el.className = Array.from(classes).join(' '); },
            remove(...names) { names.forEach((n) => classes.delete(n)); el.className = Array.from(classes).join(' '); },
            contains(name) { return classes.has(name); },
            toggle(name, force) {
                const shouldAdd = force !== undefined ? !!force : !classes.has(name);
                if (shouldAdd) classes.add(name);
                else classes.delete(name);
                el.className = Array.from(classes).join(' ');
                return shouldAdd;
            }
        },
        setAttribute(k, v) {
            attrs.set(k, String(v));
            if (k === 'class') {
                classes.clear();
                String(v).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
                el.className = String(v);
            }
        },
        getAttribute(k) { return attrs.get(k) || null; },
        removeAttribute(k) {
            attrs.delete(k);
            if (k === 'src') el.src = '';
        },
        appendChild(child) {
            if (child && child._isFragment) {
                child.children.forEach((c) => el.children.push(c));
                child.children = [];
            } else {
                el.children.push(child);
            }
            return child;
        },
        prepend(child) { el.children.unshift(child); return child; },
        remove() {},
        focus() {},
        scrollIntoView(opts) { el._lastScrollIntoView = opts; },
        cloneNode() { return createMockElement(tag, id); },
        parentNode: { replaceChild() {} },
        getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 40 }; },
        addEventListener(type, fn) {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(fn);
        },
        removeEventListener(type, fn) {
            const list = listeners.get(type);
            if (!list) return;
            const idx = list.indexOf(fn);
            if (idx !== -1) list.splice(idx, 1);
        },
        dispatch(type, event = {}) {
            const list = listeners.get(type) || [];
            list.slice().forEach((fn) => fn({ target: el, preventDefault() {}, stopPropagation() {}, ...event }));
        },
        _listenerCount(type) {
            return (listeners.get(type) || []).length;
        },
        querySelector(sel) {
            if (sel === '.event-filter-active-pill') return el.children.find((c) => c.classList && c.classList.contains('event-filter-active-pill')) || null;
            if (sel === '.event-filter-btn.active') return el.children.find((c) => c.classList && c.classList.contains('event-filter-btn') && c.classList.contains('active')) || null;
            if (sel === '.event-filter-btn[data-year="ALL"]') return el.children.find((c) => c.dataset && c.dataset.year === 'ALL') || null;
            if (sel === '.event-row-arrow-btn') return el._arrowBtn || null;
            return null;
        },
        querySelectorAll(sel) {
            if (sel === '.event-filter-btn') return el.children.filter((c) => c.classList && c.classList.contains('event-filter-btn'));
            if (sel === '.event-archive-row') return el.children.filter((c) => c.classList && c.classList.contains('event-archive-row'));
            if (sel === '.highlight-block') return [];
            return [];
        }
    };

    Object.defineProperty(el, 'className', {
        get() { return Array.from(classes).join(' '); },
        set(val) {
            classes.clear();
            String(val || '').split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
        }
    });

    Object.defineProperty(el, '_innerHTMLRaw', { value: '', writable: true });
    const origDesc = Object.getOwnPropertyDescriptor(el, 'innerHTML');
    Object.defineProperty(el, 'innerHTML', {
        get() { return el._innerHTMLRaw; },
        set(val) {
            el._innerHTMLRaw = String(val);
            el.children = [];
            if (id === 'event-archive-filters') {
                const pill = createMockElement('div');
                pill.classList.add('event-filter-active-pill');
                el.children.push(pill);
                const btnRegex = /<button[^>]*data-year="([^"]+)"[^>]*class="([^"]*)"|<button[^>]*class="([^"]*)"[^>]*data-year="([^"]+)"/g;
                let m;
                while ((m = btnRegex.exec(el._innerHTMLRaw)) !== null) {
                    const yr = m[1] || m[4];
                    const cls = m[2] || m[3] || '';
                    const b = createMockElement('button');
                    b.dataset.year = yr;
                    b.setAttribute('class', cls);
                    el.children.push(b);
                }
            }
            if (el.classList && el.classList.contains('event-archive-row')) {
                el._arrowBtn = createMockElement('span');
            }
        }
    });
    void origDesc;

    return el;
}

function runRuntimeSimulation(source, overrideEvents) {
    const elements = new Map();
    const register = (tag, id) => {
        const el = createMockElement(tag, id);
        elements.set(id, el);
        return el;
    };

    const highlight = register('section', 'highlight-events');
    const archiveSection = register('section', 'past-events-section');
    const archiveList = register('div', 'event-archive-list');
    const archiveFilters = register('div', 'event-archive-filters');
    const archiveSearchInput = register('input', 'event-archive-search-input');
    const archiveSearchClear = register('button', 'event-archive-search-clear');
    const archiveCount = register('div', 'event-archive-count');
    const archivePagination = register('div', 'event-archive-pagination');
    const portalEl = register('div', 'event-archive-preview-portal');
    const portalImg = register('img', 'event-portal-img');
    const portalMeta = register('span', 'event-portal-meta');
    register('div', 'dossier-detail');
    register('button', 'btn-close-detail');
    register('img', 'detail-img-node');
    register('h2', 'detail-title-node');
    register('div', 'detail-date-node');
    register('p', 'detail-desc-node');
    register('button', 'detail-register-btn');
    register('button', 'btn-open-calendar');
    register('button', 'btn-close-calendar');
    register('div', 'cyber-calendar-modal');
    register('div', 'cal-grid');
    register('h3', 'cal-month-year');
    register('button', 'cal-prev');
    register('button', 'cal-next');
    void highlight;

    let detached = false;
    let resolveFonts;
    const fontsReadyPromise = new Promise((r) => { resolveFonts = r; });

    const windowListeners = new Map();
    const lenisScrollCalls = [];
    const gsapCalls = [];
    const scrollTriggers = [];

    const mockGsap = {
        ticker: { add() {}, remove() {} },
        set(target, props) { gsapCalls.push({ fn: 'set', target, props }); },
        to(target, props) { gsapCalls.push({ fn: 'to', target, props }); },
        fromTo(target, from, to) { gsapCalls.push({ fn: 'fromTo', target, from, to }); },
        timeline() {
            const chain = {
                fromTo() { return chain; },
                to() { return chain; },
                call() { return chain; }
            };
            return chain;
        },
        quickTo() { return () => {}; },
        utils: { toArray() { return []; } },
        registerPlugin() {}
    };

    const mockScrollTrigger = {
        refresh() {},
        getAll() { return scrollTriggers; },
        create(vars) {
            const st = { vars, killed: false, kill() { this.killed = true; } };
            scrollTriggers.push(st);
            return st;
        }
    };

    class MockLenis {
        on() {}
        raf() {}
        stop() {}
        start() {}
        resize() {}
        destroy() {}
        scrollTo(target, opts) { lenisScrollCalls.push({ target, opts }); }
    }

    const windowObj = {
        innerWidth: 1440,
        innerHeight: 900,
        matchMedia: () => ({ matches: false }),
        addEventListener(type, fn) {
            if (!windowListeners.has(type)) windowListeners.set(type, []);
            windowListeners.get(type).push(fn);
        },
        removeEventListener(type, fn) {
            const list = windowListeners.get(type);
            if (!list) return;
            const idx = list.indexOf(fn);
            if (idx !== -1) list.splice(idx, 1);
        },
        dispatchResize() {
            (windowListeners.get('resize') || []).slice().forEach((fn) => fn());
        }
    };
    windowObj.window = windowObj;

    const documentObj = {
        body: {
            style: {},
            contains(node) { return !detached && !!node; }
        },
        fonts: { ready: fontsReadyPromise },
        getElementById(id) { return elements.get(id) || null; },
        createElement(tag) { return createMockElement(tag); },
        createDocumentFragment() { return { _isFragment: true, children: [], appendChild(c) { this.children.push(c); } }; },
        querySelector() { return null; },
        querySelectorAll() { return []; }
    };

    const sandbox = {
        window: windowObj,
        document: documentObj,
        history: { pushState() {}, back() {} },
        gsap: mockGsap,
        ScrollTrigger: mockScrollTrigger,
        Lenis: MockLenis,
        requestAnimationFrame: (fn) => fn(),
        setTimeout: () => 0,
        clearTimeout() {},
        console
    };

    const commonStart = source.indexOf('const brutalEventsData = [');
    const commonEnd = source.indexOf('// --- BARBA CORE ---');
    assert.ok(commonStart !== -1 && commonEnd !== -1, 'Could not extract events engine from common.js');

    let snippet = source.slice(commonStart, commonEnd);
    if (overrideEvents) {
        const arrEnd = snippet.indexOf('];') + 2;
        snippet = `const brutalEventsData = ${JSON.stringify(overrideEvents)};` + snippet.slice(arrEnd);
    }

    vm.createContext(sandbox);
    vm.runInContext(snippet, sandbox);

    return {
        window: windowObj,
        document: documentObj,
        elements: {
            archiveSection,
            archiveList,
            archiveFilters,
            archiveSearchInput,
            archiveSearchClear,
            archiveCount,
            archivePagination,
            portalEl,
            portalImg,
            portalMeta
        },
        lenisScrollCalls,
        gsapCalls,
        scrollTriggers,
        windowListeners,
        detachDom() { detached = true; },
        resolveFonts() { resolveFonts(); return fontsReadyPromise; }
    };
}

async function runTests() {
    console.log('Running Event Archive Verification & Regression Tests...');

    // 1. HTML & Barba Container Structure Checks
    const eventsHtmlPath = path.join(__dirname, '..', 'public', 'events.html');
    const html = fs.readFileSync(eventsHtmlPath, 'utf8');

    assert.ok(html.includes('id="highlight-events"'), 'Top 3 highlight-events section must remain intact');
    assert.ok(html.includes('id="past-events-section"'), 'past-events-section ID must exist');
    assert.ok(!html.includes('id="past-events-track"'), 'Old horizontal sliding track should be removed');

    const requiredIds = [
        'event-archive-search-input',
        'event-archive-search-clear',
        'event-archive-filters',
        'event-archive-list',
        'event-archive-count',
        'event-archive-pagination',
        'event-archive-preview-portal',
        'event-portal-img',
        'event-portal-meta',
        'dossier-detail',
        'cyber-calendar-modal'
    ];
    for (const id of requiredIds) {
        assert.ok(html.includes(`id="${id}"`), `Missing expected element id="${id}" in public/events.html`);
    }

    const containerStart = html.indexOf('<main data-barba="container" data-barba-namespace="events">');
    const archiveCssIdx = html.indexOf('.event-archive-section {');
    const containerEnd = html.indexOf('</main>', containerStart);
    assert.ok(containerStart !== -1 && containerEnd !== -1, 'Missing Barba container in events.html');
    assert.ok(archiveCssIdx > containerStart && archiveCssIdx < containerEnd, 'Archive CSS must live inside Barba container');

    // Portal must sit outside #events-scroll-container (overflow-x: hidden) while remaining inside Barba container
    const scrollContainerStart = html.indexOf('<div id="events-scroll-container"');
    const scrollContainerClose = html.indexOf('        </div>\r\n\r\n        <!-- Floating Hover Preview Portal', scrollContainerStart) !== -1
        ? html.indexOf('        </div>\r\n\r\n        <!-- Floating Hover Preview Portal', scrollContainerStart)
        : html.indexOf('        </div>\n\n        <!-- Floating Hover Preview Portal', scrollContainerStart);
    const portalIdx = html.indexOf('id="event-archive-preview-portal"');
    assert.ok(scrollContainerClose !== -1 && portalIdx > scrollContainerClose && portalIdx < containerEnd,
        'Hover preview portal must be placed outside #events-scroll-container and inside Barba container');
    console.log('Passed: events.html structure, Barba container placement, and portal placement');

    // 2. Helper & Data Integrity Tests
    const { brutalEventsData, helpers, source } = loadEventsHelpers();
    assert.ok(Array.isArray(brutalEventsData) && brutalEventsData.length >= 4, 'Expected at least 4 events');
    assert.strictEqual(helpers.PAGE_SIZE, 6, 'Expected PAGE_SIZE of 6');

    const ids = new Set(brutalEventsData.map((e) => e.id));
    assert.strictEqual(ids.size, brutalEventsData.length, 'Every event must have a unique id');
    console.log(`Passed: Event data integrity (${brutalEventsData.length} total, ${brutalEventsData.slice(3).length} archived)`);

    // 3. Year extraction across irregular date formats
    assert.strictEqual(helpers.extractEventYear('JAN 24-25, 2026'), '2026');
    assert.strictEqual(helpers.extractEventYear('JAN 2026'), '2026');
    assert.strictEqual(helpers.extractEventYear('NOV 22, 2025'), '2025');
    assert.strictEqual(helpers.extractEventYear('TBD'), 'OTHER');
    assert.strictEqual(helpers.extractEventYear(''), 'OTHER');
    assert.strictEqual(helpers.extractEventYear(null), 'OTHER');
    console.log('Passed: extractEventYear handles range, month-only, full, and invalid dates');

    // 4. XSS escaping
    assert.strictEqual(
        helpers.escapeEventHtml(`<script>alert("x&'y")</script>`),
        '&lt;script&gt;alert(&quot;x&amp;&#39;y&quot;)&lt;/script&gt;'
    );
    console.log('Passed: escapeEventHtml escapes dangerous HTML characters');

    // 5. Filtering & Searching (top 3 excluded)
    const pastEvents = brutalEventsData.slice(3);
    assert.strictEqual(helpers.filterArchivedEvents(pastEvents, 'ALL', '').length, pastEvents.length);
    assert.strictEqual(helpers.filterArchivedEvents(pastEvents, '2025', '').length, 1);
    assert.strictEqual(helpers.filterArchivedEvents(pastEvents, '2025', '')[0].title, '8 Bit Prompt');
    assert.strictEqual(helpers.filterArchivedEvents(pastEvents, '2026', '').length, pastEvents.length - 1);
    assert.strictEqual(helpers.filterArchivedEvents(pastEvents, 'ALL', 'codebid')[0].id, '04');
    assert.strictEqual(helpers.filterArchivedEvents(pastEvents, '2025', 'codebid').length, 0);
    assert.strictEqual(helpers.filterArchivedEvents(pastEvents, 'ALL', 'hackathon')[0].id, '06');
    assert.strictEqual(helpers.filterArchivedEvents(pastEvents, 'ALL', '   zzzz   ').length, 0);
    console.log('Passed: filterArchivedEvents (year, case-insensitive search, combined, empty)');

    // 6. CRLF-safe static wiring check (no pinned horizontal ScrollTrigger)
    assert.ok(!/trigger:\s*['"]#past-events-section['"][\s\S]{0,160}pin:\s*true/.test(source),
        'Old pinned horizontal ScrollTrigger must be removed');
    assert.ok(source.includes('window.openDetailViewById'), 'Detail modal must support stable lookup by event id');
    console.log('Passed: CRLF-safe static wiring checks');

    // 7. Full runtime DOM simulation with default dataset
    {
        const env = runRuntimeSimulation(source);
        env.window.initEventsBrutalist();

        const filterBtns = env.elements.archiveFilters.querySelectorAll('.event-filter-btn');
        assert.deepStrictEqual(filterBtns.map((b) => b.dataset.year), ['ALL', '2026', '2025']);
        assert.strictEqual(env.elements.archiveList.querySelectorAll('.event-archive-row').length, 4);
        assert.strictEqual(env.elements.archiveCount.textContent, 'SHOWING 4 OF 4 ARCHIVED EVENTS');

        // Filter to 2025 -> must show 1 row ('07') and open exact event '07'
        const btn2025 = filterBtns.find((b) => b.dataset.year === '2025');
        btn2025.dispatch('click');
        const rows2025 = env.elements.archiveList.querySelectorAll('.event-archive-row');
        assert.strictEqual(rows2025.length, 1);
        assert.strictEqual(rows2025[0].dataset.eventId, '07');
        assert.strictEqual(env.elements.archiveCount.textContent, 'SHOWING 1 OF 1 ARCHIVED EVENT');

        // Clicking filtered row opens event '07' (8 Bit Prompt)
        rows2025[0].dispatch('click');
        assert.strictEqual(env.window._detailModalOpen, true);

        // XSS search renders literal textContent inside empty state
        env.elements.archiveSearchInput.value = '<script>alert(1)</script>';
        env.elements.archiveSearchInput.dispatch('input');
        assert.strictEqual(env.elements.archiveSearchClear.style.display, 'block');
        const emptyContainer = env.elements.archiveList.children[0];
        assert.strictEqual(emptyContainer.className, 'event-archive-empty');
        assert.ok(emptyContainer.children[0].textContent.includes('<script>alert(1)</script>'));
        assert.strictEqual(emptyContainer.children[0].innerHTML, '');

        // Portal must hide on missing img without retaining stale src
        env.elements.portalImg.src = 'events-assets/Codebid.webp';
        env.window._eventArchivePortal.show({ id: '99', title: 'No Img', date: 'JAN 2026', status: 'CLOSED', img: '' }, { clientX: 200, clientY: 200 });
        assert.strictEqual(env.elements.portalImg.src, '');

        // Portal hides on resize <= 1024
        const prevCalls = env.gsapCalls.length;
        env.window.innerWidth = 768;
        env.window.dispatchResize();
        const hideCall = env.gsapCalls.slice(prevCalls).find((c) => c.fn === 'to' && c.target === env.elements.portalEl && c.props.opacity === 0);
        assert.ok(hideCall, 'Expected portal to hide when viewport resizes to <= 1024px');

        // CLEAR FILTERS resets year + query + count
        const clearFiltersBtn = emptyContainer.children[1];
        clearFiltersBtn.dispatch('click');
        assert.strictEqual(env.elements.archiveSearchInput.value, '');
        assert.strictEqual(env.elements.archiveSearchClear.style.display, 'none');
        assert.strictEqual(env.elements.archiveList.querySelectorAll('.event-archive-row').length, 4);

        // Cleanup removes listeners and ignores detached fonts.ready callback
        env.detachDom();
        env.window.cleanupEventsBrutalist();
        assert.strictEqual(env.elements.archiveSearchInput._listenerCount('input'), 0);
        assert.strictEqual(env.elements.archiveSearchClear._listenerCount('click'), 0);
        assert.strictEqual((env.windowListeners.get('resize') || []).length, 0);
        const beforeFonts = env.gsapCalls.length;
        await env.resolveFonts();
        assert.strictEqual(env.gsapCalls.length, beforeFonts, 'Detached fonts.ready callback must not animate');
        console.log('Passed: Runtime simulation (filtering, modal ID, XSS safety, portal hide, cleanup)');
    }

    // 8. Runtime pagination test with 18 total events (15 archived)
    {
        const manyEvents = Array.from({ length: 18 }, (_, i) => ({
            id: String(i + 1).padStart(2, '0'),
            title: `Event ${i + 1}`,
            date: i % 2 === 0 ? 'FEB 10, 2026' : 'DEC 01, 2025',
            img: `events-assets/event-${i + 1}.webp`,
            status: 'CLOSED',
            desc: `Description for event ${i + 1}.`,
            link: null,
            closed: true
        }));
        const env = runRuntimeSimulation(source, manyEvents);
        env.window.initEventsBrutalist();

        assert.strictEqual(env.elements.archiveList.querySelectorAll('.event-archive-row').length, 6);
        assert.strictEqual(env.elements.archiveCount.textContent, 'SHOWING 6 OF 15 ARCHIVED EVENTS');

        let moreBtn = env.elements.archivePagination.children.find((c) => c.id === 'event-archive-show-more');
        assert.ok(moreBtn, 'SHOW MORE button should appear when remaining > 0');
        assert.strictEqual(moreBtn.textContent, 'SHOW MORE (+6)');

        moreBtn.dispatch('click');
        assert.strictEqual(env.elements.archiveList.querySelectorAll('.event-archive-row').length, 12);
        assert.strictEqual(env.elements.archiveCount.textContent, 'SHOWING 12 OF 15 ARCHIVED EVENTS');

        moreBtn = env.elements.archivePagination.children.find((c) => c.id === 'event-archive-show-more');
        assert.strictEqual(moreBtn.textContent, 'SHOW MORE (+3)');
        moreBtn.dispatch('click');
        assert.strictEqual(env.elements.archiveList.querySelectorAll('.event-archive-row').length, 15);
        assert.strictEqual(env.elements.archiveCount.textContent, 'SHOWING 15 OF 15 ARCHIVED EVENTS');
        assert.ok(!env.elements.archivePagination.children.find((c) => c.id === 'event-archive-show-more'));

        const lessBtn = env.elements.archivePagination.children.find((c) => c.id === 'event-archive-show-less');
        assert.ok(lessBtn, 'SHOW LESS button should appear when expanded beyond page size');
        lessBtn.dispatch('click');
        assert.strictEqual(env.elements.archiveList.querySelectorAll('.event-archive-row').length, 6);
        assert.strictEqual(env.lenisScrollCalls.length, 1, 'SHOW LESS should scroll via eventsLenis when active');
        console.log('Passed: Runtime pagination (6 -> 12 -> 15 -> 6 + Lenis scrollTo)');
    }

    // 9. Boundary test: 3 total events (0 archived)
    {
        const onlyThree = brutalEventsData.slice(0, 3);
        const env = runRuntimeSimulation(source, onlyThree);
        env.window.initEventsBrutalist();
        assert.strictEqual(env.elements.archiveList.children[0].className, 'event-archive-empty');
        assert.strictEqual(env.elements.archiveList.children[0].children[0].textContent, 'NO PAST EVENTS ARCHIVED YET');
        assert.strictEqual(env.elements.archiveCount.textContent, '');
        console.log('Passed: Boundary case with 0 archived events');
    }

    console.log('\nALL EVENT ARCHIVE CHECKS PASSED!\n');
}

runTests().catch((err) => {
    console.error('TEST FAILED:', err);
    process.exit(1);
});
