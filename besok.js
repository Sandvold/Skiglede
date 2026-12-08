// Anonym besøkslogg til Neon (funksjonen logg_besok). Ingen cookies, ingen IP, ingen bruker-ID: bare side, kilde (referrer/utm/fbclid) og enhetstype.
// Hopper over lokal utvikling, «ikke spor» (Do Not Track) og enheter med ?ikketell=1 (samme merke som appen: skiglede.ike-tell).
// window.skigledeBesok(sti, innhold) returnerer et løfte som er ferdig når loggen er sendt (maks ca. 1 s), så korte lenker kan sende videre etterpå.
(function () {
  var NEON = 'https://ep-wandering-breeze-b90blxb5.%s.c-7.eu-central-1.aws.neon.tech/neondb';
  var AUTH = NEON.replace('%s', 'neonauth') + '/auth';
  var API = NEON.replace('%s', 'apirest') + '/rest/v1';
  function hopp() {
    try {
      var h = location.hostname;
      if (!h || h === 'localhost' || h === '127.0.0.1' || /\.localhost$/.test(h)) return true;
      if (navigator.doNotTrack === '1') return true;
      var q = new URLSearchParams(location.search).get('ikketell');
      if (q === '1') localStorage.setItem('skiglede.ike-tell', '1');
      else if (q === '0') localStorage.removeItem('skiglede.ike-tell');
      if (localStorage.getItem('skiglede.ike-tell') === '1') return true;
      if (/neon_auth_session_verifier/.test(location.search)) return true;
    } catch (e) {}
    return false;
  }
  function enhet() {
    var u = navigator.userAgent || '';
    if (/iPad|Tablet/i.test(u)) return 'nettbrett';
    return /Mobi|Android|iPhone/i.test(u) ? 'mobil' : 'pc';
  }
  function refHost() {
    try { return document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { return ''; }
  }
  function std(p, k) { return p.get(k) || (window.SKIGLEDE_STANDARD || {})[k] || ''; }
  function send(sti, innhold) {
    var p = new URLSearchParams(location.search);
    var body = JSON.stringify({
      p_sti: sti, p_source: std(p, 'utm_source'), p_medium: std(p, 'utm_medium'), p_kampanje: std(p, 'utm_campaign'),
      p_innhold: innhold || std(p, 'utm_content'), p_ref: refHost(), p_fbclid: p.has('fbclid'), p_enhet: enhet()
    });
    return fetch(AUTH + '/token/anonymous', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        return fetch(API + '/rpc/logg_besok', { method: 'POST', keepalive: true, headers: { Authorization: 'Bearer ' + j.token, 'Content-Type': 'application/json' }, body: body });
      });
  }
  window.skigledeBesok = function (sti, innhold, alltid) {
    if (hopp()) return Promise.resolve();
    try {
      var nokkel = 'skiglede.besok:' + sti;
      if (!alltid && sessionStorage.getItem(nokkel)) return Promise.resolve();
      sessionStorage.setItem(nokkel, '1');
    } catch (e) {}
    var ferdig = send(sti, innhold).catch(function () {});
    var frist = new Promise(function (ok) { setTimeout(ok, 1000); });
    return Promise.race([ferdig, frist]);
  };
  if (!window.SKIGLEDE_IKKE_AUTO) window.skigledeBesok(location.pathname || '/');
})();
