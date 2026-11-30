// Sets the year accent before first paint. The wall is copied into every music
// site unchanged, so it reads the year from the site's own address
// (/year9-music-2027/, /year8-music/) rather than carrying a setting per copy.
// No match, as in music-shell's own preview, leaves the default accent.
(function () {
  var m = /\/year(\d+)-music/.exec(window.location.pathname);
  if (m) document.documentElement.setAttribute("data-year", m[1]);
})();
