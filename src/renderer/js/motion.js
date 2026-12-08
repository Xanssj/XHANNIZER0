'use strict';

// motion.js — Movimiento mínimo: píldoras deslizantes en filtros y barra lateral,
// y un fundido corto al cambiar de sección. Sin inclinación, magnetismo, ondas ni brillos.
(function (global) {
  const prefersReduced = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isLiteMode = () =>
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-lite') === 'true';

  const isMinimalMotion = () => prefersReduced() || isLiteMode();

  const SLIDER_CONTAINERS = '.xh-subnav, .owner-filter-chips, .xh-segmented';

  function clearInteractiveEffects() {
    if (sideHoverPill) sideHoverPill.style.opacity = '0';
  }

  // ---------- 4. Píldoras deslizantes para .xh-subnav, .owner-filter-chips y .xh-segmented
  const sliderInitialized = new WeakSet();

  function syncSlider(container, instant = false) {
    if (!container || container.hidden) return;
    const active = container.querySelector('.is-active');
    let slider = container.querySelector(':scope > .xh-pill-slider');
    if (!slider) {
      slider = document.createElement('span');
      slider.className = 'xh-pill-slider';
      slider.setAttribute('aria-hidden', 'true');
      container.prepend(slider);
      container.classList.add('has-slider');
    }
    if (!active || active.offsetWidth === 0) {
      slider.style.opacity = '0';
      return;
    }
    const firstTime = !sliderInitialized.has(container);
    if (instant || firstTime || isMinimalMotion()) slider.classList.add('no-anim');

    slider.style.width = `${active.offsetWidth}px`;
    slider.style.height = `${active.offsetHeight}px`;
    slider.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
    slider.style.opacity = '1';
    sliderInitialized.add(container);

    if (instant || firstTime) {
      slider.getBoundingClientRect();
      slider.classList.remove('no-anim');
    }
  }

  function syncAllSliders(instant = false) {
    document.querySelectorAll(SLIDER_CONTAINERS).forEach((c) => syncSlider(c, instant));
  }

  // ---------- 5. Barra lateral: pill flotante VisionOS con física spring (240 Hz)
  let sideNav = null;
  let sideHoverPill = null;

  function posInSideNav(btn) {
    const navRect = sideNav.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    return {
      x: btnRect.left - navRect.left,
      y: btnRect.top - navRect.top + sideNav.scrollTop,
      w: btnRect.width,
      h: btnRect.height,
    };
  }

  function initSidebarMotion() {
    sideNav = document.getElementById('sidebar-nav');
    if (!sideNav) return;

    sideHoverPill = document.createElement('span');
    sideHoverPill.className = 'xh-side-hover-pill';
    sideHoverPill.setAttribute('aria-hidden', 'true');
    sideNav.prepend(sideHoverPill);

    // Sin barra de acento: el fondo del ítem activo ya marca la sección (la barra quedaba
    // desalineada cuando la barra lateral cambiaba de alto).

    sideNav.classList.add('has-hover-pill');

    const hasSpring = Boolean(global.XhSpring && typeof global.XhSpring.createSpring === 'function');
    let pillX = 0;
    let pillYVal = 0;
    let pillHVal = 36;
    const renderHoverPill = () => {
      if (!sideHoverPill) return;
      sideHoverPill.style.height = `${Math.round(pillHVal)}px`;
      sideHoverPill.style.transform = `translate3d(${Math.round(pillX)}px, ${pillYVal.toFixed(2)}px, 0)`;
    };

    const pillSpringY = hasSpring
      ? global.XhSpring.createSpring({
          value: 0,
          dampingRatio: 0.92,
          response: 0.19,
          onUpdate: (v) => {
            pillYVal = v;
            renderHoverPill();
          },
        })
      : null;

    const pillSpringH = hasSpring
      ? global.XhSpring.createSpring({
          value: 36,
          dampingRatio: 0.96,
          response: 0.18,
          onUpdate: (v) => {
            pillHVal = v;
            renderHoverPill();
          },
        })
      : null;

    // Mantiene el anclaje continuo para que al pasar rápido por encabezados o espacios
    // entre botones el efecto se deslice sin cortarse ni teletransportarse.
    let pillAnchored = false;
    let hideTimer = null;
    let unanchorTimer = null;

    const movePillTo = (pos, show) => {
      pillX = pos.x;
      sideHoverPill.style.width = `${Math.round(pos.w)}px`;
      if (!pillAnchored) {
        pillAnchored = true;
        if (pillSpringY && pillSpringH) {
          pillSpringY.jump(pos.y);
          pillSpringH.jump(pos.h);
        } else {
          pillYVal = pos.y;
          pillHVal = pos.h;
          renderHoverPill();
        }
      } else if (pillSpringY && pillSpringH) {
        pillSpringY.setTarget(pos.y);
        pillSpringH.setTarget(pos.h);
      } else {
        pillYVal = pos.y;
        pillHVal = pos.h;
        renderHoverPill();
      }
      sideHoverPill.style.opacity = show ? '1' : '0';
    };

    sideNav.addEventListener(
      'pointermove',
      (e) => {
        if (isMinimalMotion() || e.pointerType !== 'mouse') return;
        const btn = e.target && e.target.closest ? e.target.closest('.owner-menu-item > button') : null;
        if (!btn) {
          // Cursor pasando por encabezados (HARDWARE, PROGRAMAS, SISTEMA) o espacios:
          // espera un breve margen antes de ocultar para que barridos rápidos jamás se corten.
          if (pillAnchored && !hideTimer) {
            hideTimer = setTimeout(() => {
              hideTimer = null;
              sideHoverPill.style.opacity = '0';
            }, 150);
          }
          return;
        }
        if (hideTimer) {
          clearTimeout(hideTimer);
          hideTimer = null;
        }
        if (unanchorTimer) {
          clearTimeout(unanchorTimer);
          unanchorTimer = null;
        }
        const isActive = Boolean(btn.closest('.owner-menu-item')?.classList.contains('is-active'));
        const pos = posInSideNav(btn);
        // Al cruzar el ítem activo, sigue acompañando su posición en silencio (opacidad 0)
        // para que al salir hacia el siguiente botón continúe deslizando sin salto.
        movePillTo(pos, !isActive);
      },
      { passive: true }
    );

    sideNav.addEventListener(
      'click',
      (e) => {
        if (e.target && e.target.closest && e.target.closest('.owner-menu-item > button')) {
          sideHoverPill.style.opacity = '0';
        }
      },
      { passive: true }
    );

    sideNav.addEventListener(
      'pointerleave',
      () => {
        if (hideTimer) {
          clearTimeout(hideTimer);
          hideTimer = null;
        }
        sideHoverPill.style.opacity = '0';
        clearTimeout(unanchorTimer);
        unanchorTimer = setTimeout(() => {
          unanchorTimer = null;
          pillAnchored = false;
        }, 210);
      },
      { passive: true }
    );

  }

  // ---------- 6. Fundido corto al entrar a una vista
  function animatePanelEnter(panel) {
    if (!panel || isMinimalMotion()) return;
    panel.classList.remove('xh-panel-enter');
    void panel.offsetWidth;
    panel.classList.add('xh-panel-enter');
    const clearPanelEnter = () => panel.classList.remove('xh-panel-enter');
    panel.addEventListener('animationend', clearPanelEnter, { once: true });
    setTimeout(clearPanelEnter, 260);
  }

  // ---------- 7. Transición suave de tema (Oscuro <-> Claro)
  let themeTimer = null;
  function animateThemeSwitch() {
    if (isMinimalMotion()) return;
    document.documentElement.classList.add('xh-theme-switching');
    clearTimeout(themeTimer);
    themeTimer = setTimeout(() => {
      document.documentElement.classList.remove('xh-theme-switching');
    }, 280);
  }

  // ---------- 8. Sincronización de píldoras tras eventos nativos de ventana (Windows 11 DWM)
  function handleWindowEvent(st) {
    if (!st) return;
    const ev = st.event || '';
    if (ev === 'restore' || ev === 'maximize' || ev === 'unmaximize') {
      requestAnimationFrame(() => syncAllSliders(true));
    }
  }

  function init() {
    initSidebarMotion();

    document.addEventListener('click', (e) => {
      const container = e.target && e.target.closest ? e.target.closest(SLIDER_CONTAINERS) : null;
      if (container) requestAnimationFrame(() => syncSlider(container, false));
    });

    window.addEventListener('resize', () => syncAllSliders(true), { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        for (const ent of entries) {
          const container = ent.target.closest ? ent.target.closest(SLIDER_CONTAINERS) : null;
          if (container && !container.hidden) syncSlider(container, true);
        }
      });
      document.querySelectorAll('.xh-subnav-btn, .xh-seg-btn').forEach((el) => ro.observe(el));
    }
    requestAnimationFrame(() => syncAllSliders(true));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  function setLiteMode(active) {
    if (active) clearInteractiveEffects();
    requestAnimationFrame(() => syncAllSliders(true));
  }

  global.XhMotion = {
    syncAllSliders,
    syncSlider,
    animatePanelEnter,
    animateThemeSwitch,
    handleWindowEvent,
    setLiteMode,
  };
})(window);
