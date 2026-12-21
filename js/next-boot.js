/* global NexT, CONFIG */

NexT.boot = {};

NexT.boot.registerEvents = function() {

  NexT.utils.registerScrollPercent();
  NexT.utils.registerCanIUseTag();
  NexT.utils.updateFooterPosition();

  // Mobile top menu bar.
  document.querySelector('.site-nav-toggle .toggle').addEventListener('click', event => {
    event.currentTarget.classList.toggle('toggle-close');
    const siteNav = document.querySelector('.site-nav');
    if (!siteNav) return;
    siteNav.style.setProperty('--scroll-height', siteNav.scrollHeight + 'px');
    document.body.classList.toggle('site-nav-on');
  });

  document.querySelectorAll('.sidebar-nav li').forEach((element, index) => {
    element.addEventListener('click', () => {
      NexT.utils.activateSidebarPanel(index);
    });
  });

  window.addEventListener('hashchange', () => {
    const tHash = location.hash;
    if (tHash !== '' && !tHash.match(/%\S{2}/)) {
      const target = document.querySelector(`.tabs ul.nav-tabs li a[href="${tHash}"]`);
      target?.click();
    }
  });

  window.addEventListener('tabs:click', e => {
    NexT.utils.registerCodeblock(e.target);
  });
};

NexT.boot.refresh = function() {

  /**
   * Register JS handlers by condition option.
   * Need to add config option in Front-End at 'scripts/helpers/next-config.js' file.
   */
  CONFIG.prism && window.Prism.highlightAll();
  CONFIG.mediumzoom && window.mediumZoom('.post-body :not(a) > img, .post-body > img', {
    background: 'var(--content-bg-color)'
  });
  // Observe only the original image's first load. Keep existing zoom and lazy loading.
  const quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.post-body img').forEach(image => {
    if (image.complete && image.naturalWidth || image.hasAttribute('data-reveal-bound')) return;
    const preview = image.dataset.impression;
    if (preview && /^[A-Za-z0-9+/=]+$/.test(preview)) {
      image.style.setProperty('--impression', 'url(data:image/png;base64,' + preview + ')');
    }
    image.setAttribute('data-reveal-bound', '');
    function finish(event) {
      image.removeEventListener('load', finish);
      image.removeEventListener('error', finish);
      image.style.removeProperty('--impression');
      if (event.type !== 'load' || quiet.matches || document.hidden || !image.animate ||
          image.naturalWidth < 160 || image.naturalHeight < 90 || image.closest('picture') ||
          image.getBoundingClientRect().top > innerHeight) return;
      const motion = image.animate([
        {opacity:.55, filter:'blur(' + (preview ? 5 : 2) + 'px)'},
        {opacity:1, filter:'blur(0)'}
      ], {duration:300, easing:'cubic-bezier(.2,0,0,1)'});
      const stop = () => motion.cancel();
      quiet.addEventListener?.('change', stop);
      motion.oncancel = motion.onfinish = () => quiet.removeEventListener?.('change', stop);
    }
    image.addEventListener('load', finish);
    image.addEventListener('error', finish);
  });
  CONFIG.lazyload && window.lozad('.post-body img').observe();
  CONFIG.pangu && window.pangu.spacingPage();

  CONFIG.exturl && NexT.utils.registerExtURL();
  NexT.utils.wrapTableWithBox();
  NexT.utils.registerCodeblock();
  NexT.utils.registerTabsTag();
  NexT.utils.registerActiveMenuItem();
  NexT.utils.registerLangSelect();
  NexT.utils.registerSidebarTOC();
  NexT.utils.registerPostReward();
  NexT.utils.registerVideoIframe();
};

NexT.boot.motion = function() {
  // Define Motion Sequence & Bootstrap Motion.
  if (CONFIG.motion.enable) {
    NexT.motion.integrator
      .add(NexT.motion.middleWares.header)
      .add(NexT.motion.middleWares.sidebar)
      .add(NexT.motion.middleWares.postList)
      .add(NexT.motion.middleWares.footer)
      .bootstrap();
  }
  NexT.utils.updateSidebarPosition();
};

document.addEventListener('DOMContentLoaded', () => {
  NexT.boot.registerEvents();
  NexT.boot.refresh();
  NexT.boot.motion();
});
