/*
 * Module: Learner Progress Overview Controller
 * Scans saved local progress and badge records to summarize completed
 * chapters, total stars, earned badges, Sparks balance, active streak days,
 * and equipped titles inside responsive overview cards.
 */

(function () {
  'use strict';

  var esc = function (t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /*
 * Rebuilds the whole progress picture from localStorage rather than a * backend call, so the page also works offline and for guests. * Keys written by the game follow the pattern "<learner>@prog" and * "<learner>@badges"; scanning every key means no active learner lookup is * needed and progress from all local profiles is counted. * @returns {{chapters:number, levels:number, stars:number, badges:number, * streak:number, sparks:number, title:string}} */
  function loadState() {
    var chapters = new Set(), badges = new Set(), levels = 0, stars = 0;
    for (var i = 0; i < localStorage.length; i++) {
      var key = localStorage.key(i);
      if (!key) continue;
      // Per level progress is stored as { "chapter level": stars }. A positive
      // value means the level was solved; the number itself is the star count
      // (0 to 3), so summing it gives total stars.
      if (key.includes('@prog')) {
        try {
          var progress = JSON.parse(localStorage.getItem(key) || '{}');
          Object.keys(progress).forEach(function (levelKey) {
            var value = Number(progress[levelKey]) || 0;
            if (value > 0) {
              stars += value;
              levels++;
              // The chapter id is the part before the first separator, e.g.
              // "12 to 2" and "12:2" both belong to chapter 12.
              chapters.add(levelKey.split(/[:-]/)[0]);
            }
          });
        } catch (e) {}
      }
      if (key.includes('@badges')) {
        try {
          var earned = JSON.parse(localStorage.getItem(key) || '[]') || [];
          earned.forEach(function (badge) { badges.add(badge); });
        } catch (e) {}
      }
    }
    var streak = 0;
    try {
      streak = window.TLP_STREAK && TLP_STREAK.days ? TLP_STREAK.days() : Number(localStorage.getItem('tlp-streak') || 0) || 0;
    } catch (e) {}
    var sparks = 0;
    try {
      if (window.TLP_ECONOMY && TLP_ECONOMY.sparks) sparks = TLP_ECONOMY.sparks();
    } catch (e) {}
    var title = 'No title';
    if (window.TLP_ECONOMY && window.TLP_ECONOMY.titleHtml) title = window.TLP_ECONOMY.titleHtml() || title;
    return {
      chapters: chapters.size,
      levels: levels,
      stars: stars,
      badges: badges.size,
      streak: streak,
      sparks: sparks,
      title: title
    };
  }

  // Stars per chapter, from the same saved progress as the overview. Read only: nothing is changed.
  function chapterDetail() {
    var out = {};
    for (var i = 0; i < localStorage.length; i++) {
      var key = localStorage.key(i);
      if (!key || !key.includes('@prog')) continue;
      try {
        var progress = JSON.parse(localStorage.getItem(key) || '{}');
        Object.keys(progress).forEach(function (levelKey) {
          var value = Number(progress[levelKey]) || 0;
          if (value <= 0) return;
          var ch = levelKey.split(/[:-]/)[0];
          out[ch] = out[ch] || { levels: 0, stars: 0 };
          out[ch].levels++; out[ch].stars += Math.min(3, value);
        });
      } catch (e) {}
    }
    return out;
  }
  // Advanced analytics (Premium). Free players see a locked card; administrators and Premium players see the table.
  function advancedHTML() {
    if (!window.TLP_PLAN) return '';
    if (!TLP_PLAN.can('analytics.advanced')) return TLP_PLAN.lock('Advanced analytics are Premium', 'See the stars in each chapter and the chapters to replay next. Your saved progress is not changed.');
    var d = chapterDetail(), ids = Object.keys(d);
    if (!ids.length) return '<h3 style="margin-top:28px">Advanced analytics</h3><p>Play a few levels and your chapter stars appear here.</p>';
    ids.sort(function (a, b) { return Number(a) - Number(b); });
    var rows = ids.map(function (id) {
      var c = d[id], max = c.levels * 3, pct = Math.round(c.stars / max * 100);
      return '<tr><td>Chapter ' + esc(id) + '</td><td>' + c.levels + '</td><td>' + c.stars + ' / ' + max + '</td><td>' + pct + '%</td></tr>';
    }).join('');
    var next = ids.map(function (id) { var c = d[id]; return { id: id, pct: Math.round(c.stars / (c.levels * 3) * 100) }; })
      .filter(function (x) { return x.pct < 100; }).sort(function (a, b) { return a.pct - b.pct; }).slice(0, 3);
    var tip = next.length ? '<p>Replay these to earn more stars: ' + next.map(function (x) { return 'Chapter ' + esc(x.id) + ' (' + x.pct + '%)'; }).join(', ') + '.</p>' : '<p>Every solved level in these chapters has three stars.</p>';
    return '<h3 style="margin-top:28px">Advanced analytics</h3>' + tip +
      '<table class="plan-table"><thead><tr><th>Chapter</th><th>Levels solved</th><th>Stars</th><th>Score</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  // Sign-in is restored after this page first draws, so the Premium check runs again once it is ready.
  function refreshAdvanced() {
    var fill = function () { var el = document.getElementById('advBox'); if (el) el.innerHTML = advancedHTML(); };
    fill();
    try { if (window.TLP_AUTH && TLP_AUTH.init) Promise.resolve(TLP_AUTH.init()).then(fill, fill); } catch (e) {}
  }

  // Renders the current block script into the workspace drop zone.
  function render() {
    var state = loadState();
    var chapterPct = Math.min(100, Math.round(state.chapters / 30 * 100));
    var starPct = state.levels > 0 ? Math.min(100, Math.round(state.stars / (state.levels * 3) * 100)) : 0;
    var badgeRate = Math.min(100, state.chapters > 0 ? Math.round(state.badges / state.chapters * 25) : 0);
    var html = [
      '<div class="prog">',
      '<h2>Progress Overview</h2>',
      '<div class="progress-grid">',
      '<div class="pg-card" data-txt="chapters"><h3>Chapters</h3><div class="pg-bar"><div style="width:' + chapterPct + '%"></div></div><p>' + state.chapters + '/30 completed</p></div>',
      '<div class="pg-card" data-txt="stars"><h3>Stars</h3><div class="pg-bar"><div style="width:' + starPct + '%"></div></div><p>' + state.stars + ' total</p></div>',
      '<div class="pg-card" data-txt="badges"><h3>Badges</h3><div class="pg-bar"><div style="width:' + badgeRate + '%"></div></div><p>' + state.badges + ' earned</p></div>',
      '<div class="pg-card" data-txt="sparks"><h3>Sparks</h3><p>' + esc(String(state.sparks || 0)) + '</p></div>',
      '<div class="pg-card" data-txt="streak"><h3>Streak</h3><p>' + state.streak + '-day streak</p></div>',
      '<div class="pg-card" data-txt="title"><h3>Title</h3><p>' + state.title + '</p></div>',
      '</div>',
      '<div id="advBox"></div>',
      '<h3 style="margin-top:28px">Avatar Collection</h3>',
      '<p>Use the Avatar & style button in the game header to browse all unlocked items, preview them, and equip your favourites.</p>',
      '<button class="btn ghost sm" id="avBtn" type="button" style="margin:10px 0 20px">Customize Your Avatar</button>',
      '<h3>Daily Quest Status</h3>',
      '<p>Complete daily quests to earn sparks and help the wheel refresh faster.</p>',
      '<p>Use the Quests tab in the Economy modal to see what\'s available and claim rewards.</p>',
      '<p style="margin-top:14px">Keep playing — every mission, every guardian defeated, every streak day adds to your progress!</p>',
      '</div>'
    ].join('');

    $('#menu').hidden = true;
    $('#mainContent').hidden = false;
    $('#mainContent').innerHTML = html;
    refreshAdvanced();

    // Handle wire logic.
    function wire() {
      var openAvatar = function () { window.TLP_AVATAR.open(); };
      var button = $('#avBtn'), headerButton = $('#avOpen');
      if (window.TLP_AVATAR && window.TLP_AVATAR.open) {
        if (button) button.onclick = openAvatar;
        if (headerButton) headerButton.onclick = openAvatar;
      } else {
        setTimeout(wire, 300);
      }
    }
    wire();
  }

  var $ = function (selector) { return document.querySelector(selector); };
  var mainContent = document.getElementById('mainContent');
  if (!mainContent) {
    mainContent = document.createElement('div');
    mainContent.id = 'mainContent';
    mainContent.hidden = true;
    document.body.appendChild(mainContent);
  }
  render();
})();
