/**
 * Initialize the canvas snowfall effect
 * @param {string} canvasId - ID of the target <canvas> element
 * @param {object} [options] - Optional configuration items
 * @returns {object|null} Returns a control object; returns `null` if the element does not exist.
 */
function initSnow(canvasId, options = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) {
        console.warn(`[initSnow] Canvas element with ID "${canvasId}" not found`);
        return null;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const config = {
        minR: 1.1,
        maxR: 3.1,
        minSpeed: 18,
        maxSpeed: 48,
        minAlpha: 0.28,
        maxAlpha: 0.70,
        densityDivisor: 28000, // The smaller the value, the denser the snowflakes.
        minCount: 15,
        maxCount: 80,
        ...options
    };

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let isDark = document.documentElement.classList.contains('dark');

    let width = 0;
    let height = 0;
    let particles = [];
    let animFrameId = 0;
    let resizeFrameId = 0;
    let lastTime = 0;

    const createParticle = (randomY) => {
        const rand = Math.random();
        return {
            x: Math.random() * width,
            y: randomY ? Math.random() * height : -10 - Math.random() * 24,
            r: config.minR + rand * (config.maxR - config.minR),
            vy: config.minSpeed + rand * (config.maxSpeed - config.minSpeed),
            vx: (Math.random() - 0.5) * 10,
            phase: Math.random() * Math.PI * 2,
            sway: 10 + Math.random() * 16,
            alpha: config.minAlpha + rand * (config.maxAlpha - config.minAlpha)
        };
    };

    const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const targetCount = Math.max(
            config.minCount,
            Math.min(config.maxCount, Math.round((width * height) / config.densityDivisor))
        );

        if (particles.length === 0) {
            particles = Array.from({ length: targetCount }, () => createParticle(true));
        } else if (particles.length < targetCount) {
            while (particles.length < targetCount) particles.push(createParticle(true));
        } else if (particles.length > targetCount) {
            particles.length = targetCount;
        }
    };

    const stopAnimation = () => {
        cancelAnimationFrame(animFrameId);
        animFrameId = 0;
    };

    const render = (now) => {
        const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0.016;
        lastTime = now;
        ctx.clearRect(0, 0, width, height);

        const color = isDark ? '255, 255, 255' : '148, 184, 218';

        for (const p of particles) {
            p.phase += dt * 0.9;
            p.x += (p.vx + Math.sin(p.phase) * p.sway) * dt;
            p.y += p.vy * dt;

            if (p.y > height + 10) {
                p.y = -10;
                p.x = Math.random() * width;
            } else if (p.x < -10) {
                p.x = width + 10;
            } else if (p.x > width + 10) {
                p.x = -10;
            }

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${color}, ${p.alpha})`;
            ctx.fill();
        }
        animFrameId = requestAnimationFrame(render);
    };

    const updateState = () => {
        if (reducedMotionQuery.matches || document.hidden) {
            stopAnimation();
        if (reducedMotionQuery.matches) ctx.clearRect(0, 0, width, height);
        } else if (!animFrameId) {
            lastTime = 0;
            animFrameId = requestAnimationFrame(render);
        }
    };

    const onResize = () => {
        cancelAnimationFrame(resizeFrameId);
        resizeFrameId = requestAnimationFrame(resize);
    };

    const observer = new MutationObserver(() => {
        isDark = document.documentElement.classList.contains('dark');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    resize();
    updateState();
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', updateState);
    reducedMotionQuery.addEventListener('change', updateState);

    // Return the destruction method
    return {
        destroy() {
            stopAnimation();
            cancelAnimationFrame(resizeFrameId);
            observer.disconnect();
            window.removeEventListener('resize', onResize);
            document.removeEventListener('visibilitychange', updateState);
            reducedMotionQuery.removeEventListener('change', updateState);
            ctx.clearRect(0, 0, width, height);
        }
    };
}