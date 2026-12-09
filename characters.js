/* Beer Buddies: little animated pint-glass characters for the "New" TV style.
   Each buddy is a glass of one of the beers on tap (its colour, a tan head on a dark
   beer), with rubber-hose arms and legs, gloves and sneakers. They wander a floor strip
   along the bottom of the board and keep picking something to do: walk, wave, dance,
   jump, sit and swing their legs, nap, juggle bottle caps, skate, trip over, and clink
   glasses with each other.

   Plain ES5 + SVG on purpose: the TVs run Fire TV's old Chromium (no classes, arrows,
   let/const, inset:, clamp()). One requestAnimationFrame loop, capped near 30 fps.

     BeerBuddies.start(stageElement, ["#e0a63a", "#3b1d0e", ...])
     BeerBuddies.setColors([...])     // new beers on tap
     BeerBuddies.stop()                                                        */
(function(){
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var OUT = "#2b1a0c";                       /* the ink line round everything */
  var SHOES = ["#8a4b22", "#6d3a1a", "#a0582a", "#7b4a2a", "#5c3317", "#94512a"];
  var LINES = ["Cheers!", "Pour decisions!", "Hoppy days!", "Who's shout?", "Another round?",
               "I'm on tap!", "Ale yeah!", "Hop to it!", "Stay frothy!", "Brew-tiful!",
               "Pint o'clock!", "Hops & hugs!", "Keg party!", "Bottoms up!"];
  var D2R = Math.PI / 180;

  function mk(tag, attrs, parent){
    var e = document.createElementNS(NS, tag), k;
    for(k in attrs) if(attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
    if(parent) parent.appendChild(e);
    return e;
  }
  function rnd(a, b){ return a + Math.random() * (b - a); }
  function pick(arr){ return arr[Math.floor(Math.random() * arr.length)]; }
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function ease(x){ x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function f1(v){ return Math.round(v * 10) / 10; }

  function rgb(hex){
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || "").trim());
    if(!m) return [224, 166, 58];
    var h = m[1];
    if(h.length === 3) h = h.charAt(0)+h.charAt(0)+h.charAt(1)+h.charAt(1)+h.charAt(2)+h.charAt(2);
    return [parseInt(h.substr(0,2),16), parseInt(h.substr(2,2),16), parseInt(h.substr(4,2),16)];
  }
  function hex(c){
    var s = "#", i, v;
    for(i = 0; i < 3; i++){ v = clamp(Math.round(c[i]), 0, 255).toString(16); s += v.length < 2 ? "0" + v : v; }
    return s;
  }
  function shade(h, amt){       /* amt > 0 lightens towards white, < 0 darkens */
    var c = rgb(h), i;
    for(i = 0; i < 3; i++) c[i] = amt >= 0 ? c[i] + (255 - c[i]) * amt : c[i] * (1 + amt);
    return hex(c);
  }
  function lum(h){ var c = rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }

  /* ---------------------------------------------------------------- the rig ---
     Character space: origin on the floor between the feet, y down (SVG), about 120
     units tall to the top of the foam. Limbs are forward kinematics: angles in degrees
     from straight down. Drawn as quadratic curves through the elbow/knee, which gives
     the bendy 1930s rubber-hose look instead of stiff sticks. */
  var HIP_X = 10, HIP_Y = -33, THIGH = 15, SHIN = 14;
  var SH_X = 26, SH_Y = -62, UPPER = 14, FORE = 13;
  /* a chunky beer mug: straight sides, rounded base, thick glass bottom */
  var GLASS = "M-22,-29 Q-27,-29 -27,-34 L-27,-93 Q-27,-97 -23,-97 L23,-97 Q27,-97 27,-93 L27,-34 Q27,-29 22,-29 Z";
  var HANDLE = "M26,-84 Q41,-85 41,-72 L41,-52 Q41,-41 26,-42";

  var uid = 0;

  function Buddy(world, color){
    this.w = world;
    this.id = ++uid;
    this.x = rnd(0.1, 0.9) * world.W;
    this.y = 0;                    /* height above the floor, for jumps */
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.lane = Math.random();     /* depth: further back = a touch smaller and higher */
    this.size = rnd(0.92, 1.06);
    this.shoe = SHOES[(this.id - 1) % SHOES.length];
    this.t = rnd(0, 10);
    this.nextBlink = rnd(1, 4); this.blinkT = 0;
    this.act = null; this.actT = 0; this.busy = false;
    this.pose = {};
    this.prop = null;
    this.build(color);
  }

  Buddy.prototype.build = function(color){
    var w = this.w, id = "bb" + this.id;
    var root = this.root = mk("g", {}, w.layer);
    this.shadow = mk("ellipse", { cx: 0, cy: 1, rx: 24, ry: 4.5, fill: "rgba(0,0,0,.35)" }, root);
    var lean = this.leanG = mk("g", {}, root);
    this.propBack = mk("g", {}, lean);

    /* legs + shoes sit behind the glass */
    this.legs = [];
    var i, legG;
    for(i = 0; i < 2; i++){
      legG = { path: mk("path", { fill: "none", stroke: OUT, "stroke-width": 4.6, "stroke-linecap": "round", "stroke-linejoin": "round" }, lean) };
      legG.shoe = mk("g", {}, lean);
      /* white sock cuff, then a chunky brown cartoon boot */
      mk("path", { d: "M-3.6,-9 L3.6,-9 L3.8,-4 L-3.8,-4 Z", fill: "#fff", stroke: OUT, "stroke-width": 1.8, "stroke-linejoin": "round" }, legG.shoe);
      mk("path", { d: "M-6,-4.5 Q-6.5,-9 0,-8.5 L3,-7.5 Q12.5,-7 13,0.5 L13,2.5 Q13,3.6 11.8,3.6 L-5.5,3.6 Q-7,3.6 -7,1.5 Z",
                   fill: this.shoe, stroke: OUT, "stroke-width": 2.2, "stroke-linejoin": "round" }, legG.shoe);
      mk("path", { d: "M-6.5,1.8 L12.6,1.8", stroke: "rgba(0,0,0,.28)", "stroke-width": 1.6 }, legG.shoe);
      mk("path", { d: "M5,-5.5 Q8.5,-5.8 10,-2.6", fill: "none", stroke: "rgba(255,255,255,.45)", "stroke-width": 1.6, "stroke-linecap": "round" }, legG.shoe);
      this.legs.push(legG);
    }

    /* the glass */
    var body = this.bodyG = mk("g", {}, lean);
    var defs = mk("defs", {}, body);
    var grad = mk("linearGradient", { id: id + "l", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    this.stopTop = mk("stop", { offset: 0 }, grad);
    this.stopMid = mk("stop", { offset: 0.55 }, grad);
    this.stopBot = mk("stop", { offset: 1 }, grad);
    var clip = mk("clipPath", { id: id + "c" }, defs);
    mk("path", { d: GLASS }, clip);

    /* mug handle: an ink pass, then thick glass on top of it */
    mk("path", { d: HANDLE, fill: "none", stroke: OUT, "stroke-width": 11, "stroke-linecap": "round" }, body);
    mk("path", { d: HANDLE, fill: "none", stroke: "#dbe8ee", "stroke-width": 6.4, "stroke-linecap": "round" }, body);
    mk("path", { d: "M29,-81 Q37.5,-81 37.5,-72 L37.5,-56", fill: "none", stroke: "#fff", "stroke-width": 1.8, "stroke-linecap": "round", opacity: 0.9 }, body);

    mk("path", { d: GLASS, fill: "rgba(226,238,244,.55)" }, body);
    var inside = mk("g", { "clip-path": "url(#" + id + "c)" }, body);
    mk("rect", { x: -30, y: -91, width: 60, height: 54, fill: "url(#" + id + "l)" }, inside);
    /* thick glass base under the beer */
    mk("rect", { x: -30, y: -38, width: 60, height: 12, fill: "#d6e5ec" }, inside);
    mk("path", { d: "M-30,-37.5 Q0,-35 30,-37.5", fill: "none", stroke: "rgba(0,0,0,.18)", "stroke-width": 1.4 }, inside);
    mk("path", { d: "M-22,-33 L18,-33", fill: "none", stroke: "#fff", "stroke-width": 1.4, opacity: 0.8 }, inside);
    mk("path", { d: "M-30,-91 Q0,-87 30,-91", fill: "none", stroke: "rgba(255,255,255,.35)", "stroke-width": 2 }, inside);
    this.fizz = [];
    for(i = 0; i < 5; i++){
      this.fizz.push({ el: mk("circle", { r: rnd(0.9, 1.8), fill: "rgba(255,255,255,.6)" }, inside),
                       x: rnd(-18, 18), y: rnd(-86, -40), v: rnd(10, 22) });
    }
    /* shine and condensation on the glass */
    mk("path", { d: "M-22,-88 L-22,-44", stroke: "rgba(255,255,255,.6)", "stroke-width": 4.2, "stroke-linecap": "round", fill: "none" }, body);
    mk("path", { d: "M-16.5,-88 L-16.5,-80", stroke: "rgba(255,255,255,.45)", "stroke-width": 2, "stroke-linecap": "round", fill: "none" }, body);
    var DROPS = [[18,-78,1.6],[21,-66,1.1],[14,-48,1.4],[-12,-45,1.1],[20,-55,0.9],[-19,-62,1.2],[8,-84,0.9]];
    for(i = 0; i < DROPS.length; i++){
      mk("circle", { cx: DROPS[i][0], cy: DROPS[i][1], r: DROPS[i][2], fill: "rgba(255,255,255,.75)" }, body);
      mk("circle", { cx: DROPS[i][0] + 0.4, cy: DROPS[i][1] + 0.5, r: DROPS[i][2] * 0.5, fill: "rgba(0,0,0,.12)" }, body);
    }
    mk("path", { d: GLASS, fill: "none", stroke: OUT, "stroke-width": 3, "stroke-linejoin": "round" }, body);

    /* the foam head: big and messy, spilling over the rim with drips down the sides.
       An ink pass, then the fill on top, so only the outer edge of the cloud is inked. */
    var FOAM = [[-24,-96,8.5],[-12,-100,11],[2,-101,11.5],[16,-99,10],[25,-95,7.5],[-19,-108,8],[-5,-113,9.5],[10,-111,9],
                [21,-106,6.5],[-28,-90,4.2],[28,-89,4.4],[-1,-121,5.5]];
    var DRIPS = ["M-26,-94 Q-31,-90 -30.5,-80 Q-30.2,-74 -27.4,-74 Q-25.2,-74 -25.2,-80 L-25.4,-92 Z",
                 "M11,-96 Q15,-93 14.6,-86 Q14.4,-81.5 12,-81.5 Q9.8,-81.5 9.8,-86 L9.6,-95 Z",
                 "M27,-93 Q31.5,-88 31,-76 Q30.8,-70 28.2,-70 Q25.8,-70 25.9,-76 L25.8,-91 Z",
                 "M-9,-96 Q-6,-93 -6.4,-89 Q-6.6,-86.5 -8.4,-86.5 Q-10.2,-86.5 -10.2,-89 L-10.4,-95 Z"];
    var foam = this.foamG = mk("g", {}, body);
    this.foamIn = [];
    for(i = 0; i < DRIPS.length; i++) mk("path", { d: DRIPS[i], fill: OUT, stroke: OUT, "stroke-width": 5.2, "stroke-linejoin": "round" }, foam);
    for(i = 0; i < FOAM.length; i++) mk("circle", { cx: FOAM[i][0], cy: FOAM[i][1], r: FOAM[i][2] + 2.6, fill: OUT }, foam);
    for(i = 0; i < DRIPS.length; i++) this.foamIn.push(mk("path", { d: DRIPS[i] }, foam));
    for(i = 0; i < FOAM.length; i++) this.foamIn.push(mk("circle", { cx: FOAM[i][0], cy: FOAM[i][1], r: FOAM[i][2] }, foam));
    /* shading + popped bubbles in the foam */
    this.foamShade = [];
    var SH = [[-12,-96,7],[4,-96,8],[18,-95,6]];
    for(i = 0; i < SH.length; i++) this.foamShade.push(mk("ellipse", { cx: SH[i][0], cy: SH[i][1], rx: SH[i][2], ry: 3.2, opacity: 0.55 }, foam));
    var POPS = [[-15,-104,1.6],[-1,-106,2],[12,-103,1.4],[20,-100,1.2],[-22,-99,1.3],[5,-114,1.5],[-9,-111,1.1]];
    for(i = 0; i < POPS.length; i++) mk("circle", { cx: POPS[i][0], cy: POPS[i][1], r: POPS[i][2], fill: "none", stroke: "rgba(120,90,40,.35)", "stroke-width": 0.9 }, foam);
    mk("ellipse", { cx: -8, cy: -116, rx: 3.6, ry: 2.2, fill: "#fff", transform: "rotate(-20 -8 -116)" }, foam);
    mk("circle", { cx: 6, cy: -108, r: 1.6, fill: "#fff" }, foam);

    /* the face */
    var face = this.face = mk("g", {}, body);
    this.cheeks = [mk("ellipse", { cx: -18, cy: -57, rx: 5, ry: 3.1, fill: "#ff6f82", opacity: 0.6 }, face),
                   mk("ellipse", { cx: 18, cy: -57, rx: 5, ry: 3.1, fill: "#ff6f82", opacity: 0.6 }, face)];
    this.eyes = [];
    var iris = pick(["#6b3e1e", "#2e7d4f", "#2f6fbf", "#7a4a1d"]);
    for(i = 0; i < 2; i++){
      var eg = mk("g", {}, face);
      var inner = mk("g", {}, eg);
      mk("ellipse", { cx: 0, cy: 0, rx: 8, ry: 9.6, fill: "#fff", stroke: OUT, "stroke-width": 2.2 }, inner);
      var pup = mk("g", {}, inner);
      mk("circle", { cx: 0, cy: 0.5, r: 4.9, fill: iris }, pup);
      mk("circle", { cx: 0, cy: 0.5, r: 2.9, fill: "#140b04" }, pup);
      mk("circle", { cx: 1.7, cy: -1.5, r: 1.55, fill: "#fff" }, pup);
      mk("circle", { cx: -1.6, cy: 2.4, r: 0.7, fill: "#fff" }, pup);
      var shut = mk("path", { d: "M-7.5,0 Q0,5.5 7.5,0", fill: "none", stroke: OUT, "stroke-width": 2.4, "stroke-linecap": "round", opacity: 0 }, eg);
      this.eyes.push({ g: eg, inner: inner, pup: pup, shut: shut, x: i ? 11 : -11 });
    }
    /* little round nose */
    this.nose = mk("ellipse", { cx: 0, cy: -59.5, rx: 3.4, ry: 2.8, fill: "#ff8a3d", stroke: OUT, "stroke-width": 1.6 }, face);
    mk("circle", { cx: -1, cy: -60.5, r: 0.9, fill: "rgba(255,255,255,.8)" }, face);
    this.brows = [mk("path", { fill: "none", "stroke-width": 2.2, "stroke-linecap": "round" }, face),
                  mk("path", { fill: "none", "stroke-width": 2.2, "stroke-linecap": "round" }, face)];
    this.mouth = mk("path", { "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" }, face);
    this.tongue = mk("path", { fill: "#ff6f7d" }, face);
    this.teeth = mk("path", { fill: "#fff" }, face);

    /* arms in front of the glass, so a wave or a juggle reads clearly */
    this.arms = [];
    for(i = 0; i < 2; i++){
      var a = { path: mk("path", { fill: "none", stroke: OUT, "stroke-width": 4.4, "stroke-linecap": "round", "stroke-linejoin": "round" }, lean) };
      a.hand = mk("g", {}, lean);
      mk("circle", { cx: 0, cy: 0, r: 5.4, fill: "#fff", stroke: OUT, "stroke-width": 2.2 }, a.hand);
      mk("path", { d: "M-2.6,-3.4 L-2.6,-.6 M0,-3.9 L0,-.8", stroke: OUT, "stroke-width": 1, "stroke-linecap": "round" }, a.hand);
      this.arms.push(a);
    }
    this.propFront = mk("g", {}, lean);
    this.setColor(color);
  };

  Buddy.prototype.setColor = function(color){
    this.color = color || "#e0a63a";
    var dark = lum(this.color) < 0.28;
    this.stopTop.setAttribute("stop-color", shade(this.color, dark ? 0.18 : 0.32));
    this.stopMid.setAttribute("stop-color", this.color);
    this.stopBot.setAttribute("stop-color", shade(this.color, -0.28));
    var foamCol = dark ? "#ecd3a6" : "#fffaf0", i;
    for(i = 0; i < this.foamIn.length; i++) this.foamIn[i].setAttribute("fill", foamCol);
    for(i = 0; i < this.foamShade.length; i++) this.foamShade[i].setAttribute("fill", dark ? "#d2b07a" : "#efdcb8");
    /* lines on the face stay visible on a stout */
    this.ink = dark ? "#fff1d6" : OUT;
    this.brows[0].setAttribute("stroke", this.ink); this.brows[1].setAttribute("stroke", this.ink);
    this.mouth.setAttribute("stroke", this.ink);
    for(i = 0; i < 2; i++) this.eyes[i].shut.setAttribute("stroke", this.ink);
  };

  /* ---------------------------------------------------------------- moods --- */
  var MOUTHS = {
    smile: { d: "M-9,-53 Q0,-44 9,-53", fill: "none", tongue: "", teeth: "" },
    grin:  { d: "M-11,-54 Q0,-52.5 11,-54 Q10,-40 0,-39.5 Q-10,-40 -11,-54 Z", fill: "#5a1a0e",
             tongue: "M-5.5,-44 Q0,-48 5.5,-44 Q3,-40.2 0,-40.2 Q-3,-40.2 -5.5,-44 Z",
             teeth: "M-10,-53.4 Q0,-52 10,-53.4 L9.4,-50 Q0,-48.8 -9.4,-50 Z" },
    oh:    { d: "M-4.6,-48 Q-4.6,-54 0,-54 Q4.6,-54 4.6,-48 Q4.6,-42 0,-42 Q-4.6,-42 -4.6,-48 Z", fill: "#5a1a0e",
             tongue: "M-2.8,-44 Q0,-46 2.8,-44 Q1.6,-42.4 0,-42.4 Q-1.6,-42.4 -2.8,-44 Z", teeth: "" },
    sleep: { d: "M-5,-49 Q0,-46.5 5,-49", fill: "none", tongue: "", teeth: "" },
    wobble:{ d: "M-10,-49 Q-6.5,-53 -3,-49 Q0.5,-45 4,-49 Q7,-52 10,-49", fill: "none", tongue: "", teeth: "" },
    focus: { d: "M-6,-49 Q0,-46.5 6,-50.5", fill: "none", tongue: "", teeth: "" }
  };

  /* ---------------------------------------------------------------- posing --- */
  function rest(){
    return { legMode: "walk", lh: 0, lk: 0, rh: 0, rk: 0, la: 12, le: 14, ra: 12, re: 14,
             bob: 0, lean: 0, sx: 1, sy: 1, mood: "smile", lookX: 0, lookY: 0, eyes: "open", brow: 0 };
  }

  Buddy.prototype.apply = function(){
    var p = this.pose, w = this.w, i, s = w.scale * this.size * (1 - this.lane * 0.12);
    var floor = w.floor - this.lane * w.H * 0.07;
    var bx = f1(this.x), by = f1(floor - this.y * s);
    this.root.setAttribute("transform", "translate(" + bx + "," + by + ") scale(" + f1(s * 100) / 100 + ")");
    /* the shadow stays on the floor and shrinks as they leave it */
    var lift = this.y;
    this.shadow.setAttribute("transform", "translate(0," + f1(lift) + ") scale(" + f1(Math.max(0.35, 1 - lift / 70) * 100) / 100 + ",1)");
    this.leanG.setAttribute("transform", "rotate(" + f1(p.lean) + ")");

    var bob = p.bob;
    this.bodyG.setAttribute("transform", "translate(0," + f1(bob) + ") translate(0,-30) scale(" + f1(p.sx * 100) / 100 + "," + f1(p.sy * 100) / 100 + ") translate(0,30)");

    /* legs */
    for(i = 0; i < 2; i++){
      var side = i ? 1 : -1;
      var h = (i ? p.rh : p.lh) * D2R, k = (i ? p.rk : p.lk) * D2R;
      var dx = p.legMode === "spread" ? side : this.dir;
      var hx = side * HIP_X * p.sx, hy = HIP_Y + bob;
      var kx = hx + dx * Math.sin(h) * THIGH, ky = hy + Math.cos(h) * THIGH;
      var fa = h - k * (p.legMode === "spread" ? -1 : 1);
      var fx = kx + dx * Math.sin(fa) * SHIN, fy = ky + Math.cos(fa) * SHIN;
      this.legs[i].path.setAttribute("d", curve(hx, hy, kx, ky, fx, fy));
      var flip = p.legMode === "spread" ? side : this.dir;
      this.legs[i].shoe.setAttribute("transform", "translate(" + f1(fx) + "," + f1(fy + 0.5) + ") scale(" + flip + ",1)");
    }
    /* arms: angle from straight down, positive = out and up away from the body */
    var yb = bob + (p.sy - 1) * -30;
    for(i = 0; i < 2; i++){
      var sd = i ? 1 : -1;
      var aa = (i ? p.ra : p.la) * D2R, ee = (i ? p.re : p.le) * D2R;
      var sx0 = sd * SH_X * p.sx, sy0 = bob - 30 + (SH_Y + 30) * p.sy;
      var ex = sx0 + sd * Math.sin(aa) * UPPER, ey = sy0 + Math.cos(aa) * UPPER;
      var ha = aa + ee;
      var hx2 = ex + sd * Math.sin(ha) * FORE, hy2 = ey + Math.cos(ha) * FORE;
      this.arms[i].path.setAttribute("d", curve(sx0, sy0, ex, ey, hx2, hy2));
      this.arms[i].hand.setAttribute("transform", "translate(" + f1(hx2) + "," + f1(hy2) + ")");
      this.arms[i].hx = hx2; this.arms[i].hy = hy2;
    }
    this.handY = yb;

    /* face: looks the way it's going, eyes, brows, mouth */
    var lx = clamp(p.lookX, -1, 1), ly = clamp(p.lookY, -1, 1);
    this.face.setAttribute("transform", "translate(" + f1(lx * 3) + "," + f1(ly * 1.5) + ")");
    var blink = this.blinkT > 0;
    for(i = 0; i < 2; i++){
      var e = this.eyes[i], closed = p.eyes === "closed" || blink;
      e.g.setAttribute("transform", "translate(" + e.x + ",-73)");
      e.inner.setAttribute("opacity", closed ? 0 : 1);
      e.shut.setAttribute("opacity", closed ? 1 : 0);
      if(p.eyes === "dizzy"){
        var ang = this.t * 9 + i * 3;
        e.pup.setAttribute("transform", "translate(" + f1(Math.cos(ang) * 2.2) + "," + f1(Math.sin(ang) * 2.2) + ")");
      } else {
        e.pup.setAttribute("transform", "translate(" + f1(lx * 2.3) + "," + f1(ly * 2.6) + ")");
      }
    }
    var br = p.brow;
    this.brows[0].setAttribute("d", "M-17," + f1(-86 - br) + " Q-11.5," + f1(-89.5 - br * 1.4) + " -6," + f1(-86.5 - br * 0.6));
    this.brows[1].setAttribute("d", "M6," + f1(-86.5 - br * 0.6) + " Q11.5," + f1(-89.5 - br * 1.4) + " 17," + f1(-86 - br));
    var m = MOUTHS[p.mood] || MOUTHS.smile;
    this.mouth.setAttribute("d", m.d);
    this.mouth.setAttribute("fill", m.fill);
    this.tongue.setAttribute("d", m.tongue);
    this.teeth.setAttribute("d", m.teeth);
  };

  /* a quadratic that passes THROUGH the middle joint */
  function curve(ax, ay, bx, by, cx, cy){
    var qx = 2 * bx - (ax + cx) / 2, qy = 2 * by - (ay + cy) / 2;
    return "M" + f1(ax) + "," + f1(ay) + " Q" + f1(qx) + "," + f1(qy) + " " + f1(cx) + "," + f1(cy);
  }

  /* ---------------------------------------------------------------- activities ---
     Each returns true when it has finished. `a` is the activity's own state. */
  function walkPose(p, ph, amt, dir){
    amt = amt == null ? 1 : amt;
    p.legMode = "walk";
    p.lh = 30 * Math.sin(ph) * amt;          p.rh = -30 * Math.sin(ph) * amt;
    p.lk = 42 * Math.max(0, Math.sin(ph - 1.4)) * amt;
    p.rk = 42 * Math.max(0, Math.sin(ph - 1.4 + Math.PI)) * amt;
    p.la = 14 + 16 * Math.sin(ph) * amt;     p.ra = 14 - 16 * Math.sin(ph) * amt;
    p.le = 22; p.re = 22;
    p.bob = (-1.6 + 1.6 * Math.cos(2 * ph)) * amt;
    p.lean = dir * 4 * amt;
    p.lookX = dir * 0.9;
  }

  var ACTS = {
    walk: {
      start: function(b, a){
        a.to = clamp(b.x + b.dir * rnd(0.15, 0.45) * b.w.W, b.w.W * 0.06, b.w.W * 0.94);
        if(Math.abs(a.to - b.x) < b.w.W * 0.08) a.to = b.w.W - b.x;
        a.speed = rnd(0.42, 0.6);
      },
      tick: function(b, a, dt, p){
        var d = a.to - b.x; b.dir = d < 0 ? -1 : 1;
        var v = a.speed * b.w.H * dt;
        b.x += b.dir * Math.min(Math.abs(d), v);
        a.ph = (a.ph || 0) + dt * 9.5;
        walkPose(p, a.ph, 1, b.dir);
        return Math.abs(d) < 2;
      }
    },
    idle: {
      start: function(b, a){ a.dur = rnd(1.6, 3.2); a.look = rnd(-1, 1); },
      tick: function(b, a, dt, p){
        p.sy = 1 + Math.sin(b.t * 2.2) * 0.015;
        p.la = 10 + Math.sin(b.t * 2.2) * 2; p.ra = p.la;
        if(a.t > a.dur * 0.5) p.lookX = lerp(p.lookX, a.look, 0.08);
        p.lookX = a.t < a.dur * 0.5 ? b.dir * 0.4 : a.look;
        return a.t > a.dur;
      }
    },
    wave: {
      start: function(b, a){ a.dur = 2.6; if(Math.random() < 0.55) b.say(pick(["G'day!", "Hey!", "Oi oi!", "Cheers!", "Howdy!"])); },
      tick: function(b, a, dt, p){
        var up = ease(a.t / 0.3) * (1 - ease((a.t - a.dur + 0.3) / 0.3));
        p.ra = 12 + 140 * up; p.re = 14 + up * (25 + 28 * Math.sin(a.t * 13));
        p.mood = "grin"; p.brow = 2.5 * up; p.lookX = 0;
        p.lean = -3 * up * Math.sin(a.t * 6.5);
        return a.t > a.dur;
      }
    },
    dance: {
      start: function(b, a){ a.dur = rnd(4, 6.5); a.note = 0; },
      tick: function(b, a, dt, p){
        var beat = a.t * 7.5;
        p.legMode = "spread";
        p.lh = 12 + 8 * Math.sin(beat); p.rh = 12 - 8 * Math.sin(beat);
        p.lk = 18 + 14 * Math.max(0, Math.sin(beat)); p.rk = 18 + 14 * Math.max(0, -Math.sin(beat));
        p.la = 130 + 40 * Math.sin(beat); p.ra = 130 - 40 * Math.sin(beat);
        p.le = 30 + 20 * Math.cos(beat); p.re = 30 - 20 * Math.cos(beat);
        p.lean = 9 * Math.sin(beat / 2);
        p.bob = -2.5 * Math.abs(Math.sin(beat));
        b.y = 5 * Math.max(0, Math.sin(beat));
        p.sy = 1 + 0.05 * Math.sin(beat * 2); p.sx = 2 - p.sy;
        p.mood = Math.sin(beat / 4) > 0 ? "grin" : "oh";
        p.eyes = Math.sin(beat / 3) > 0.7 ? "closed" : "open";
        p.lookX = 0.6 * Math.sin(beat / 2); p.brow = 2;
        a.note -= dt;
        if(a.note <= 0){ a.note = 0.55; b.w.spawn("note", b, 0); }
        if(a.t > a.dur){ b.y = 0; return true; }
        return false;
      }
    },
    jump: {
      start: function(b, a){ a.n = Math.random() < 0.35 ? 2 : 1; a.len = 1.15; a.dur = a.len * a.n; a.land = 0; },
      tick: function(b, a, dt, p){
        var t = a.t % a.len, air = (t - 0.28) / 0.6;
        p.legMode = "spread";
        if(t < 0.28){                         /* crouch */
          var c = ease(t / 0.28);
          p.lh = p.rh = 24 * c; p.lk = p.rk = 48 * c; p.bob = 8 * c; p.sy = 1 - 0.1 * c; p.sx = 1 + 0.08 * c;
          p.la = p.ra = 12 - 8 * c; p.mood = "focus"; p.brow = -1.5 * c; b.y = 0;
        } else if(air < 1){                   /* up, up and away */
          b.y = 46 * Math.sin(Math.PI * air);
          p.sy = 1.08 - 0.08 * air; p.sx = 2 - p.sy;
          p.lh = p.rh = 10 + 25 * air; p.lk = p.rk = 20 + 50 * air;
          p.la = p.ra = 150 - 20 * air; p.le = p.re = 20; p.mood = "grin"; p.brow = 3;
          a.landed = false;
        } else {                               /* land: squash and recover */
          b.y = 0;
          if(!a.landed){ a.landed = true; b.w.spawn("puff", b, 0); }
          var r = ease((t - 0.88) / 0.27);
          p.sy = 0.86 + 0.14 * r; p.sx = 2 - p.sy; p.bob = 5 * (1 - r);
          p.lh = p.rh = 18 * (1 - r); p.lk = p.rk = 36 * (1 - r); p.la = p.ra = 40 * (1 - r) + 12 * r; p.mood = "grin";
        }
        return a.t >= a.dur;
      }
    },
    sit: {
      start: function(b, a){ a.dur = rnd(4, 7); a.sleep = Math.random() < 0.4; a.z = 0.6; if(a.sleep) a.dur += 3; },
      tick: function(b, a, dt, p){
        var down = ease(a.t / 0.5) * (1 - ease((a.t - a.dur + 0.5) / 0.5));
        p.legMode = "walk";
        var kick = a.sleep ? 0 : Math.sin(a.t * 5.5);
        p.lh = 88 * down - (a.sleep ? 0 : 12 * kick * down);
        p.rh = 88 * down + (a.sleep ? 0 : 12 * kick * down);
        p.lk = p.rk = 6 * down;
        p.bob = 28 * down;
        p.la = p.ra = 12 + 22 * down; p.le = p.re = 14 + 26 * down;
        p.lookX = b.dir * 0.3;
        if(a.sleep && a.t > 1.4 && a.t < a.dur - 0.6){
          p.eyes = "closed"; p.mood = "sleep"; p.lean = -6 * down;
          p.sy = 1 + 0.025 * Math.sin(a.t * 2); p.lookX = 0; p.lookY = 0.4;
          a.z -= dt; if(a.z <= 0){ a.z = 1.1; b.w.spawn("z", b, 0); }
        } else {
          p.mood = "smile";
        }
        return a.t > a.dur;
      }
    },
    juggle: {
      start: function(b, a){
        a.dur = rnd(4.5, 6.5);
        var g = mk("g", {}, b.propFront), i; a.caps = [];
        for(i = 0; i < 3; i++){
          var c = mk("g", {}, g);
          mk("circle", { r: 5.2, fill: pick(["#e53935", "#fbc02d", "#1e88e5", "#43a047"]), stroke: OUT, "stroke-width": 1.6,
                         "stroke-dasharray": "1.6 1.1" }, c);
          mk("circle", { r: 3, fill: "rgba(255,255,255,.35)" }, c);
          a.caps.push(c);
        }
        a.g = g;
      },
      tick: function(b, a, dt, p){
        var T = 1.05, i;
        p.legMode = "spread"; p.lh = p.rh = 5;
        var lift = ease(a.t / 0.3);
        for(i = 0; i < 3; i++){
          var ph = ((a.t / T) + i / 3) % 1;
          /* a cascade: up from one hand, over the head, down to the other */
          var leftToRight = Math.floor((a.t / T) + i / 3) % 2 === 0;
          var sx = leftToRight ? -20 : 20, ex = -sx;
          var x = lerp(sx, ex, ph), y = -52 - 104 * 4 * ph * (1 - ph);
          a.caps[i].setAttribute("transform", "translate(" + f1(x) + "," + f1(y) + ") rotate(" + f1(ph * 720) + ")");
          a.caps[i].setAttribute("opacity", lift);
        }
        p.la = 38 + 18 * Math.max(0, Math.sin(a.t * 6)); p.ra = 38 + 18 * Math.max(0, -Math.sin(a.t * 6));
        p.le = p.re = 70;
        p.lookX = 0.8 * Math.sin(a.t * (Math.PI * 2 / T)); p.lookY = -0.9;
        p.mood = "focus"; p.brow = 1.5;
        if(a.t > a.dur){ if(a.g.parentNode) a.g.parentNode.removeChild(a.g); return true; }
        return false;
      }
    },
    trip: {
      start: function(b, a){ a.ph = 0; a.stars = 0; },
      tick: function(b, a, dt, p){
        var t = a.t;
        if(t < 0.9){
          b.x = clamp(b.x + b.dir * 0.55 * b.w.H * dt, b.w.W * 0.05, b.w.W * 0.95);
          a.ph += dt * 10; walkPose(p, a.ph, 1, b.dir);
        } else if(t < 1.35){                   /* whoops */
          var f = ease((t - 0.9) / 0.45);
          p.lean = b.dir * 88 * f; p.la = p.ra = 12 + 150 * f; p.le = p.re = 10; p.mood = "oh"; p.brow = 4;
          p.lh = -20 * f; p.rh = 20 * f; b.y = 27 * f;
          if(!a.thud && f > 0.98){ a.thud = true; b.w.spawn("puff", b, b.dir * 60); }
        } else if(t < 3.2){                    /* seeing stars */
          p.lean = b.dir * 88; p.la = p.ra = 160; p.mood = "wobble"; p.eyes = "dizzy"; b.y = 27;
          a.stars -= dt; if(a.stars <= 0){ a.stars = 0.5; b.w.spawn("star", b, b.dir * 70); }
        } else {                               /* dust off */
          var u = ease((t - 3.2) / 0.6);
          p.lean = b.dir * 88 * (1 - u); p.la = p.ra = 160 - 148 * u; p.mood = u > 0.6 ? "grin" : "wobble"; b.y = 27 * (1 - u);
          if(u >= 1){ b.y = 0; return true; }
        }
        return false;
      }
    },
    skate: {
      start: function(b, a){
        a.to = b.x < b.w.W / 2 ? b.w.W * rnd(0.7, 0.92) : b.w.W * rnd(0.08, 0.3);
        b.dir = a.to > b.x ? 1 : -1;
        var g = a.g = mk("g", {}, b.propBack);
        mk("path", { d: "M-24,-3 Q-28,-3 -28.5,-8 L-25,-7 L25,-7 L28.5,-8 Q28,-3 24,-3 Z", fill: pick(["#e5483b", "#2f80ed", "#1fb36f", "#8b5cf6"]), stroke: OUT, "stroke-width": 2, "stroke-linejoin": "round" }, g);
        mk("path", { d: "M-20,-5 L20,-5", stroke: "rgba(255,255,255,.55)", "stroke-width": 1.4, "stroke-dasharray": "3 2" }, g);
        a.wheels = [mk("circle", { cx: -15, cy: -2, r: 3.6, fill: "#f4f4f4", stroke: OUT, "stroke-width": 1.8 }, g),
                    mk("circle", { cx: 15, cy: -2, r: 3.6, fill: "#f4f4f4", stroke: OUT, "stroke-width": 1.8 }, g)];
        a.ollie = rnd(0.8, 1.6);
      },
      tick: function(b, a, dt, p){
        var d = a.to - b.x, done = Math.abs(d) < 3;
        var push = a.t < 0.9;                  /* a couple of kicks to get going */
        var v = (push ? 0.5 : 0.95) * b.w.H * dt;
        b.x += b.dir * Math.min(Math.abs(d), v);
        p.legMode = "spread"; p.lh = p.rh = 14; p.lk = p.rk = 26; p.bob = 3;
        p.la = p.ra = 75 + 8 * Math.sin(b.t * 3); p.le = p.re = 10;
        p.lean = -b.dir * 6; p.lookX = b.dir; p.mood = "grin"; p.brow = 1;
        if(push){ p.legMode = "walk"; p.rh = -35 * Math.sin(a.t * 7); p.rk = 20; p.lh = 6; p.lk = 10; }
        var oy = 0, ot = a.t - a.ollie;
        if(ot > 0 && ot < 0.7){ oy = 30 * Math.sin(Math.PI * ot / 0.7); p.la = p.ra = 120; }
        b.y = oy + 12;
        a.g.setAttribute("transform", "translate(0,10.6) rotate(" + f1(ot > 0 && ot < 0.7 ? -b.dir * 12 * Math.sin(Math.PI * ot / 0.7) : 0) + ")");
        if(done){ b.y = 0; if(a.g.parentNode) a.g.parentNode.removeChild(a.g); return true; }
        return false;
      }
    },
    /* clinking glasses: started on BOTH buddies by the world */
    cheers: {
      start: function(b, a){ a.stage = 0; },
      tick: function(b, a, dt, p){
        var o = a.other; if(!o || o.act !== "cheers"){ return true; }
        var gap = b.w.scale * 74;
        var target = (b.x + o.x) / 2 - b.dir * gap / 2;
        if(a.stage === 0){
          b.dir = o.x > b.x ? 1 : -1; target = (b.x + o.x) / 2 - b.dir * gap / 2;
          var d = target - b.x;
          if(Math.abs(d) > 2){
            b.x += (d < 0 ? -1 : 1) * Math.min(Math.abs(d), 0.5 * b.w.H * dt);
            a.ph = (a.ph || 0) + dt * 9.5; walkPose(p, a.ph, 1, d < 0 ? -1 : 1); return false;
          }
          a.ready = true;
          if(!o.actState.ready){ p.lookX = b.dir; p.mood = "grin"; return false; }
          a.stage = 1; a.t0 = a.t;
        }
        var u = a.t - a.t0;
        var lean = u < 0.45 ? ease(u / 0.45) : u < 0.7 ? 1 - 0.25 * Math.sin((u - 0.45) / 0.25 * Math.PI) : 1 - ease((u - 0.7) / 0.6);
        p.lean = b.dir * 16 * lean; p.lookX = b.dir; p.mood = u > 0.4 ? "grin" : "smile"; p.brow = 3 * lean;
        p.ra = p.la = 12 + 30 * lean;
        if(u > 0.42 && !a.clinked){
          a.clinked = true;
          if(b.dir > 0){ b.w.spawn("splash", b, 34); b.say(pick(["Cheers!", "Cheers!", "Prost!", "Skål!", "Salud!", "Bottoms up!"])); }
        }
        if(u > 1.5){ p.lean = 0; return true; }
        return false;
      }
    }
  };

  var WEIGHTS = [["walk", 30], ["idle", 12], ["wave", 9], ["dance", 9], ["jump", 8], ["sit", 9],
                 ["juggle", 7], ["trip", 4], ["skate", 6]];

  Buddy.prototype.choose = function(){
    var w = this.w;
    /* every so often, two free buddies meet in the middle and clink */
    if(Math.random() < 0.16 && w.buddies.length > 1){
      var mate = null, best = 1e9, i;
      for(i = 0; i < w.buddies.length; i++){
        var o = w.buddies[i];
        if(o === this || o.busy || o.act === "cheers") continue;
        var dd = Math.abs(o.x - this.x);
        if(dd < best){ best = dd; mate = o; }
      }
      if(mate && best < w.W * 0.6){ w.pair(this, mate); return; }
    }
    var total = 0, j, r;
    for(j = 0; j < WEIGHTS.length; j++) total += WEIGHTS[j][1];
    r = Math.random() * total;
    for(j = 0; j < WEIGHTS.length; j++){ r -= WEIGHTS[j][1]; if(r <= 0) break; }
    var name = WEIGHTS[Math.min(j, WEIGHTS.length - 1)][0];
    if(name === this.act && name !== "walk") name = "walk";
    this.begin(name);
  };

  Buddy.prototype.begin = function(name, extra){
    /* a skateboard or juggling caps never outlive the activity that brought them */
    while(this.propFront.firstChild) this.propFront.removeChild(this.propFront.firstChild);
    while(this.propBack.firstChild) this.propBack.removeChild(this.propBack.firstChild);
    this.act = name; this.actState = extra || {}; this.actState.t = 0; this.y = 0;
    ACTS[name].start(this, this.actState);
  };

  Buddy.prototype.tick = function(dt){
    this.t += dt;
    this.nextBlink -= dt;
    if(this.blinkT > 0) this.blinkT -= dt;
    else if(this.nextBlink <= 0){ this.blinkT = 0.13; this.nextBlink = rnd(2, 5.5); }
    if(!this.act) this.choose();
    var p = rest(); p.lookX = this.dir * 0.4;
    this.actState.t += dt;
    var done = ACTS[this.act].tick(this, this.actState, dt, p);
    this.pose = p;
    /* bubbles keep rising in the beer */
    for(var i = 0; i < this.fizz.length; i++){
      var f = this.fizz[i]; f.y -= f.v * dt;
      if(f.y < -87){ f.y = -33; f.x = rnd(-18, 18); }
      f.el.setAttribute("cx", f1(f.x + Math.sin(this.t * 3 + i) * 0.8)); f.el.setAttribute("cy", f1(f.y));
    }
    this.apply();
    if(done){ this.act = null; }
  };

  Buddy.prototype.say = function(text){ this.w.spawn("say", this, 0, text); };
  Buddy.prototype.destroy = function(){ if(this.root.parentNode) this.root.parentNode.removeChild(this.root); };

  /* ---------------------------------------------------------------- the world --- */
  function World(stage){
    this.stage = stage;
    this.svg = mk("svg", { "class": "bb-svg", "aria-hidden": "true" });
    this.svg.style.overflow = "visible";
    stage.appendChild(this.svg);
    this.layer = mk("g", {}, this.svg);
    this.fx = mk("g", {}, this.svg);
    this.buddies = []; this.parts = [];
    this.measure();
  }
  World.prototype.measure = function(){
    var W = this.stage.clientWidth || 1280, H = this.stage.clientHeight || 160;
    this.W = W; this.H = H;
    this.svg.setAttribute("width", W); this.svg.setAttribute("height", H);
    this.svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    this.scale = H / 150;
    this.floor = H - H * 0.04;
  };
  World.prototype.pair = function(a, b){
    var sa = { other: b }, sb = { other: a };
    a.begin("cheers", sa); b.begin("cheers", sb);
  };
  World.prototype.setColors = function(colors){
    colors = (colors && colors.length ? colors : ["#e0a63a", "#c0571f", "#f3c745", "#3b1d0e"]).slice(0, 8);
    var want = clamp(Math.round(this.W / (this.H * 2.1)), 3, 6);
    while(this.buddies.length > want) this.buddies.pop().destroy();
    var i;
    for(i = 0; i < want; i++){
      var c = colors[i % colors.length];
      if(this.buddies[i]) this.buddies[i].setColor(c);
      else { var nb = new Buddy(this, c); nb.x = (i + 0.5) / want * this.W + rnd(-0.05, 0.05) * this.W; this.buddies.push(nb); }
    }
    /* back row first */
    var sorted = this.buddies.slice().sort(function(x, y){ return y.lane - x.lane; });
    for(i = 0; i < sorted.length; i++) this.layer.appendChild(sorted[i].root);
  };

  World.prototype.spawn = function(kind, b, dx, text){
    var s = b.w.scale * b.size, g = mk("g", {}, this.fx), part = { g: g, t: 0, kind: kind };
    var x = b.x + dx * s * (kind === "splash" ? 1 : 1), y = this.floor - (b.y + (kind === "puff" ? 2 : 122)) * s;
    if(kind === "note"){
      var tx = mk("text", { x: 0, y: 0, "font-size": 18, fill: pick(["#ffd166", "#ff8fab", "#8ecae6", "#b9fbc0"]),
                             "font-family": "Barlow, Arial, sans-serif", "font-weight": 600 }, g);
      tx.textContent = pick(["♪", "♫", "♬"]);
      part.x = x + rnd(-20, 20) * s; part.y = y; part.vx = rnd(-12, 12); part.vy = -38; part.life = 1.6; part.sc = s;
    } else if(kind === "z"){
      var tz = mk("text", { x: 0, y: 0, "font-size": 16, fill: "#dfe7ff", "font-family": "Barlow, Arial, sans-serif", "font-weight": 600 }, g);
      tz.textContent = "z";
      part.x = x + 14 * s; part.y = y + 40 * s; part.vx = 14; part.vy = -22; part.life = 2.2; part.sc = s; part.grow = true;
    } else if(kind === "star"){
      mk("path", { d: "M0,-6 L1.8,-1.8 L6,0 L1.8,1.8 L0,6 L-1.8,1.8 L-6,0 L-1.8,-1.8 Z", fill: "#ffe066", stroke: OUT, "stroke-width": 1 }, g);
      part.cx = x; part.cy = this.floor - 38 * s; part.ang = rnd(0, 6); part.life = 1.5; part.sc = s; part.orbit = true;
    } else if(kind === "puff"){
      var k; part.dots = [];
      for(k = 0; k < 6; k++) part.dots.push({ el: mk("circle", { r: rnd(3, 5), fill: "rgba(255,255,255,.55)" }, g),
                                              x: x + rnd(-10, 10) * s, y: this.floor - 2 * s, vx: rnd(-40, 40) * s / 1.4, vy: rnd(-20, -6) * s });
      part.life = 0.7;
    } else if(kind === "splash"){
      var j; part.dots = [];
      var sx0 = b.x + b.dir * 26 * s, sy0 = this.floor - 108 * s;
      for(j = 0; j < 12; j++) part.dots.push({ el: mk("circle", { r: rnd(2, 4.5) * s * 0.8, fill: j % 3 ? "#fffaf0" : b.color, stroke: OUT, "stroke-width": 0.8 }, g),
                                               x: sx0 + rnd(-4, 4) * s, y: sy0, vx: rnd(-70, 70) * s / 1.3, vy: rnd(-120, -50) * s / 1.3, grav: 260 * s / 1.3 });
      part.life = 1.1;
    } else if(kind === "say"){
      var fs = 21;
      var t2 = mk("text", { x: 0, y: 0, "font-size": fs, fill: "#1b1206", "text-anchor": "middle",
                            "font-family": "Barlow, Arial, sans-serif", "font-weight": 600 }, null);
      t2.textContent = text;
      var wpx = Math.max(54, text.length * fs * 0.52 + 22);
      mk("rect", { x: -wpx / 2, y: -fs - 9, width: wpx, height: fs + 16, rx: 12, fill: "#fff", stroke: OUT, "stroke-width": 1.8 }, g);
      mk("path", { d: "M-6,6.6 L0,14 L4,6.6", fill: "#fff", stroke: OUT, "stroke-width": 1.8, "stroke-linejoin": "round" }, g);
      mk("path", { d: "M-5,5.4 L4,5.4", stroke: "#fff", "stroke-width": 3 }, g);
      g.appendChild(t2); t2.setAttribute("y", -3);
      part.follow = b; part.life = 2.3; part.sc = s;
    }
    this.parts.push(part);
  };

  World.prototype.tickParts = function(dt){
    var i, k, p;
    for(i = this.parts.length - 1; i >= 0; i--){
      p = this.parts[i]; p.t += dt;
      var a = 1 - p.t / p.life;
      if(a <= 0){ this.fx.removeChild(p.g); this.parts.splice(i, 1); continue; }
      if(p.dots){
        for(k = 0; k < p.dots.length; k++){
          var d = p.dots[k];
          d.vy += (d.grav || 0) * dt; d.x += d.vx * dt; d.y += d.vy * dt;
          d.el.setAttribute("cx", f1(d.x)); d.el.setAttribute("cy", f1(d.y));
        }
        p.g.setAttribute("opacity", f1(Math.min(1, a * 2) * 100) / 100);
      } else if(p.orbit){
        p.ang += dt * 5;
        p.g.setAttribute("transform", "translate(" + f1(p.cx + Math.cos(p.ang) * 16 * p.sc) + "," + f1(p.cy + Math.sin(p.ang) * 5 * p.sc) + ") scale(" + f1(p.sc * 100) / 100 + ")");
        p.g.setAttribute("opacity", f1(Math.min(1, a * 3) * 100) / 100);
      } else if(p.follow){
        var b = p.follow, s = p.sc;
        var pop = Math.min(1, p.t / 0.15);
        p.g.setAttribute("transform", "translate(" + f1(b.x) + "," + f1(this.floor - (b.y + 146) * s) + ") scale(" + f1(s * (0.6 + 0.4 * pop) * 100) / 100 + ")");
        p.g.setAttribute("opacity", f1(Math.min(1, a * 4) * 100) / 100);
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt;
        var sc = p.sc * (p.grow ? 0.8 + p.t * 0.5 : 1);
        p.g.setAttribute("transform", "translate(" + f1(p.x + Math.sin(p.t * 4) * 4) + "," + f1(p.y) + ") scale(" + f1(sc * 100) / 100 + ")");
        p.g.setAttribute("opacity", f1(Math.min(1, a * 2) * 100) / 100);
      }
    }
  };

  /* ---------------------------------------------------------------- loop --- */
  var world = null, raf = null, last = 0, acc = 0, colorsNow = null;
  var reqFrame = window.requestAnimationFrame || window.webkitRequestAnimationFrame ||
                 function(f){ return setTimeout(function(){ f(Date.now()); }, 33); };
  var cancelFrame = window.cancelAnimationFrame || window.webkitCancelAnimationFrame || clearTimeout;

  function frame(now){
    raf = reqFrame(frame);
    if(!world) return;
    if(!last) last = now;
    var dt = (now - last) / 1000; last = now;
    acc += dt;
    if(acc < 0.03) return;                 /* ~30 fps is plenty, and kind to a Fire TV */
    dt = Math.min(acc, 0.08); acc = 0;
    if(document.hidden) return;
    for(var i = 0; i < world.buddies.length; i++) world.buddies[i].tick(dt);
    world.tickParts(dt);
  }

  function onResize(){
    if(!world) return;
    var oldW = world.W;
    world.measure();
    for(var i = 0; i < world.buddies.length; i++) world.buddies[i].x = world.buddies[i].x / oldW * world.W;
    world.setColors(colorsNow);
  }

  window.BeerBuddies = {
    start: function(stage, colors){
      colorsNow = colors;
      if(world && world.stage === stage){ world.setColors(colors); return; }
      this.stop();
      world = new World(stage);
      world.setColors(colors);
      last = 0; raf = reqFrame(frame);
      window.addEventListener("resize", onResize);
    },
    setColors: function(colors){ colorsNow = colors; if(world) world.setColors(colors); },
    stop: function(){
      if(raf) cancelFrame(raf); raf = null;
      window.removeEventListener("resize", onResize);
      if(world && world.svg.parentNode) world.svg.parentNode.removeChild(world.svg);
      world = null;
    },
    running: function(){ return !!world; },
    /* for testing: make buddy i do something now */
    force: function(i, name){ if(world && world.buddies[i] && ACTS[name]){ var b = world.buddies[i]; if(name === "cheers" && world.buddies[i + 1]) world.pair(b, world.buddies[i + 1]); else b.begin(name); } }
  };
})();
