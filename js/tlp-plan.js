// Plans. Free, Premium (individual), Classroom (a teacher's class of up to 20 students) and Institute.
// Teachers (role parent) always have Premium. Administrators can use everything.
// PREMIUM lists the features that need Premium. Only practice features are listed: nothing that
// changes scores, stars, rankings or whether a player can finish the story.
(function (root) {
  'use strict';
  var PREMIUM = { 'bonus.workshops': true, 'analytics.advanced': true };
  var PLANS = ['premium', 'classroom', 'institute'];
  function user() { try { return root.TLP_AUTH && TLP_AUTH.currentUser ? TLP_AUTH.currentUser : null; } catch (e) { return null; } }
  function isAdmin() { var u = user(); return !!(u && (u.isAdmin || u.role === 'admin')); }
  function plan() {
    var u = user();
    if (isAdmin()) return 'admin';
    if (!u) return 'free';
    if (PLANS.indexOf(u.plan) >= 0) return u.plan;
    return u.role === 'parent' ? 'premium' : 'free';
  }
  function hasPremium() { return plan() !== 'free'; }
  function can(feature) { if (!PREMIUM[feature]) return true; return hasPremium(); }
  function hide(where) { try { return +localStorage.getItem('tlp-plan-hide-' + where) > Date.now(); } catch (e) { return false; } }
  function dismiss(where) { try { localStorage.setItem('tlp-plan-hide-' + where, String(Date.now() + 7 * 864e5)); } catch (e) {} }
  // Locked content: same card style as the rest of the game, with a link to the plans page.
  function lock(title, text) {
    return '<div class="card plan-lock"><span class="pkick">Premium</span><h3>' + title + '</h3><p>' + text + '</p>' +
      '<a class="btn sm" href="premium.html">See plans</a></div>';
  }
  // A small, dismissible invitation. Shown at most once a week per place, and never to Premium players.
  function promo(el, where) {
    if (!el || hasPremium() || hide(where)) return;
    el.innerHTML = '<aside class="card plan-promo" aria-label="Premium"><div><span class="pkick">Premium · EGP 150 a month</span>' +
      '<p>Unlock the Logic Gate and Algorithm workshops and fuller tutor help. Practice only: scores and rankings stay the same.</p></div>' +
      '<div class="plan-promo-btns"><a class="btn sm" href="premium.html">See plans</a><button type="button" class="btn ghost sm" data-plan-dismiss="' + where + '">Not now</button></div></aside>';
    el.querySelector('[data-plan-dismiss]').onclick = function () { dismiss(where); el.innerHTML = ''; };
  }
  root.TLP_PLAN = { plan: plan, hasPremium: hasPremium, can: can, lock: lock, promo: promo, PREMIUM: PREMIUM };
})(typeof window === 'undefined' ? globalThis : window);
