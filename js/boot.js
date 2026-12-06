// PSYOP — a plain script that runs even when the 3D engine or the page's modules never arrive
// (blocked network, a browser too old for import maps). It swaps the loader for a message and a retry button.
(function () {
  var $ = function (s) { return document.querySelector(s); };
  $('#retry').addEventListener('click', function () { location.reload(); });
  addEventListener('load', function () {
    if (window.PSY_UP) return;
    var msg = "The 3D engine didn't load. Check your connection and try again, or open this in a recent Chrome, Safari or Firefox.";
    $('#gmsg').textContent = 'The feed could not be opened.';
    $('#psub').style.display = 'none'; $('.pbar').style.display = 'none';
    var e = $('#err'); e.textContent = msg; e.style.display = 'block';
    $('#gretry').hidden = false; $('#prog').textContent = 'The feed could not be opened. ' + msg;
  });
})();
