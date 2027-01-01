/* Shared by every page. The bar under the header scrolls sideways when its
   buttons do not fit: let a plain mouse wheel do that, and fade the cut edge. */
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('.sitebar'), function (bar) {
    function edges() {
      var max = bar.scrollWidth - bar.clientWidth;
      bar.classList.toggle('more-l', bar.scrollLeft > 4);
      bar.classList.toggle('more-r', bar.scrollLeft < max - 4);
    }
    bar.addEventListener('wheel', function (e) {
      if (e.deltaX || e.shiftKey || e.ctrlKey || bar.scrollWidth <= bar.clientWidth) return;
      bar.scrollLeft += e.deltaY; e.preventDefault();
    }, { passive: false });
    bar.addEventListener('scroll', edges, { passive: true });
    window.addEventListener('resize', edges);
    new MutationObserver(edges).observe(bar, { childList: true });
    edges();
  });
})();
