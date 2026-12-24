/*
 * Module: Dock
 * The same six big buttons at the bottom of every page, so a player always knows
 * where they are and how to get anywhere else. It also names the page's zone,
 * which css/play.css and js/tlp-3d.js turn into that place's sky and scenery.
 */
(function () {
  'use strict';
  var here = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
  var ZONE = { goblet: 'multi', friends: 'multi', leaderboard: 'multi', tutor: 'learn', placement: 'learn', history: 'learn', bonus: 'campaign', auth: 'profile', progress: 'profile', parent: 'profile', privacy: 'profile', admin: 'profile' };
  var body = document.body;
  if (!body.dataset.zone) body.dataset.zone = /^archives/.test(here) ? 'learn' : ZONE[here] || 'home';
  if (here === 'admin') return;

  // id: [zones it stands for, link, tab inside the game, English, Arabic, icon]
  var ICON = {
    home: '<path d="M4 15 16 4l12 11v11a2 2 0 0 1-2 2h-6v-8h-8v8H6a2 2 0 0 1-2-2Z"/>',
    campaign: '<path d="M7 3h3v26H7zM11 5h15l-4 5 4 6H11z"/>',
    arcade: '<path d="M10 9h12a8 8 0 0 1 8 8v2a5 5 0 0 1-9 3H11a5 5 0 0 1-9-3v-2a8 8 0 0 1 8-8Z"/><path class="c" d="M8 14h3v2h2v3h-2v2H8v-2H6v-3h2zM22 15h3v3h-3zM19 19h3v3h-3z"/>',
    multi: '<path d="M8 4h16v3h5v4a6 6 0 0 1-6 6 7 7 0 0 1-5 4v3h5v4H9v-4h5v-3a7 7 0 0 1-5-4 6 6 0 0 1-6-6V7h5Z"/>',
    learn: '<path d="M15 2h2v4h5a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5h-5l-6 6v-6h-1a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5h5Z"/><path class="c" d="M10 12h4v5h-4zM18 12h4v5h-4z"/>',
    profile: '<path d="M11 6V5a5 5 0 0 1 10 0v1a7 7 0 0 1 6 7v13a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V13a7 7 0 0 1 6-7Zm3 0h4V5a2 2 0 0 0-4 0Z"/><path class="c" d="M10 18h12v6H10zM11 11h10v2H11z"/>'
  };
  var ITEMS = [
    ['home', ['home'], 'webgame.html', 'tabHome', 'Base', 'القاعدة'],
    ['campaign', ['campaign'], 'webgame.html?go=missions', 'tabCampaign', 'Missions', 'المهمات'],
    ['arcade', ['arcade'], 'webgame.html?go=arcade', 'tabArcade', 'Arcade', 'الأركيد'],
    ['multi', ['multi'], 'webgame.html?go=multi', 'tabMulti', 'Compete', 'المنافسة'],
    ['learn', ['learn'], 'tutor.html', '', 'Ask Robo', 'اسأل Robo'],
    ['profile', ['profile', 'collections', 'rewards'], 'webgame.html?go=profile', 'tabProfile', 'My stuff', 'أشيائي']
  ];
  var nav = document.createElement('nav');
  nav.id = 'dock'; nav.className = 'ar-bilingual'; nav.setAttribute('aria-label', 'Main places');
  nav.innerHTML = ITEMS.map(function (i) {
    return '<a href="' + i[2] + '" data-id="' + i[0] + '"><svg viewBox="0 0 32 32" aria-hidden="true">' + ICON[i[0]] + '</svg><span>' + i[4] + '</span><span class="ar" lang="ar" dir="rtl">' + i[5] + '</span></a>';
  }).join('');
  nav.addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return;
    try { TLP_MUSIC.blip('ui'); } catch (err) {}
    var it = ITEMS.filter(function (i) { return i[0] === a.dataset.id; })[0], tab = here === 'webgame' && it[3] && document.getElementById(it[3]);
    if (tab && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); tab.click(); scrollTo(0, 0); }
  });
  body.appendChild(nav); body.classList.add('has-dock');
  function mark() {
    // The landing page is not one of the six places.
    ITEMS.forEach(function (i, k) { var on = here !== 'index' && i[1].indexOf(body.dataset.zone) >= 0; if (on) nav.children[k].setAttribute('aria-current', 'page'); else nav.children[k].removeAttribute('aria-current'); });
  }
  mark();
  new MutationObserver(mark).observe(body, { attributes: true, attributeFilter: ['data-zone'] });
})();
