/*!
 * SentinelX HUD scenes: background items change as you scroll; dark and light themes, canvas 2D, no dependencies.
 *   SentinelXHUD.init({ theme: 'dark' })    start (it also starts by itself)
 *   SentinelXHUD.setTheme('light')          switch with the energy-wave wipe
 *   SentinelXHUD.destroy()                  remove
 *   <section data-sx-scene="monitor">      pick the scene for a section:
 *   core, monitor, investigate, detect, respond (without any, they spread over the page)
 * Map data: Natural Earth land (public domain), via the world-atlas package.
 */
(function () {
  'use strict';

  var LAND = [-145,-84,-128,-84,-111,-84,-93,-84,-76,-84,-59,-84,-41,-84,-24,-84,-7,-84,11,-84,28,-84,45,-84,63,-84,80,-84,97,-84,115,-84,132,-84,149,-84,167,-84,-145,-81,-128,-81,-111,-81,-93,-81,-76,-81,-24,-81,-7,-81,11,-81,28,-81,45,-81,63,-81,80,-81,97,-81,115,-81,132,-81,149,-81,-153,-79,-140,-79,-126,-79,-113,-79,-100,-79,-86,-79,-46,-79,-33,-79,-19,-79,-6,-79,7,-79,21,-79,34,-79,48,-79,61,-79,74,-79,88,-79,101,-79,114,-79,128,-79,141,-79,155,-79,-136,-76,-126,-76,-115,-76,-104,-76,-93,-76,-82,-76,-71,-76,-17,-76,-6,-76,5,-76,16,-76,27,-76,38,-76,49,-76,60,-76,71,-76,82,-76,92,-76,103,-76,114,-76,125,-76,136,-76,147,-76,158,-76,-97,-74,-88,-74,-79,-74,-69,-74,-14,-74,-5,-74,4,-74,13,-74,23,-74,32,-74,41,-74,50,-74,59,-74,69,-74,78,-74,87,-74,96,-74,105,-74,115,-74,124,-74,133,-74,142,-74,152,-74,161,-74,4,-71,12,-71,20,-71,28,-71,36,-71,44,-71,52,-71,60,-71,68,-71,76,-71,84,-71,92,-71,100,-71,107,-71,115,-71,123,-71,131,-71,139,-71,147,-71,155,-71,163,-71,-67,-68,46,-68,53,-68,60,-68,67,-68,81,-68,88,-68,95,-68,103,-68,110,-68,117,-68,124,-68,131,-68,138,-68,145,-68,-72,-53,-74,-50,-70,-50,-72,-48,-68,-48,-73,-45,-70,-45,-66,-45,169,-45,-71,-42,-67,-42,-64,-42,147,-42,172,-42,-72,-40,-68,-40,-65,-40,175,-40,-72,-37,-69,-37,-66,-37,-62,-37,-59,-37,143,-37,146,-37,150,-37,176,-37,-69,-35,-66,-35,-63,-35,-60,-35,117,-35,136,-35,139,-35,142,-35,145,-35,148,-35,-70,-32,-67,-32,-63,-32,-60,-32,-57,-32,-54,-32,19,-32,22,-32,25,-32,28,-32,117,-32,120,-32,124,-32,127,-32,133,-32,136,-32,139,-32,142,-32,145,-32,148,-32,151,-32,-70,-29,-67,-29,-64,-29,-61,-29,-58,-29,-55,-29,-52,-29,17,-29,20,-29,23,-29,26,-29,29,-29,115,-29,118,-29,121,-29,124,-29,127,-29,130,-29,133,-29,136,-29,139,-29,142,-29,145,-29,148,-29,151,-29,-69,-27,-66,-27,-63,-27,-61,-27,-58,-27,-55,-27,-52,-27,-49,-27,15,-27,18,-27,21,-27,24,-27,27,-27,30,-27,33,-27,114,-27,117,-27,120,-27,123,-27,126,-27,129,-27,132,-27,135,-27,138,-27,140,-27,143,-27,146,-27,149,-27,152,-27,-69,-24,-66,-24,-63,-24,-60,-24,-57,-24,-55,-24,-52,-24,-49,-24,17,-24,20,-24,22,-24,25,-24,28,-24,31,-24,34,-24,45,-24,114,-24,116,-24,119,-24,122,-24,125,-24,128,-24,131,-24,134,-24,136,-24,139,-24,142,-24,145,-24,148,-24,151,-24,-68,-22,-65,-22,-63,-22,-60,-22,-57,-22,-54,-22,-51,-22,-49,-22,-46,-22,-43,-22,16,-22,19,-22,21,-22,24,-22,27,-22,30,-22,33,-22,44,-22,47,-22,116,-22,119,-22,122,-22,125,-22,128,-22,130,-22,133,-22,136,-22,139,-22,142,-22,144,-22,147,-22,-70,-19,-67,-19,-65,-19,-62,-19,-59,-19,-56,-19,-54,-19,-51,-19,-48,-19,-45,-19,-43,-19,-40,-19,15,-19,18,-19,21,-19,23,-19,26,-19,29,-19,32,-19,34,-19,45,-19,48,-19,122,-19,125,-19,128,-19,131,-19,133,-19,136,-19,139,-19,142,-19,144,-19,-180,-16,-72,-16,-69,-16,-66,-16,-63,-16,-61,-16,-58,-16,-55,-16,-53,-16,-50,-16,-47,-16,-44,-16,-42,-16,-39,-16,12,-16,15,-16,18,-16,21,-16,23,-16,26,-16,29,-16,31,-16,34,-16,37,-16,40,-16,45,-16,48,-16,126,-16,129,-16,132,-16,134,-16,137,-16,143,-16,145,-16,-76,-14,-73,-14,-70,-14,-68,-14,-65,-14,-62,-14,-60,-14,-57,-14,-54,-14,-51,-14,-49,-14,-46,-14,-43,-14,-41,-14,13,-14,15,-14,18,-14,21,-14,23,-14,26,-14,29,-14,32,-14,34,-14,37,-14,40,-14,131,-14,133,-14,136,-14,-77,-11,-74,-11,-71,-11,-69,-11,-66,-11,-63,-11,-61,-11,-58,-11,-55,-11,-53,-11,-50,-11,-47,-11,-45,-11,-42,-11,-40,-11,16,-11,19,-11,21,-11,24,-11,27,-11,29,-11,32,-11,35,-11,37,-11,40,-11,-77,-9,-75,-9,-72,-9,-70,-9,-67,-9,-64,-9,-62,-9,-59,-9,-56,-9,-54,-9,-51,-9,-49,-9,-46,-9,-43,-9,-41,-9,-38,-9,-35,-9,15,-9,17,-9,20,-9,22,-9,25,-9,28,-9,30,-9,33,-9,36,-9,38,-9,115,-9,117,-9,122,-9,141,-9,-81,-6,-78,-6,-75,-6,-73,-6,-70,-6,-68,-6,-65,-6,-62,-6,-60,-6,-57,-6,-55,-6,-52,-6,-49,-6,-47,-6,-44,-6,-41,-6,-39,-6,-36,-6,13,-6,16,-6,19,-6,21,-6,24,-6,27,-6,29,-6,32,-6,34,-6,37,-6,139,-6,142,-6,144,-6,147,-6,149,-6,-78,-3,-76,-3,-73,-3,-71,-3,-68,-3,-65,-3,-63,-3,-60,-3,-58,-3,-55,-3,-52,-3,-50,-3,-47,-3,-45,-3,-42,-3,-39,-3,13,-3,15,-3,18,-3,21,-3,23,-3,26,-3,28,-3,31,-3,34,-3,36,-3,39,-3,104,-3,114,-3,120,-3,122,-3,130,-3,135,-3,138,-3,140,-3,143,-3,-79,-1,-76,-1,-73,-1,-71,-1,-68,-1,-66,-1,-63,-1,-60,-1,-58,-1,-55,-1,-53,-1,-50,-1,-47,-1,10,-1,12,-1,15,-1,18,-1,20,-1,23,-1,25,-1,28,-1,31,-1,33,-1,36,-1,38,-1,41,-1,101,-1,103,-1,111,-1,114,-1,116,-1,132,-1,-79,2,-76,2,-73,2,-71,2,-68,2,-66,2,-63,2,-60,2,-58,2,-55,2,-53,2,10,2,12,2,15,2,18,2,20,2,23,2,26,2,28,2,31,2,33,2,36,2,39,2,41,2,44,2,101,2,104,2,111,2,114,2,117,2,-76,4,-73,4,-70,4,-68,4,-65,4,-63,4,-60,4,-57,4,-55,4,-52,4,-8,4,10,4,13,4,16,4,18,4,21,4,23,4,26,4,29,4,31,4,34,4,36,4,39,4,42,4,44,4,47,4,96,4,102,4,115,4,117,4,-75,7,-73,7,-70,7,-67,7,-65,7,-62,7,-60,7,-10,7,-7,7,-4,7,-2,7,1,7,3,7,6,7,9,7,11,7,14,7,16,7,19,7,22,7,24,7,27,7,30,7,32,7,35,7,37,7,40,7,43,7,45,7,48,7,100,7,-75,10,-69,10,-67,10,-64,10,-61,10,-11,10,-9,10,-6,10,-3,10,-1,10,2,10,5,10,7,10,10,10,12,10,15,10,18,10,20,10,23,10,26,10,28,10,31,10,34,10,36,10,39,10,42,10,44,10,47,10,49,10,78,10,123,10,-84,12,-15,12,-12,12,-10,12,-7,12,-4,12,-2,12,1,12,4,12,6,12,9,12,12,12,14,12,17,12,20,12,22,12,25,12,27,12,30,12,33,12,35,12,38,12,41,12,75,12,78,12,99,12,105,12,107,12,-91,15,-89,15,-86,15,-16,15,-13,15,-11,15,-8,15,-5,15,-3,15,0,15,3,15,6,15,8,15,11,15,14,15,16,15,19,15,22,15,24,15,27,15,30,15,32,15,35,15,38,15,41,15,43,15,46,15,49,15,75,15,78,15,100,15,102,15,105,15,108,15,121,15,-101,17,-98,17,-96,17,-93,17,-90,17,-14,17,-11,17,-8,17,-6,17,-3,17,0,17,3,17,5,17,8,17,11,17,13,17,16,17,19,17,22,17,24,17,27,17,30,17,33,17,35,17,38,17,43,17,46,17,49,17,52,17,54,17,73,17,76,17,79,17,82,17,95,17,98,17,101,17,103,17,106,17,-105,20,-103,20,-100,20,-97,20,-89,20,-75,20,-14,20,-11,20,-8,20,-6,20,-3,20,0,20,3,20,5,20,8,20,11,20,14,20,16,20,19,20,22,20,25,20,28,20,30,20,33,20,36,20,41,20,44,20,47,20,50,20,52,20,55,20,75,20,77,20,80,20,83,20,86,20,94,20,97,20,99,20,102,20,105,20,111,20,-104,23,-101,23,-98,23,-81,23,-14,23,-11,23,-8,23,-5,23,-3,23,0,23,3,23,6,23,9,23,12,23,14,23,17,23,20,23,23,23,26,23,28,23,31,23,34,23,40,23,42,23,45,23,48,23,51,23,54,23,57,23,59,23,71,23,73,23,76,23,79,23,82,23,85,23,88,23,90,23,93,23,96,23,99,23,102,23,104,23,107,23,110,23,113,23,-111,25,-108,25,-105,25,-102,25,-100,25,-13,25,-10,25,-8,25,-5,25,-2,25,1,25,4,25,7,25,10,25,13,25,15,25,18,25,21,25,24,25,27,25,30,25,33,25,38,25,41,25,44,25,47,25,50,25,56,25,61,25,67,25,70,25,73,25,76,25,79,25,81,25,84,25,87,25,90,25,93,25,96,25,99,25,102,25,104,25,107,25,110,25,113,25,116,25,119,25,-109,28,-107,28,-104,28,-101,28,-98,28,-12,28,-10,28,-7,28,-4,28,-1,28,2,28,5,28,8,28,11,28,14,28,17,28,20,28,23,28,26,28,29,28,32,28,38,28,40,28,43,28,46,28,52,28,55,28,58,28,61,28,64,28,67,28,70,28,73,28,76,28,79,28,82,28,85,28,87,28,90,28,93,28,96,28,99,28,102,28,105,28,108,28,111,28,114,28,117,28,120,28,-111,30,-108,30,-105,30,-102,30,-99,30,-96,30,-93,30,-90,30,-87,30,-84,30,-8,30,-5,30,-2,30,1,30,4,30,7,30,10,30,13,30,16,30,22,30,25,30,28,30,31,30,34,30,37,30,40,30,43,30,46,30,49,30,52,30,55,30,58,30,61,30,64,30,67,30,70,30,73,30,76,30,79,30,82,30,85,30,88,30,91,30,94,30,97,30,100,30,103,30,106,30,109,30,112,30,115,30,118,30,-115,33,-112,33,-109,33,-106,33,-102,33,-99,33,-96,33,-93,33,-90,33,-87,33,-84,33,-81,33,-6,33,-3,33,0,33,3,33,6,33,9,33,37,33,40,33,43,33,46,33,49,33,53,33,56,33,59,33,62,33,65,33,68,33,71,33,74,33,77,33,80,33,84,33,87,33,90,33,93,33,96,33,99,33,102,33,105,33,108,33,111,33,115,33,118,33,121,33,130,33,133,33,-119,36,-116,36,-113,36,-110,36,-106,36,-103,36,-100,36,-97,36,-94,36,-90,36,-87,36,-84,36,-81,36,-78,36,-1,36,2,36,5,36,9,36,37,36,41,36,44,36,47,36,50,36,53,36,57,36,60,36,63,36,66,36,69,36,73,36,76,36,79,36,82,36,85,36,89,36,92,36,95,36,98,36,101,36,105,36,108,36,111,36,114,36,117,36,127,36,137,36,140,36,-120,38,-117,38,-114,38,-111,38,-107,38,-104,38,-101,38,-97,38,-94,38,-91,38,-87,38,-84,38,-81,38,-77,38,-8,38,-5,38,-1,38,22,38,28,38,32,38,35,38,38,38,42,38,45,38,48,38,55,38,58,38,62,38,65,38,68,38,71,38,75,38,78,38,81,38,85,38,88,38,91,38,95,38,98,38,101,38,105,38,108,38,111,38,114,38,118,38,128,38,141,38,-122,41,-118,41,-115,41,-111,41,-108,41,-104,41,-101,41,-98,41,-94,41,-91,41,-87,41,-84,41,-80,41,-77,41,-74,41,-8,41,-5,41,-1,41,9,41,16,41,23,41,26,41,30,41,33,41,36,41,40,41,43,41,47,41,57,41,60,41,64,41,67,41,71,41,74,41,78,41,81,41,84,41,88,41,91,41,95,41,98,41,102,41,105,41,109,41,112,41,115,41,119,41,122,41,126,41,129,41,-123,43,-119,43,-116,43,-112,43,-108,43,-105,43,-101,43,-98,43,-94,43,-91,43,-87,43,-83,43,-80,43,-76,43,-73,43,-8,43,-5,43,-1,43,3,43,6,43,13,43,17,43,20,43,24,43,28,43,42,43,45,43,53,43,56,43,60,43,63,43,67,43,70,43,74,43,78,43,81,43,85,43,88,43,92,43,96,43,99,43,103,43,106,43,110,43,113,43,117,43,121,43,124,43,128,43,131,43,142,43,-124,46,-120,46,-116,46,-113,46,-109,46,-105,46,-101,46,-98,46,-94,46,-90,46,-86,46,-83,46,-79,46,-75,46,-71,46,-68,46,-64,46,-60,46,0,46,3,46,7,46,11,46,15,46,18,46,22,46,26,46,30,46,41,46,45,46,48,46,56,46,60,46,63,46,67,46,71,46,75,46,78,46,82,46,86,46,89,46,93,46,97,46,101,46,104,46,108,46,112,46,116,46,119,46,123,46,127,46,131,46,134,46,-121,49,-117,49,-113,49,-109,49,-105,49,-101,49,-97,49,-94,49,-90,49,-86,49,-82,49,-78,49,-74,49,-70,49,-66,49,-58,49,-54,49,-3,49,1,49,5,49,9,49,13,49,17,49,21,49,24,49,28,49,32,49,36,49,40,49,44,49,48,49,52,49,56,49,60,49,64,49,68,49,72,49,76,49,79,49,83,49,87,49,91,49,95,49,99,49,103,49,107,49,111,49,115,49,119,49,123,49,127,49,131,49,135,49,138,49,142,49,-126,51,-122,51,-118,51,-114,51,-109,51,-105,51,-101,51,-97,51,-93,51,-89,51,-85,51,-80,51,-76,51,-72,51,-68,51,-64,51,-60,51,-2,51,7,51,11,51,15,51,19,51,23,51,27,51,32,51,36,51,40,51,44,51,48,51,52,51,57,51,61,51,65,51,69,51,73,51,77,51,81,51,86,51,90,51,94,51,98,51,102,51,106,51,110,51,115,51,119,51,123,51,127,51,131,51,135,51,140,51,-127,54,-123,54,-118,54,-114,54,-110,54,-105,54,-101,54,-96,54,-92,54,-88,54,-83,54,-79,54,-74,54,-70,54,-66,54,-61,54,-8,54,9,54,14,54,18,54,23,54,27,54,31,54,36,54,40,54,45,54,49,54,53,54,58,54,62,54,67,54,71,54,75,54,80,54,84,54,89,54,93,54,97,54,102,54,106,54,111,54,115,54,119,54,124,54,128,54,133,54,137,54,159,54,-128,56,-124,56,-119,56,-114,56,-110,56,-105,56,-100,56,-95,56,-91,56,-77,56,-72,56,-67,56,-63,56,13,56,22,56,27,56,31,56,36,56,41,56,46,56,50,56,55,56,60,56,64,56,69,56,74,56,78,56,83,56,88,56,93,56,97,56,102,56,107,56,111,56,116,56,121,56,125,56,130,56,135,56,158,56,163,56,-160,59,-155,59,-135,59,-130,59,-124,59,-119,59,-114,59,-109,59,-104,59,-99,59,-74,59,-64,59,7,59,12,59,17,59,27,59,32,59,37,59,42,59,47,59,52,59,57,59,62,59,67,59,72,59,77,59,83,59,88,59,93,59,98,59,103,59,108,59,113,59,118,59,123,59,128,59,133,59,138,59,153,59,-164,62,-158,62,-153,62,-147,62,-142,62,-136,62,-131,62,-125,62,-120,62,-114,62,-109,62,-103,62,-98,62,-76,62,-49,62,-43,62,6,62,11,62,17,62,22,62,28,62,33,62,39,62,44,62,50,62,55,62,61,62,66,62,71,62,77,62,82,62,88,62,93,62,99,62,104,62,110,62,115,62,121,62,126,62,132,62,137,62,143,62,148,62,153,62,164,62,170,62,-156,64,-150,64,-144,64,-138,64,-132,64,-126,64,-120,64,-114,64,-108,64,-102,64,-96,64,-90,64,-84,64,-72,64,-66,64,-49,64,-43,64,-19,64,11,64,17,64,29,64,35,64,41,64,47,64,53,64,59,64,65,64,71,64,77,64,83,64,89,64,95,64,101,64,107,64,113,64,119,64,125,64,131,64,137,64,143,64,149,64,155,64,161,64,166,64,172,64,-180,67,-173,67,-160,67,-154,67,-147,67,-140,67,-134,67,-127,67,-121,67,-114,67,-107,67,-101,67,-94,67,-88,67,-68,67,-48,67,-41,67,-35,67,18,67,25,67,31,67,38,67,51,67,58,67,64,67,71,67,77,67,84,67,91,67,97,67,104,67,110,67,117,67,124,67,130,67,137,67,143,67,150,67,157,67,163,67,170,67,176,67,-158,69,-150,69,-143,69,-128,69,-121,69,-113,69,-106,69,-99,69,-91,69,-84,69,-77,69,-69,69,-47,69,-40,69,-32,69,-25,69,20,69,27,69,64,69,71,69,79,69,86,69,93,69,101,69,108,69,116,69,123,69,130,69,138,69,145,69,153,69,160,69,167,69,175,69,-121,72,-113,72,-87,72,-79,72,-54,72,-45,72,-37,72,-29,72,72,72,89,72,98,72,106,72,114,72,123,72,140,72,148,72,-111,75,-82,75,-53,75,-43,75,-33,75,-23,75,94,75,104,75,-86,77,-63,77,-51,77,-39,77,-27,77,-92,80,-77,80,-63,80,-48,80,-33,80,-18,80,26,80,99,80,-76,82,-41,82,-24,82];
  var TAU = Math.PI * 2, RAD = Math.PI / 180;

  var THEMES = {
    dark:  { bg0: '#0E0306', bg1: '#030204', ink: '205,135,150', soft: '225,180,190', red: '255,36,62', node: '#0A0507', k: 1, glow: 'lighter' },
    light: { bg0: '#FBFAFB', bg1: '#D5DADF', ink: '82,86,98', soft: '80,82,92', red: '222,40,58', node: '#F4F4F6', k: 1.15, glow: 'source-over' }
  };

  var DEFAULTS = {
    theme: null,          // 'dark' or 'light'; if empty, read from <html data-theme>
    scrollTheme: false,   // true: dark at the top, wave into light past the middle of the page
    intensity: 1,         // 0.5 subtle, 1 as designed
    speed: 1,
    scroller: null        // CSS selector if an inner element scrolls instead of the page
  };

  function seeded(seed) {
    return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  }

  function create(options) {
    var o = {}, k;
    for (k in DEFAULTS) o[k] = DEFAULTS[k];
    for (k in options) o[k] = options[k];
    var name = o.theme || (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
    if (o.scrollTheme) name = 'dark';

    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:-1;pointer-events:none';
    document.body.appendChild(canvas);
    var main = canvas.getContext('2d');
    var buffer = document.createElement('canvas'), bctx = buffer.getContext('2d');
    var ctx = main, T = THEMES[name];

    var scrollEl = o.scroller ? document.querySelector(o.scroller) : null;
    var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var W = 0, H = 0, U = 1, dpr = 1;
    var time = 0, flow = 0, scrollPx = 0, progress = 0, velocity = 0, last = 0, raf = 0, alive = true;
    var wipe = null;                                   // { to, t }

    /* ---------- fixed random content ---------- */
    var rnd = seeded(7), i, j;
    var drops = [];
    for (i = 0; i < 34; i++) {
      drops.push({ x: (rnd() - 0.5) * 250 * (i < 24 ? 0.85 : 1.15), off: rnd(), v: 0.07 + rnd() * 0.13,
                   n: 4 + Math.floor(rnd() * 9), s: 7 + rnd() * 6, bits: Math.floor(rnd() * 1e6) });
    }
    var wire = [], links = [];
    for (i = 0; i < 52; i++) {                         // evenly spread points on a sphere
      var wy = 1 - 2 * (i + 0.5) / 52, wr = Math.sqrt(1 - wy * wy), wa = i * 2.39996;
      wire.push([Math.cos(wa) * wr, wy, Math.sin(wa) * wr]);
    }
    for (i = 0; i < wire.length; i++) for (j = i + 1; j < wire.length; j++) {
      var d = Math.hypot(wire[i][0] - wire[j][0], wire[i][1] - wire[j][1], wire[i][2] - wire[j][2]);
      if (d < 0.68) links.push([i, j]);
    }
    var globe = [];
    for (i = 0; i < LAND.length; i += 2) {
      var lo = LAND[i] * RAD, la = LAND[i + 1] * RAD;
      globe.push([Math.cos(la) * Math.sin(lo), -Math.sin(la), Math.cos(la) * Math.cos(lo)]);
    }
    var blocks = [[-575, -300, 7], [-540, 95, 16], [330, 5, 12], [500, 110, 14], [270, -335, 6]].map(function (b) {
      var widths = [];
      for (var n = 0; n < b[2]; n++) widths.push(14 + rnd() * 52);
      return { x: b[0], y: b[1], w: widths };
    });

    /* ---------- drawing helpers ---------- */
    function ink(a) { return 'rgba(' + T.ink + ',' + clamp(a * T.k * o.intensity) + ')'; }
    function soft(a) { return 'rgba(' + T.soft + ',' + clamp(a * T.k * o.intensity) + ')'; }
    function red(a) { return 'rgba(' + T.red + ',' + clamp(a * o.intensity) + ')'; }
    function clamp(a) { return Math.max(0, Math.min(1, a)); }
    function poly(p, close) {
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      for (var n = 2; n < p.length; n += 2) ctx.lineTo(p[n], p[n + 1]);
      if (close) ctx.closePath();
      ctx.stroke();
    }
    function ring(x, y, r, a0, a1) { ctx.beginPath(); ctx.arc(x, y, r, a0 || 0, a1 === undefined ? TAU : a1); ctx.stroke(); }
    function oval(x, y, rx, ry, rot, a0, a1) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, a0 || 0, a1 === undefined ? TAU : a1); ctx.stroke(); }
    function disc(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
    function glow(x, y, rx, ry, a) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx);
      var g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, red(a)); g.addColorStop(1, red(0));
      ctx.fillStyle = g; ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore();
    }
    /* place a group relative to the screen: ax, ay are 0..1 anchors; dx, dy are design units */
    function at(x, y, scale, fn) {
      ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); fn(); ctx.restore();
    }

    /* ---------- scene pieces ---------- */
    function floor() {
      var side, n;
      for (side = -1; side <= 1; side += 2) {
        for (n = 0; n < 26; n++) {
          var z = ((n / 26 + flow * 0.12) % 1), zz = z * z;
          var lane = (n * 7) % 5;
          var x = W / 2 + side * (W * 0.22 + zz * W * 0.36 + lane * 26 * U * (0.4 + z));
          var y = H * 0.72 + zz * H * 0.34;
          ctx.save(); ctx.translate(x, y); ctx.rotate(-side * 0.42);
          ctx.fillStyle = n % 9 === 0 ? red(0.55 * z) : ink(0.2 * z);
          ctx.fillRect(-30 * U * z, 0, 62 * U * z + 4, 5 * U * z + 1);
          ctx.restore();
        }
      }
    }

    function frame_() {
      ctx.lineWidth = 1;
      ctx.strokeStyle = ink(0.12);
      poly([0, H / 2, W, H / 2]);
      poly([W / 2, H * 0.78, W / 2, H]);
      blocks.forEach(function (b, bi) {
        at(W / 2 + b.x * (W / 1280), H / 2 + b.y * (H / 720), U, function () {
          for (var n = 0; n < b.w.length; n++) {
            ctx.fillStyle = soft(0.13 + 0.12 * Math.max(0, Math.sin(time * 1.4 - n * 0.7 + bi)));
            ctx.fillRect(0, n * 7, b.w[n], 2);
          }
        });
      });
      for (var n = 0; n < 6; n++) {                    // horizontal data glints
        var gy = H * (0.12 + n * 0.15), gx = ((n * 0.37 + flow * (0.04 + n * 0.006)) % 1.3 - 0.15) * W;
        var g = ctx.createLinearGradient(gx, 0, gx + 90 * U, 0);
        g.addColorStop(0, red(0)); g.addColorStop(0.5, red(0.4)); g.addColorStop(1, red(0));
        ctx.fillStyle = g; ctx.fillRect(gx, gy, 90 * U, 3 * U);
      }
    }

    function platform() {
      var a = name === 'light' && !wipe ? 0.45 : 1;
      if (T === THEMES.light) a = 0.45;
      for (var n = 0; n < 6; n++) {
        var rx = 90 + n * 48;
        ctx.lineWidth = n % 2 ? 1 : 3; ctx.strokeStyle = ink((0.34 - n * 0.035) * a);
        oval(0, 218, rx, rx * 0.21);
        ctx.lineWidth = 3; ctx.strokeStyle = red((0.75 - n * 0.08) * a);
        var s = time * (n % 2 ? -0.5 : 0.35) + n * 1.9;
        oval(0, 218, rx, rx * 0.21, 0, s, s + 0.45);
      }
      ctx.setLineDash([2, 6]); ctx.lineWidth = 9; ctx.strokeStyle = ink(0.2 * a);
      ctx.lineDashOffset = -time * 14; oval(0, 218, 355, 76, 0, 0, Math.PI);
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
    }

    function circuits() {
      var m, n, pulse = 0;
      var traces = [
        [[96, -360], [96, -268], [48, -216], [48, -140]],
        [[78, -360], [78, -275], [32, -228], [32, -165]],
        [[60, -360], [60, -283], [18, -240], [18, -195]],
        [[148, -52], [196, -52], [228, -20], [288, -20]],
        [[160, 18], [215, 18], [250, 45], [282, 45]],
        [[155, 32], [200, 32], [232, 60], [250, 60]],
        [[182, -100], [182, -52], [150, -20]],
        [[170, -95], [170, -58], [140, -30]],
        [[70, 190], [70, 250], [30, 292], [30, 360]],
        [[46, 205], [46, 268], [10, 300], [10, 360]]
      ];
      ctx.lineWidth = 1;
      for (m = -1; m <= 1; m += 2) {
        for (n = 0; n < 4; n++) {                      // chevrons above and below the core
          ctx.strokeStyle = ink(0.34 - n * 0.055);
          poly([m * (55 - n * 6), -72 + n * 7, m * (118 - n * 9), -165 + n * 9, m * (218 - n * 16), -165 + n * 9, m * (112 - n * 8), -45 + n * 4]);
          poly([m * (55 - n * 6), 72 - n * 7, m * (125 - n * 9), 163 - n * 9, m * (218 - n * 16), 163 - n * 9, m * (112 - n * 8), 45 - n * 4]);
        }
        traces.forEach(function (t, ti) {
          var flat = [];
          t.forEach(function (p) { flat.push(m * p[0], p[1]); });
          ctx.strokeStyle = ink(0.38); poly(flat);
          var end = t[t.length - 1];
          if (ti > 2 && ti < 8) ring(m * end[0], end[1], 3);
          var u = ((flow * 0.45 + ti * 0.23 + (m > 0 ? 0.5 : 0)) % 1) * (t.length - 1);
          var s = Math.floor(u), f = u - s;
          pulse = t[s + 1];
          ctx.fillStyle = red(0.95);
          disc(m * (t[s][0] + (pulse[0] - t[s][0]) * f), t[s][1] + (pulse[1] - t[s][1]) * f, 2.2);
        });
      }
    }

    function shields(alpha) {
      for (var m = -1; m <= 1; m += 2) {
        at(m * 132, -5, 1, function () {
          ctx.lineWidth = 1.2; ctx.strokeStyle = ink(0.45 * alpha);
          ring(0, 0, 44 + Math.sin(time * 1.5) * 2);
          function shape(s) {
            ctx.beginPath(); ctx.moveTo(0, -30 * s); ctx.lineTo(26 * s, -20 * s);
            ctx.quadraticCurveTo(25 * s, 17 * s, 0, 31 * s);
            ctx.quadraticCurveTo(-25 * s, 17 * s, -26 * s, -20 * s); ctx.closePath();
          }
          shape(1); ctx.stroke();
          shape(0.72); ctx.fillStyle = ink(0.16 * alpha); ctx.fill(); ctx.stroke();
        });
      }
    }

    function rain() {
      var light = T === THEMES.light;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      drops.forEach(function (d, di) {
        var head = ((d.off + flow * d.v) % 1) * 760 - 330;
        ctx.strokeStyle = red(0.1); ctx.lineWidth = 1; poly([d.x, head - d.n * 17 - 30, d.x, head]);
        ctx.font = '700 ' + d.s.toFixed(0) + 'px "JetBrains Mono", ui-monospace, monospace';
        for (var n = 0; n < d.n; n++) {
          var y = head - n * 17;
          if (y < -350 || y > (light ? 360 : 215)) continue;
          var a = (1 - n / d.n) * 0.95;
          if (light) a *= clamp((Math.abs(y) - 20) / 150);   // keep the bright centre clear
          ctx.fillStyle = red(a);
          var bit = (d.bits >> ((n + Math.floor(time * 3 + di)) % 18)) & 3;
          if (bit === 3) ctx.fillRect(d.x - 1.5, y - 3, 3, 6); else ctx.fillText(bit & 1 ? '1' : '0', d.x, y);
          if (n === 0) glow(d.x, y, 13, 13, a * 0.55);
        }
      });
    }

    function arcs() {
      var beat = 0.75 + 0.25 * Math.sin(time * 2.2);
      for (var m = -1; m <= 1; m += 2) {
        var base = m > 0 ? 0 : Math.PI;
        ctx.lineWidth = 8; ctx.strokeStyle = red(0.09); ring(0, 0, 312, base - 0.55, base + 0.55);
        ctx.lineWidth = 2; ctx.strokeStyle = red(0.4); ring(0, 0, 312, base - 0.45, base + 0.45);
        ctx.lineWidth = 14; ctx.strokeStyle = ink(0.06); ring(m * 60, 0, 470, base - 0.78, base + 0.78);
        ctx.lineWidth = 1; ctx.strokeStyle = ink(0.2); ring(m * 60, 0, 488, base - 0.7, base + 0.7);
        glow(m * 312, 0, 95 * beat, 5, 0.9);
        glow(m * 312, 0, 9, 48 * beat, 0.85);
      }
    }

    function drawGlobe() {
      var R = 122, rot = time * 0.22 + progress * 4.2, tilt = 0.32;
      var cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
      function project(p) {
        var x = p[0] * cr + p[2] * sr, z = -p[0] * sr + p[2] * cr;
        return [x * R, (p[1] * ct - z * st) * R, p[1] * st + z * ct];
      }
      ctx.lineWidth = 1; ctx.strokeStyle = soft(0.45); ring(0, 0, R);
      ctx.strokeStyle = soft(0.28);
      oval(0, 8, R * 1.34, R * 0.3, -0.2); oval(0, -4, R * 1.2, R * 0.42, 0.14);
      var n, p;
      for (n = 0; n < globe.length; n++) {
        p = project(globe[n]);
        if (p[2] < 0) continue;
        var s = 1.3 + p[2] * 1.5;
        ctx.fillStyle = soft(0.22 + p[2] * 0.5);
        ctx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s);
      }
      var w = wire.map(project);
      ctx.lineWidth = 0.7;
      links.forEach(function (l) {
        var a = w[l[0]], b = w[l[1]], z = (a[2] + b[2]) / 2;
        if (z < 0) return;
        ctx.strokeStyle = soft(0.08 + z * 0.2); poly([a[0], a[1], b[0], b[1]]);
      });
      w.forEach(function (q) { if (q[2] > 0) { ctx.fillStyle = red(0.25 + q[2] * 0.55); disc(q[0], q[1], 1.7); } });
      var sa = time * 0.7, sx = Math.cos(sa) * R * 1.34, sy = Math.sin(sa) * R * 0.3;
      var c = Math.cos(-0.2), s2 = Math.sin(-0.2);
      ctx.fillStyle = red(1); disc(sx * c - sy * s2, 8 + sx * s2 + sy * c, 2.4);
    }

    function icon(type, x, y) {
      ctx.save(); ctx.translate(x, y); ctx.lineWidth = 1.2; ctx.strokeStyle = soft(0.8);
      if (type === 0) poly([0, -6, 5, -4, 4, 3, 0, 6, -4, 3, -5, -4], true);                       // shield
      else if (type === 1) { poly([-5, -4, 5, -4, 5, 3, -5, 3], true); poly([-3, 6, 3, 6]); }      // screen
      else if (type === 2) { ring(0, -3, 2.6); ring(0, 6, 5, Math.PI, TAU); }                      // user
      else { poly([-4, -1, 4, -1, 4, 5, -4, 5], true); ring(0, -1, 2.8, Math.PI, TAU); }           // lock
      ctx.restore();
    }

    function network() {
      ctx.lineWidth = 1; ctx.strokeStyle = soft(0.2); ring(14, 2, 112);
      for (var n = 0; n < globe.length; n += 3) {      // faint globe behind the nodes
        var p = globe[n], r = -time * 0.1 - progress * 2;
        var x = p[0] * Math.cos(r) + p[2] * Math.sin(r), z = -p[0] * Math.sin(r) + p[2] * Math.cos(r);
        if (z > 0) { ctx.fillStyle = soft(0.08 + z * 0.14); ctx.fillRect(14 + x * 108, 2 + p[1] * 108, 1.6, 1.6); }
      }
      var nodes = [[-106, -18, 17, 0], [12, -54, 10, 1], [-52, -44, 8, 2], [80, -50, 15, -1], [-72, 52, 11, 3],
                   [8, 80, 7, 2], [58, 34, 9, 1], [-100, 62, 7, 3]];
      nodes.forEach(function (q, qi) {
        var bob = Math.sin(time + qi) * 3, qx = q[0], qy = q[1] + bob;
        ctx.lineWidth = 1; ctx.strokeStyle = soft(0.35); poly([0, 0, qx, qy]);
        var u = (time * 0.35 + qi * 0.19) % 1;
        ctx.fillStyle = red(1 - u * 0.4); disc(qx * u, qy * u, 2);
        ctx.fillStyle = T.node; disc(qx, qy, q[2]);
        ctx.strokeStyle = q[3] < 2 ? red(0.7) : soft(0.55); ring(qx, qy, q[2]);
        if (q[3] >= 0) icon(q[3], qx, qy);
        else { ctx.fillStyle = red(0.9); disc(qx, qy, 7 + Math.sin(time * 3)); ctx.strokeStyle = red(0.35); ring(qx, qy, 21 + (time * 8 % 9)); }
        if (qi === 0) { ctx.strokeStyle = soft(0.35); ring(qx, qy, q[2] + 5); }
      });
      ctx.fillStyle = T.node; disc(0, 0, 27);
      ctx.lineWidth = 2; ctx.strokeStyle = red(0.85); ring(0, 0, 27, time, time + 4.8);
      ctx.lineWidth = 1; ctx.strokeStyle = soft(0.4); ring(0, 0, 33);
      ctx.fillStyle = red(1); ctx.font = '700 25px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('AI', 0, 1);
    }

    function radar() {
      var R = 80, a = time * 1.5 + progress * 6, n;
      ctx.lineWidth = 1; ctx.strokeStyle = ink(0.4);
      ring(0, 0, R); ring(0, 0, R * 0.74); ring(0, 0, R * 0.5); ring(0, 0, R * 0.24);
      poly([-R - 8, 0, R + 8, 0]); poly([0, -R - 8, 0, R + 8]);
      for (n = 0; n < 24; n++) {
        ctx.fillStyle = red(0.5 * Math.pow(1 - n / 24, 2));
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * 0.92, a - (n + 1) * 0.045, a - n * 0.045); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = red(0.9); poly([0, 0, Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92]);
      ctx.fillStyle = red(1); disc(0, 0, 3);
    }

    function fingerprint() {
      var n;
      ctx.lineWidth = 1; ctx.strokeStyle = ink(0.45); ring(0, 0, 58);
      ctx.strokeStyle = ink(0.22); ring(0, 0, 66);
      for (var mx = -1; mx <= 1; mx += 2) for (var my = -1; my <= 1; my += 2) {
        ctx.strokeStyle = ink(0.55); poly([mx * 70, my * 56, mx * 70, my * 70, mx * 56, my * 70]);
      }
      var scan = Math.sin(time * 1.3) * 40;
      ctx.lineWidth = 1.5;
      for (n = 1; n <= 10; n++) {
        var gap = (n * 2.3) % TAU, y = n < 6 ? 5 - n : 0;
        var near = Math.max(0, 1 - Math.abs(scan - (y - n * 4)) / 18);
        ctx.strokeStyle = near > 0 ? red(0.5 + near * 0.5) : soft(0.55);
        oval(0, y, n * 2.9, n * 4.1, 0.08, gap + 0.5, gap + (n > 7 ? 4.6 : 5.8));
      }
      glow(0, scan, 52, 3, 0.8);
    }


    /* ---------- scene 2: monitor ---------- */
    function worldMap() {
      var n, x, y;
      ctx.lineWidth = 1; ctx.strokeStyle = ink(0.14);
      for (n = -3; n <= 3; n++) poly([-285, n * 42 - 25, 285, n * 42 - 25]);
      for (n = -6; n <= 6; n++) poly([n * 47, -170, n * 47, 120]);
      var sweep = ((time * 0.16) % 1) * 600 - 300;
      for (n = 0; n < LAND.length; n += 2) {
        x = LAND[n] * 1.55; y = -LAND[n + 1] * 1.65 - 10;
        if (LAND[n + 1] < -60) continue;
        var hot = Math.max(0, 1 - Math.abs(x - sweep) / 45);
        ctx.fillStyle = hot > 0 ? red(0.4 + hot * 0.6) : soft(0.45);
        ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
      }
      var cities = [[-74, 40], [-46, -23], [0, 51], [37, 55], [77, 28], [121, 31], [151, -33], [28, -26], [-122, 37]];
      var routes = [[0, 2], [3, 2], [5, 8], [4, 6], [1, 7], [5, 4], [3, 0]];
      function pt(c) { return [c[0] * 1.55, -c[1] * 1.65 - 10]; }
      routes.forEach(function (r, ri) {
        var a = pt(cities[r[0]]), b = pt(cities[r[1]]);
        var mx = (a[0] + b[0]) / 2, my = Math.min(a[1], b[1]) - 55;
        ctx.lineWidth = 1; ctx.strokeStyle = red(0.35);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(mx, my, b[0], b[1]); ctx.stroke();
        var u = (flow * 0.3 + ri * 0.29) % 1;
        for (var t = 0; t < 8; t++) {
          var v = u - t * 0.025; if (v < 0) break;
          var i1 = 1 - v;
          ctx.fillStyle = red(1 - t / 8);
          disc(i1 * i1 * a[0] + 2 * i1 * v * mx + v * v * b[0], i1 * i1 * a[1] + 2 * i1 * v * my + v * v * b[1], 3 - t * 0.28);
        }
      });
      cities.forEach(function (c, ci) {
        var p = pt(c), u = (time * 0.6 + ci * 0.37) % 1;
        ctx.fillStyle = red(1); disc(p[0], p[1], 2.8);
        ctx.strokeStyle = red(0.8 * (1 - u)); ring(p[0], p[1], 3 + u * 18);
      });
    }
    function bars() {
      ctx.lineWidth = 1; ctx.strokeStyle = ink(0.4); poly([-110, -75, -110, 70, 115, 70]);
      for (var n = 0; n < 15; n++) {
        var h = 20 + 105 * Math.abs(Math.sin(n * 0.83 + time * 0.9 + progress * 7) * Math.cos(n * 0.31 + time * 0.4));
        ctx.fillStyle = n % 4 === 2 ? red(0.8) : soft(0.35); ctx.fillRect(-102 + n * 14.4, 68 - h, 9, h);
        ctx.fillStyle = red(0.9); ctx.fillRect(-102 + n * 14.4, 62 - h, 9, 2);
      }
    }
    function alertSign() {
      for (var n = 0; n < 3; n++) { var u = (time * 0.45 + n / 3) % 1; ctx.lineWidth = 1.5; ctx.strokeStyle = red(0.6 * (1 - u)); ring(0, 5, 40 + u * 70); }
      ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = red(0.95);
      poly([0, -46, 48, 36, -48, 36], true);
      ctx.lineWidth = 1; ctx.strokeStyle = soft(0.45); poly([0, -62, 63, 45, -63, 45], true);
      ctx.fillStyle = red(0.7 + 0.3 * Math.sin(time * 5)); ctx.fillRect(-4, -18, 8, 30); disc(0, 23, 4.5);
    }
    function waveform() {
      ctx.lineWidth = 1; ctx.strokeStyle = ink(0.22);
      for (var n = -2; n <= 2; n++) poly([-120, n * 24, 120, n * 24]);
      for (var line = 0; line < 2; line++) {
        var p = [];
        for (var x = -120; x <= 120; x += 4) {
          var u = x * 0.05 + flow * (line ? 2 : 3.4);
          var spike = Math.pow(Math.max(0, Math.sin(u * 0.55)), 14);
          p.push(x, line ? Math.sin(u) * 14 + 22 : Math.sin(u * 7) * spike * 48 + Math.sin(u * 2) * 3 - 8);
        }
        ctx.lineWidth = line ? 1 : 2; ctx.strokeStyle = line ? soft(0.5) : red(0.95); poly(p);
      }
    }
    function gauge() {
      var a0 = Math.PI * 0.75, span = Math.PI * 1.5, v = 0.55 + 0.25 * Math.sin(time * 0.8);
      ctx.lineWidth = 10; ctx.strokeStyle = ink(0.2); ring(0, 0, 62, a0, a0 + span);
      ctx.strokeStyle = red(0.85); ring(0, 0, 62, a0, a0 + span * v);
      ctx.lineWidth = 1; ctx.strokeStyle = soft(0.45);
      for (var n = 0; n <= 20; n++) { var a = a0 + span * n / 20; poly([Math.cos(a) * 72, Math.sin(a) * 72, Math.cos(a) * 80, Math.sin(a) * 80]); }
      var na = a0 + span * v; ctx.lineWidth = 2; ctx.strokeStyle = red(1); poly([0, 0, Math.cos(na) * 48, Math.sin(na) * 48]);
      ctx.fillStyle = red(1); disc(0, 0, 5);
    }

    /* ---------- scene 3: investigate ---------- */
    function server(x, y, hot) {
      for (var n = -1; n <= 1; n++) {
        ctx.fillStyle = T.node; ctx.fillRect(x - 20, y + n * 13 - 5, 40, 10);
        ctx.lineWidth = 1; ctx.strokeStyle = hot ? red(0.95) : soft(0.6); ctx.strokeRect(x - 20, y + n * 13 - 5, 40, 10);
        ctx.fillStyle = Math.sin(time * 6 + x + n * 2) > 0 ? red(1) : soft(0.4); disc(x - 13, y + n * 13, 2);
        ctx.fillStyle = soft(0.4); ctx.fillRect(x - 4, y + n * 13 - 1, 18, 2);
      }
    }
    function hostGraph() {
      var hosts = [[-235, -120], [-90, -170], [110, -155], [240, -80], [215, 105], [60, 165], [-125, 145], [-250, 60], [-150, -35], [155, 20]];
      var edges = [[0, 1], [1, 2], [2, 3], [3, 9], [9, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 0], [8, 1], [9, 2], [8, 6]];
      var lx = Math.sin(time * 0.55) * 135, ly = Math.sin(time * 0.9) * 75;
      edges.forEach(function (e, ei) {
        var a = hosts[e[0]], b = hosts[e[1]], u = (flow * 0.25 + ei * 0.17) % 1;
        ctx.lineWidth = 1; ctx.strokeStyle = ink(0.45); poly([a[0], a[1], b[0], b[1]]);
        ctx.fillStyle = red(1); disc(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 2.6);
      });
      hosts.forEach(function (h) {
        var near = Math.hypot(h[0] - lx, h[1] - ly) < 105;
        if (near) glow(h[0], h[1], 45, 45, 0.35);
        server(h[0], h[1], near);
      });
      glow(lx, ly, 85, 85, 0.18);
      ctx.lineWidth = 5; ctx.strokeStyle = red(0.9); ring(lx, ly, 55);
      ctx.lineWidth = 11; poly([lx + 41, ly + 41, lx + 84, ly + 84]);
      ctx.lineWidth = 1; ctx.strokeStyle = soft(0.7); ring(lx, ly, 46, time, time + 4.4); ring(lx, ly, 64);
      poly([lx - 30, ly, lx + 30, ly]); poly([lx, ly - 30, lx, ly + 30]);
    }
    function logStream() {
      ctx.lineWidth = 1; ctx.strokeStyle = ink(0.45); ctx.strokeRect(-115, -80, 230, 160);
      ctx.fillStyle = red(0.8); ctx.fillRect(-115, -80, 56, 4);
      ctx.font = '500 9px "JetBrains Mono", ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      var shift = flow * 22, first = Math.floor(shift / 14);
      for (var n = 0; n < 10; n++) {
        var id = first + n, y = -66 + n * 14 - (shift % 14) + 4;
        var h = ((id * 2654435761) >>> 0).toString(16).slice(0, 6), bad = id % 5 === 0;
        ctx.fillStyle = bad ? red(0.95) : soft(0.7); ctx.fillText('0x' + h, -104, y);
        ctx.fillStyle = bad ? red(0.7) : soft(0.35);
        ctx.fillRect(-48, y - 2, 20 + (id * 37) % 70, 4); ctx.fillRect(66, y - 2, 10 + (id * 13) % 32, 4);
      }
    }
    function database() {
      for (var n = 0; n < 3; n++) {
        var y = -38 + n * 34, on = Math.floor(time * 1.6) % 3 === n;
        ctx.lineWidth = on ? 2.5 : 1.2; ctx.strokeStyle = on ? red(0.95) : soft(0.6);
        oval(0, y, 52, 14); poly([-52, y, -52, y + 24]); poly([52, y, 52, y + 24]); oval(0, y + 24, 52, 14, 0, 0, Math.PI);
      }
      ctx.lineWidth = 1; ctx.strokeStyle = ink(0.35); ring(0, 0, 84, time * 0.5, time * 0.5 + 4);
    }
    function reticle() {
      ctx.lineWidth = 1.5; ctx.strokeStyle = soft(0.55);
      for (var n = 0; n < 4; n++) { var a = time * 0.7 + n * Math.PI / 2; ring(0, 0, 58, a, a + 1); }
      ctx.strokeStyle = red(0.9);
      for (n = 0; n < 4; n++) { a = -time * 1.1 + n * Math.PI / 2; ring(0, 0, 40, a, a + 0.7); }
      poly([-76, 0, -22, 0]); poly([22, 0, 76, 0]); poly([0, -76, 0, -22]); poly([0, 22, 0, 76]);
      ctx.fillStyle = red(1); disc(0, 0, 4 + Math.sin(time * 4) * 2);
    }

    /* ---------- scene 4: detect ---------- */
    function hexPath(x, y, r) {
      ctx.beginPath();
      for (var n = 0; n < 6; n++) { var a = n * Math.PI / 3; if (n) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + r, y); }
      ctx.closePath();
    }
    function hexMatrix() {
      var r = 33;
      for (var c = -5; c <= 5; c++) for (var q = -3; q <= 3; q++) {
        var x = c * r * 1.56, y = q * r * 1.8 + (c & 1 ? r * 0.9 : 0) - 15;
        var dist = Math.hypot(x, y * 1.35);
        if (dist > 285) continue;
        var lit = Math.pow(Math.max(0, Math.sin(dist * 0.028 - flow * 2.2)), 6);
        var flag = ((c * 31 + q * 17 + 200) % 11) === 0;
        hexPath(x, y, r - 4);
        ctx.fillStyle = flag ? red(0.32 + 0.2 * Math.sin(time * 3 + c)) : red(lit * 0.3); ctx.fill();
        ctx.lineWidth = flag || lit > 0.4 ? 1.8 : 1; ctx.strokeStyle = flag || lit > 0.4 ? red(0.9) : ink(0.4); ctx.stroke();
        ctx.fillStyle = flag || lit > 0.4 ? red(1) : soft(0.45); ctx.fillRect(x - 9, y - 1.5, 18, 3);
      }
      var path = [-250, 45, -150, -40, -50, 30, 50, -55, 150, 25, 250, -35];
      ctx.lineWidth = 2; ctx.strokeStyle = red(0.75); ctx.setLineDash([8, 7]); ctx.lineDashOffset = -flow * 26; poly(path);
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
      for (var n = 0; n < path.length; n += 2) { ctx.fillStyle = T.node; disc(path[n], path[n + 1], 7); ctx.lineWidth = 2; ctx.strokeStyle = red(1); ring(path[n], path[n + 1], 7); }
    }
    function bug() {
      ctx.lineWidth = 1; ctx.strokeStyle = ink(0.4); ring(0, 0, 76);
      ctx.strokeStyle = red(0.8); ctx.lineWidth = 3; ring(0, 0, 76, time, time + 1.2);
      ctx.lineWidth = 2; ctx.strokeStyle = red(0.95);
      oval(0, 8, 22, 29); ring(0, -27, 11, Math.PI * 0.9, Math.PI * 2.1); poly([0, -20, 0, 37]);
      for (var m = -1; m <= 1; m += 2) {
        var k = Math.sin(time * 5) * 3;
        poly([m * 20, -6, m * 38, -18 + k]); poly([m * 22, 9, m * 43, 9 - k]); poly([m * 19, 24, m * 37, 39 + k]); poly([m * 6, -36, m * 17, -49]);
      }
    }
    function heat() {
      for (var c = 0; c < 9; c++) for (var q = 0; q < 6; q++) {
        var v = Math.pow(Math.abs(Math.sin(c * 12.9 + q * 78.2 + time * 0.7)), 3);
        ctx.fillStyle = v > 0.55 ? red(v * 0.85) : soft(0.1 + v * 0.3); ctx.fillRect(-103 + c * 23, -68 + q * 23, 19, 19);
      }
    }
    function chain() {
      var p = [-105, 30, -65, -25, -22, 15, 22, -40, 65, 0, 105, -48];
      ctx.lineWidth = 1.5; ctx.strokeStyle = ink(0.55); poly(p);
      var u = (flow * 0.22) % 1 * 5, s = Math.floor(u), f = u - s;
      for (var n = 0; n < 6; n++) { ctx.fillStyle = T.node; disc(p[n * 2], p[n * 2 + 1], 8); ctx.strokeStyle = n <= u ? red(1) : soft(0.55); ring(p[n * 2], p[n * 2 + 1], 8); }
      var x = p[s * 2] + (p[s * 2 + 2] - p[s * 2]) * f, y = p[s * 2 + 1] + (p[s * 2 + 3] - p[s * 2 + 1]) * f;
      glow(x, y, 26, 26, 0.9); ctx.fillStyle = red(1); disc(x, y, 4);
    }
    function dial() {
      for (var n = 0; n < 3; n++) {
        ctx.lineWidth = 7; ctx.strokeStyle = ink(0.18); ring(0, 0, 66 - n * 17);
        ctx.strokeStyle = n === 1 ? soft(0.6) : red(0.85);
        var a = time * (n % 2 ? -0.9 : 0.6) + n; ring(0, 0, 66 - n * 17, a, a + 2.4 + Math.sin(time + n));
      }
      ctx.fillStyle = red(1); disc(0, 0, 7);
    }

    /* ---------- scene 5: respond ---------- */
    function bigShield() {
      var n;
      for (n = 0; n < 3; n++) {
        ctx.lineWidth = n === 1 ? 8 : 1.5; ctx.strokeStyle = n === 1 ? red(0.28) : ink(0.45);
        ctx.setLineDash(n === 1 ? [26, 14] : n === 2 ? [3, 9] : []); ctx.lineDashOffset = time * (n % 2 ? 24 : -16);
        ring(0, -5, 175 + n * 28);
      }
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
      glow(0, -5, 150, 160, 0.28);
      function shape(s) {
        ctx.beginPath(); ctx.moveTo(0, -140 * s - 5); ctx.lineTo(115 * s, -96 * s - 5);
        ctx.quadraticCurveTo(112 * s, 78 * s, 0, 140 * s - 5);
        ctx.quadraticCurveTo(-112 * s, 78 * s, -115 * s, -96 * s - 5); ctx.closePath();
      }
      shape(1); ctx.fillStyle = red(0.07); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = red(0.95); ctx.stroke();
      shape(0.84); ctx.lineWidth = 1.2; ctx.strokeStyle = soft(0.65); ctx.stroke();
      ctx.lineWidth = 9; ctx.strokeStyle = red(0.95); ring(0, -22, 26, Math.PI, TAU); poly([-26, -22, -26, 0]); poly([26, -22, 26, 0]);
      ctx.fillStyle = red(0.9); ctx.fillRect(-42, -2, 84, 62);
      ctx.fillStyle = T.node; disc(0, 22, 9); ctx.fillRect(-3.5, 24, 7, 20);
      for (n = 0; n < 12; n++) {                        // incoming threats stopped at the barrier
        var a = n * 2.39996, u = (flow * 0.28 + n * 0.083) % 1;
        var r = 330 - Math.min(u / 0.75, 1) * 155, x = Math.cos(a) * r, y = Math.sin(a) * r - 5;
        if (u < 0.75) { ctx.lineWidth = 2; ctx.strokeStyle = red(0.8); poly([x, y, x + Math.cos(a) * 24, y + Math.sin(a) * 24]); ctx.fillStyle = red(1); disc(x, y, 3); }
        else { var b = (u - 0.75) * 4; ctx.lineWidth = 2; ctx.strokeStyle = red(1 - b); ring(x, y, 4 + b * 26); glow(x, y, 30, 30, 0.6 * (1 - b)); }
      }
    }
    function playbook() {
      var boxes = [[-35, -80], [-35, -22], [-105, 40], [35, 40]], on = Math.floor(time * 1.3) % 4;
      ctx.lineWidth = 1.2; ctx.strokeStyle = ink(0.6);
      poly([0, -52, 0, -22]); poly([0, 6, 0, 23, -70, 23, -70, 40]); poly([0, 23, 70, 23, 70, 40]);
      boxes.forEach(function (b, n) {
        ctx.fillStyle = n === on ? red(0.28) : T.node; ctx.fillRect(b[0], b[1], 70, 28);
        ctx.strokeStyle = n === on ? red(1) : soft(0.55); ctx.strokeRect(b[0], b[1], 70, 28);
        ctx.fillStyle = soft(0.55); ctx.fillRect(b[0] + 12, b[1] + 10, 46, 3); ctx.fillRect(b[0] + 12, b[1] + 17, 30, 3);
      });
    }
    function checklist() {
      var done = (time * 1.1) % 6;
      for (var n = 0; n < 5; n++) {
        var y = -62 + n * 31;
        ctx.lineWidth = 1.2; ctx.strokeStyle = n < done ? red(0.95) : soft(0.55); ctx.strokeRect(-95, y - 9, 18, 18);
        if (n < done) { ctx.lineWidth = 2.5; poly([-91, y, -87, y + 4, -81, y - 4]); }
        ctx.fillStyle = soft(n < done ? 0.65 : 0.28); ctx.fillRect(-64, y - 6, 90 + (n * 29) % 55, 4); ctx.fillRect(-64, y + 3, 50 + (n * 41) % 60, 3);
      }
    }
    function key() {
      ctx.lineWidth = 1; ctx.strokeStyle = ink(0.45); ring(0, 0, 70); ctx.setLineDash([2, 7]); ring(0, 0, 82); ctx.setLineDash([]);
      ctx.save(); ctx.rotate(-0.75 + Math.sin(time * 0.8) * 0.35); ctx.lineWidth = 5; ctx.strokeStyle = red(0.95);
      ring(-25, 0, 19); poly([-6, 0, 48, 0]); poly([32, 0, 32, 17]); poly([45, 0, 45, 13]); ctx.restore();
    }
    function cloud() {
      ctx.lineWidth = 2; ctx.strokeStyle = soft(0.65);
      ctx.beginPath(); ctx.moveTo(-58, 22);
      ctx.bezierCurveTo(-90, 18, -78, -26, -42, -19); ctx.bezierCurveTo(-34, -60, 28, -58, 34, -22);
      ctx.bezierCurveTo(72, -32, 90, 20, 52, 22); ctx.closePath(); ctx.stroke();
      ctx.strokeStyle = red(0.95); ctx.lineWidth = 3; poly([-16, -4, -3, 9, 22, -17]);
      for (var n = -2; n <= 2; n++) {
        var u = (flow * 0.5 + n * 0.21 + 1) % 1;
        ctx.lineWidth = 1; ctx.strokeStyle = ink(0.4); poly([n * 22, 28, n * 22, 70]);
        ctx.fillStyle = red(1); disc(n * 22, 70 - u * 42, 2.5);
      }
    }

    function coreCentre(themeName) {
      circuits(); shields(themeName === 'light' ? 1 : 0.3); rain();
    }
    var SCENES = {
      core:        { centre: coreCentre, corners: [drawGlobe, network, radar, fingerprint] },
      monitor:     { centre: worldMap,   corners: [bars, alertSign, waveform, gauge] },
      investigate: { centre: hostGraph,  corners: [logStream, reticle, database, radar] },
      detect:      { centre: hexMatrix,  corners: [chain, bug, heat, dial] },
      respond:     { centre: bigShield,  corners: [playbook, key, checklist, cloud] }
    };

    /* Cached layout geometry so rAF never forces per-frame layout reflow */
    var cachedView = 1, cachedMax = 1, cachedNames = [], cachedCentres = [], geometryDirty = true;

    function refreshGeometry() {
      geometryDirty = false;
      var el = scrollEl || document.scrollingElement || document.documentElement;
      cachedView = scrollEl ? el.clientHeight : window.innerHeight;
      cachedMax = Math.max(1, el.scrollHeight - cachedView);

      var marks = document.querySelectorAll('[data-sx-scene]');
      var names = [], centres = [];
      if (marks.length) {
        var origin = scrollEl ? scrollEl.getBoundingClientRect().top : 0;
        var now = scrollEl ? scrollEl.scrollTop : (window.pageYOffset || el.scrollTop || 0);
        for (var n = 0; n < marks.length; n++) {
          var r = marks[n].getBoundingClientRect();
          var id = marks[n].getAttribute('data-sx-scene');
          names.push(SCENES[id] ? id : 'core');
          centres.push(r.top - origin + now + Math.min(r.height, cachedView) / 2);
        }
      } else {
        names = Object.keys(SCENES);
      }
      cachedNames = names;
      cachedCentres = centres;
    }

    /* where the page is between two scenes (zero DOM layout reads per frame) */
    function stage() {
      var names = cachedNames, centres = cachedCentres, pos = progress, n;
      if (centres.length > 0 && names.length === centres.length) {
        var mid = scrollPx + cachedView / 2;
        pos = 0;
        for (n = 0; n < centres.length - 1; n++) {
          if (mid >= centres[n]) {
            pos = n + clamp((mid - centres[n]) / Math.max(1, centres[n + 1] - centres[n]));
          }
        }
      } else {
        names = Object.keys(SCENES);
        pos = progress * (names.length - 1);
      }
      var i0 = Math.min(Math.floor(pos), names.length - 1);
      var f = clamp((pos - i0 - 0.08) / 0.84);
      /* Quintic smootherstep for fluid, imperceptible scene handoff */
      f = f * f * f * (f * (f * 6 - 15) + 10);
      var a = names[i0], b = names[Math.min(i0 + 1, names.length - 1)];
      if (a === b) f = 0;
      return { a: a, b: b, f: f };
    }

    /* draw one scene: w is its visibility 0..1, leaving says which way it is moving */
    function items(sceneName, themeName, w, leaving) {
      if (w <= 0.001) return;
      var s = SCENES[sceneName];
      ctx.save(); ctx.globalAlpha = w;
      ctx.globalCompositeOperation = T.glow;
      var cs = Math.max(U, Math.min(W / 700, H / 720));
      at(W / 2, H / 2, cs * (leaving ? 1 + (1 - w) * 0.7 : 0.45 + 0.55 * w), function () { s.centre(themeName); });
      ctx.globalCompositeOperation = 'source-over';
      var px = Math.max(W * 0.165, 175 * U), py = Math.max(H * 0.245, 175 * U);
      var qx = Math.max(W * 0.15, 105 * U), qy = Math.max(H * 0.245, 105 * U);
      var spots = [[px, py, -1, -1], [W - px + 20 * U, py - 12 * U, 1, -1], [qx, H - qy, -1, 1], [W - qx, H - qy, 1, 1]];
      var narrow = W < 700 ? 0.8 : 1;
      spots.forEach(function (p, n) {
        var away = (1 - w) * 330 * U;
        at(p[0] + p[2] * away, p[1] + p[3] * away * 0.45, U * narrow * (0.7 + 0.3 * w), s.corners[n]);
      });
      ctx.restore();
    }

    /* ---------- one full frame in a given theme ---------- */
    function scene(context, themeName) {
      ctx = context; T = THEMES[themeName];
      var bg = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.72);
      bg.addColorStop(0, T.bg0); bg.addColorStop(1, T.bg1);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = T.glow;
      floor();
      frame_();

      var cs = Math.max(U, Math.min(W / 700, H / 720));
      at(W / 2, H / 2, cs, function () {
        glow(0, -20, 250, 300, themeName === 'dark' ? 0.2 : 0.05);
        platform();
        arcs();
      });
      ctx.globalCompositeOperation = 'source-over';
      var st = stage();
      items(st.a, themeName, 1 - st.f, true);
      items(st.b, themeName, st.f, false);

      var v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
      var edge = themeName === 'dark' ? '0,0,0' : '190,196,204';
      v.addColorStop(0, 'rgba(' + edge + ',0)'); v.addColorStop(1, 'rgba(' + edge + ',0.55)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }

    /* ---------- energy wave ---------- */
    function ribbons(q) {
      ctx = main; T = THEMES.dark;
      var head = q * 2.5 * W, tail = head - 1.5 * W;
      var x0 = Math.max(-20, tail), x1 = Math.min(W + 20, head);
      if (x1 <= x0) return;
      var amp = H * 0.11, step = Math.max(8, W / 110);
      function wy(x, n) {
        return H * 0.55 - (x / W - 0.5) * H * 0.2 + Math.sin(x / W * 6.2 - time * 4 + n * 0.75) * amp * (0.65 + n * 0.12) + (n - 2) * H * 0.018;
      }
      function fadeStroke(r, g, b, a) {
        var gr = ctx.createLinearGradient(tail, 0, head, 0), c = r + ',' + g + ',' + b;
        gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.25, 'rgba(' + c + ',' + a + ')');
        gr.addColorStop(0.8, 'rgba(' + c + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)');
        return gr;
      }
      for (var n = 0; n < 5; n++) {
        var widths = [34, 14, 3], alphas = [0.12, 0.3, 0.95];
        for (var w = 0; w < 3; w++) {
          ctx.lineWidth = widths[w] * Math.max(0.6, U) * (n === 2 ? 1.4 : 0.8);
          ctx.strokeStyle = fadeStroke(255, w === 2 ? 105 : 40, w === 2 ? 105 : 55, alphas[w]);
          ctx.beginPath();
          for (var x = x0; x <= x1; x += step) { if (x === x0) ctx.moveTo(x, wy(x, n)); else ctx.lineTo(x, wy(x, n)); }
          ctx.stroke();
        }
      }
      var jag = seeded(11 + Math.floor(time * 12));
      ctx.lineWidth = 1.6; ctx.strokeStyle = fadeStroke(255, 244, 244, 1);
      ctx.beginPath();
      var first = true;
      for (var jx = x0; jx <= x1; jx += step * 2.2) {
        var jy = wy(jx, 2) + (jag() - 0.5) * H * 0.11;
        if (first) ctx.moveTo(jx, jy); else ctx.lineTo(jx, jy);
        first = false;
      }
      ctx.stroke();
    }

    function scrollWave() {                            // a short energy wave while scenes change
      var st = stage(), a = motion.matches ? 0 : Math.sin(st.f * Math.PI);
      if (a < 0.02) return;
      main.save(); main.globalAlpha = a * 0.75; ribbons(0.1 + 0.75 * st.f); main.restore();
    }

    function draw() {
      scene(main, name);
      if (!wipe) { scrollWave(); return; }
      var q = wipe.t, front = (q * 1.7 - 0.3) * W, softEdge = W * 0.32;
      scene(bctx, wipe.to);
      bctx.globalCompositeOperation = 'destination-in';
      var g = bctx.createLinearGradient(front - softEdge, 0, front + softEdge, H * 0.25);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      bctx.fillStyle = g; bctx.fillRect(0, 0, W, H);
      bctx.globalCompositeOperation = 'source-over';
      main.drawImage(buffer, 0, 0, W, H);
      ribbons(q);
    }

    /* ---------- loop and events ---------- */
    function isStaticMode() {
      return motion.matches || o.speed === 0;
    }

    function readScroll() {
      if (geometryDirty) refreshGeometry();
      var el = scrollEl || document.scrollingElement || document.documentElement;
      var px = scrollEl ? el.scrollTop : (window.pageYOffset || el.scrollTop || 0);
      return { px: px, p: clamp(px / cachedMax) };
    }

    function setTheme(to) {
      if (!THEMES[to] || to === (wipe ? wipe.to : name)) return;
      if (isStaticMode()) { name = to; wipe = null; announce(to); still(); return; }
      if (wipe) { name = wipe.to; }
      wipe = { to: to, t: 0 };
      announce(to);
    }
    function announce(to) {                            // lets the page restyle its own content
      window.dispatchEvent(new CustomEvent('sentinelx:theme', { detail: { theme: to } }));
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      W = canvas.clientWidth; H = canvas.clientHeight;
      U = Math.max(0.45, Math.min(W / 1280, H / 720));
      [[canvas, main], [buffer, bctx]].forEach(function (c) {
        c[0].width = Math.round(W * dpr); c[0].height = Math.round(H * dpr);
        c[1].setTransform(dpr, 0, 0, dpr, 0, 0);
      });
      refreshGeometry();
      if (isStaticMode()) still();
    }

    function tick(now) {
      if (!alive) return;
      var dt = Math.min(0.033, last ? Math.max(0.001, (now - last) / 1000) : 0.016);
      last = now;
      var s = readScroll();
      var scrollEase = 1 - Math.exp(-dt * 7.5);
      var progEase = 1 - Math.exp(-dt * 6);
      var velEase = 1 - Math.exp(-dt * 8.5);
      var before = scrollPx;
      scrollPx += (s.px - scrollPx) * scrollEase;
      progress += (s.p - progress) * progEase;
      velocity += (((scrollPx - before) / dt) - velocity) * velEase;
      time += dt * o.speed;
      flow += dt * o.speed * (1 + Math.min(4.5, Math.abs(velocity) / 300));   // scrolling smoothly boosts data stream
      if (o.scrollTheme) {
        if (s.p > 0.52) setTheme('light'); else if (s.p < 0.44) setTheme('dark');
      }
      if (wipe) {
        wipe.t += dt / 2.0;
        if (wipe.t >= 1) { name = wipe.to; wipe = null; }
      }
      draw();
      raf = requestAnimationFrame(tick);
    }

    function still() {
      refreshGeometry();
      var s = readScroll(); scrollPx = s.px; progress = s.p; time = 2; flow = 2;
      if (o.scrollTheme) { var to = s.p > 0.5 ? 'light' : 'dark'; if (to !== name) { name = to; announce(to); } }
      draw();
    }
    var geomTimer = null;
    function scheduleGeometryRefresh() {
      if (geomTimer) return;
      geomTimer = setTimeout(function () { geomTimer = null; geometryDirty = true; }, 250);
    }
    function onScroll() {
      scheduleGeometryRefresh();
      if (isStaticMode()) still();
    }
    function start() {
      cancelAnimationFrame(raf); last = 0;
      refreshGeometry();
      var s = readScroll(); scrollPx = s.px; progress = s.p; velocity = 0;
      if (isStaticMode()) still(); else raf = requestAnimationFrame(tick);
    }

    var target = scrollEl || window;
    var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(function () { geometryDirty = true; }) : null;
    if (ro) ro.observe(scrollEl || document.body);
    window.addEventListener('resize', resize);
    target.addEventListener('scroll', onScroll, { passive: true });
    if (motion.addEventListener) motion.addEventListener('change', start);
    resize();
    announce(name);
    start();

    return {
      setTheme: setTheme,
      destroy: function () {
        alive = false; cancelAnimationFrame(raf);
        if (geomTimer) { clearTimeout(geomTimer); geomTimer = null; }
        if (ro) ro.disconnect();
        window.removeEventListener('resize', resize);
        target.removeEventListener('scroll', onScroll);
        if (motion.removeEventListener) motion.removeEventListener('change', start);
        canvas.remove();
      }
    };
  }

  var current = null, manual = false;
  window.SentinelXHUD = {
    init: function (options) { manual = true; if (current) current.destroy(); current = create(options || {}); return current; },
    setTheme: function (t) { if (current) current.setTheme(t); },
    destroy: function () { manual = true; if (current) current.destroy(); current = null; }
  };
  function auto() { if (!manual && !current) current = create({}); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else setTimeout(auto, 0);
})();
