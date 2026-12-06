// PSYOP — a plain script that runs even when the 3D engine or the page's modules never arrive
// (blocked network, a browser too old for import maps). It swaps the loader for a message and a retry button.
(function () {
  var $ = function (s) { return document.querySelector(s); };
  $('#retry').addEventListener('click', function () { location.reload(); });
  // TV static with colour glitch bars behind the loader, drawn small and scaled up
  var cv = $('#snow'), gate = $('#gate');
  if (cv && cv.getContext) {
    var c = cv.getContext('2d'), W = cv.width, H = cv.height, id = c.createImageData(W, H), d = id.data, last = 0;
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var cols = [[255, 42, 109], [109, 255, 181], [42, 91, 255], [255, 225, 74], [255, 79, 216]];
    var draw = function (now) {
      if (gate.style.display === 'none') return;
      requestAnimationFrame(draw);
      if (now - last < (calm ? 400 : 70)) return; last = now;
      for (var i = 0; i < d.length; i += 4) { var v = Math.random() * 150; d[i] = v * .8; d[i + 1] = v * .85; d[i + 2] = v + 30; d[i + 3] = 255; }
      var n = calm ? 1 : 2 + (Math.random() * 5 | 0);
      for (var k = 0; k < n; k++) {
        var y = Math.random() * H | 0, h = 1 + (Math.random() * 5 | 0), x0 = Math.random() * W * .7 | 0, w = 20 + (Math.random() * W | 0), col = cols[Math.random() * 5 | 0];
        for (var yy = y; yy < Math.min(H, y + h); yy++) for (var xx = x0; xx < Math.min(W, x0 + w); xx++) { var j = (yy * W + xx) * 4, m = .35 + Math.random() * .5; d[j] = col[0] * m; d[j + 1] = col[1] * m; d[j + 2] = col[2] * m; }
      }
      c.putImageData(id, 0, 0);
    };
    requestAnimationFrame(draw);
  }
  addEventListener('load', function () {
    if (window.PSY_UP) return;
    var msg = "The 3D engine didn't load. Check your connection and try again, or open this in a recent Chrome, Safari or Firefox.";
    $('#gmsg').textContent = 'The feed could not be opened.';
    $('#psub').style.display = 'none'; $('.pbar').style.display = 'none';
    var e = $('#err'); e.textContent = msg; e.style.display = 'block';
    $('#gretry').hidden = false; $('#prog').textContent = 'The feed could not be opened. ' + msg;
  });
})();
