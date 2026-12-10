/* Beer Buddies v2: painted cartoon characters for the "New" TV style.

   Every character is a set of painted frames (buddies/chars/<name>-<frame>.webp, made
   by editing one base painting so the frames line up). Each one has a repertoire of
   actions: frame sequences played with a soft cross-fade, plus smooth motion (walking,
   skating, hops, sway, squash) on every screen refresh. A director keeps them busy:
   wandering to new spots, switching acts with random timing, and now and then doing
   things together (the dancer joins the guitarist, a party moment, a toast).

   Plain ES5 and DOM transforms (GPU-composited) for Fire TV's old Chromium.
     BeerBuddies.start(stageEl, colors, { zone: "floor" | "ledge" })
     BeerBuddies.stop()                                                        */
(function(){
  "use strict";

  var CAST = window.BEER_CAST || {};
  var BASE = (function(){
    var s = document.querySelector('script[src*="characters.js"]');
    return s ? s.getAttribute("src").replace(/characters\.js.*$/, "") : "";
  })() + "buddies/chars/";

  function rnd(a, b){ return a + Math.random() * (b - a); }
  function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function has(c, f){ return !!(CAST[c] && CAST[c].frames[f]); }
  function src(c, f){ return BASE + c + "-" + f + ".webp?v=" + (CAST[c] ? CAST[c].v : 1); }
  function keys(o){ var k, out = []; for(k in o) if(o.hasOwnProperty(k)) out.push(k); return out; }

  /* ------------------------------------------------------------ repertoires ---
     seq: frames in order (looped for the action's duration), fps, travel speed in
     character-heights per second, bob/sway/hop amounts, effects and lines to say.
     shuffle: pick frames at random instead of in order. */
  var WALK = ["walk1", "walk2", "walk3", "walk4"];
  var ACTS = {
    guitar: {
      zone: "floor",
      play: { w: 5, dur: [9, 16], fps: 5, bob: 0.02, sway: 3, fx: "notes",
              seq: ["base", "play2", "base", "play2", "play3", "play2", "base", "play2", "sing", "sing", "play2", "base",
                    "play2", "base", "rock", "rock", "play2", "base", "play2", "play3"],
              say: ["Hit it!", "One more song!", "This one's for the brewers!", "Wonderwall?", "Ale-elujah!"] },
      walk: { w: 3, seq: WALK, fps: 7, travel: 0.5, bob: 0.018 },
      bow:  { w: 1, dur: [2.6, 2.6], fps: 2.5, once: true, seq: ["base", "bow", "bow", "bow", "base"], say: ["Thank you!", "You've been great!"] }
    },
    chef: {
      zone: "floor",
      grill: { w: 6, dur: [10, 16], fps: 3.2, fx: "smoke", bob: 0.01, sway: 1.5,
               seq: ["base", "base", "flip1", "flip2", "base", "shimmy", "base", "taste", "hot", "base", "flip1", "flip2", "base"],
               say: ["Snags are on!", "Who wants a snag?", "Burnt is a flavour!", "Nearly done...", "Sausage sizzle!"] },
      wave:  { w: 2, dur: [2.4, 3.2], fps: 2, seq: ["wave", "base", "wave"], fx: "smoke", say: ["Oi oi!", "G'day!", "Grab a snag!"] },
      dance: { w: 1, dur: [3, 4.5], fps: 3, seq: ["shimmy", "base", "shimmy", "base"], bob: 0.03, sway: 5, fx: "smoke" },
      anchored: true                       /* the barbecue never moves: he stays with it, facing it */
    },
    skater: {
      zone: "floor",
      ride:  { w: 6, fps: 6, travel: 1.25, cross: true, fx: "dust",
               seq: ["push1", "push2", "push1", "push2", "base", "base", "crouch", "ollie", "ollie", "land", "base", "trick", "trick", "base"],
               hopOn: "ollie", hop: 0.32, say: ["Radical!", "Watch this!", "Hop on!", "Yeeew!"] },
      chill: { w: 2, dur: [2.5, 4], fps: 2, seq: ["base", "trick", "base"], bob: 0.015, sway: 2 }
    },
    cowboy: {
      zone: "floor",
      lasso: { w: 5, dur: [6, 10], fps: 6, seq: ["lasso1", "lasso2", "lasso1", "lasso2", "lasso1", "lasso2", "lasso1", "lasso2",
                                                 "lasso3", "lasso3", "base", "tip", "tip", "base"],
               say: ["Yee-haw!", "Giddy up!", "Rodeo time!", "Howdy partner!"] },
      walk:  { w: 4, seq: WALK, fps: 6, travel: 0.4, bob: 0.02, sway: 3 },
      tip:   { w: 2, dur: [2.2, 3], fps: 2, seq: ["tip", "tip", "base"], say: ["Howdy!", "Ma'am.", "Evenin'."] }
    },
    dancer: {
      zone: "floor",
      dance: { w: 6, dur: [7, 13], fps: 3.6, shuffle: ["d1", "d2", "d3", "d4", "d5", "d6", "base"], bob: 0.035, sway: 6,
               hopOn: "d5", hop: 0.16, fx: "notes", say: ["Woo!", "Party!", "Feel the hops!", "Dance floor's open!"] },
      walk:  { w: 4, seq: WALK, fps: 8, travel: 0.6, bob: 0.025 }
    },
    stout: {
      zone: "floor",
      walk:   { w: 5, seq: WALK, fps: 6, travel: 0.42, bob: 0.018 },
      cheers: { w: 3, dur: [2.6, 3.4], fps: 2, seq: ["base", "cheers", "cheers", "sip", "base"], fx: "foam",
                say: ["Cheers!", "Sláinte!", "Bottoms up!", "To the brewers!"] },
      laugh:  { w: 2, dur: [2.5, 3.5], fps: 3, seq: ["laugh", "base", "laugh", "laugh", "base"], bob: 0.03, say: ["Ha! Classic!", "Stop it!"] },
      wave:   { w: 2, dur: [2, 3], fps: 2, seq: ["wave", "base", "wave"], say: ["G'day!", "Oi oi!"] },
      yawn:   { w: 1, dur: [3, 3.6], fps: 1.6, seq: ["yawn", "yawn", "base"] }
    },
    sitter: {
      zone: "ledge",
      kick:   { w: 5, dur: [5, 9], fps: 3.2, seq: ["kick1", "kick2"], bob: 0.008 },
      sip:    { w: 3, dur: [2.6, 3.4], fps: 1.6, seq: ["base", "sip", "sip", "base"] },
      cheers: { w: 2, dur: [2.4, 3], fps: 2, seq: ["cheers", "cheers", "base"], fx: "foam", say: ["Cheers!", "Up here!", "Bottoms up!"] },
      point:  { w: 2, dur: [2.4, 3.2], fps: 2.4, seq: ["point", "kick1", "point"], say: ["Ha! Look at him!", "Nice moves!", "Nailed it!"] },
      doze:   { w: 1, dur: [6, 9], fps: 1, seq: ["doze"], fx: "zzz" }
    },
    fisher: {
      zone: "ledge",
      fish: { w: 6, dur: [9, 15], fps: 2.2, seq: ["base", "wait", "wait", "base", "wait", "wait", "bite", "reel", "reel", "bite", "reel", "catch", "catch", "base"],
              say: ["Got one!", "Hop catch!", "Too small!", "Nibble nibble...", "The big one!"] },
      yawn: { w: 1, dur: [3, 3.6], fps: 1.4, seq: ["wait", "yawn", "yawn", "wait"] }
    }
  };

  /* every floor character can stop and look the other way for a moment */
  (function(){ for(var k in ACTS) if(ACTS.hasOwnProperty(k) && ACTS[k].zone === "floor" && !ACTS[k].anchored)
    ACTS[k].pause = { w: 2, dur: [0.8, 2.2], fps: 1, seq: ["base"], turn: true, bob: 0.008 }; })();
  function moveAct(b){ var r = b.rep; return r.walk ? "walk" : r.push ? "push" : r.ride ? "ride" : null; }

  /* ------------------------------------------------------------ gags ---
     Scripted funny moments. Each step: frame(s) f for t seconds; optional fps (cycle
     frames), fx at the start, a line to say, a hop (height in char-heights), a move
     (char-heights, + = the way it faces), a lean/fall angle rot, and wob (drunk sway).
     react: other characters (by name) who respond with an act when it lands. */
  var GAGS = {
    flare: { who: "chef", react: { stout: "laugh", sitter: "point", dancer: "walk" }, steps: [
      { f: ["base", "flip1"], t: 1.4, fps: 3 },
      { f: "flip2", t: 0.35, fx: "flame" },
      { f: "scared", t: 1.3, hop: 0.28, say: ["AAARGH!", "WHOA!", "MY FOAM!"] },
      { f: "singed", t: 3.2, fx: "soot", say: ["...I meant to do that.", "Extra crispy!", "Who turned the gas up?"] },
      { f: "base", t: 0.8 } ] },
    drunk: { who: "stout", react: { sitter: "point", chef: "wave" }, steps: [
      { f: "tipsy", t: 2.4, wob: 9, say: ["*hic*"] },
      { f: ["tipsy", "base"], t: 1.6, fps: 2, wob: 12, say: ["One more... *hic*"] },
      { f: "stagger", t: 1.2, move: 0.35, wob: 16 },
      { f: "fall", t: 3.6, fx: "thud", hop: 0.12 },
      { f: "fall", t: 0.1, fx: "stars" },
      { f: "dazed", t: 3, fx: "stars", say: ["Who moved the floor?", "I'm fine. Totally fine.", "Pretty stars..."] },
      { f: "base", t: 1 } ] },
    wipeout: { who: "skater", react: { cowboy: "tip", sitter: "point" }, steps: [
      { f: ["push1", "push2"], t: 1.4, fps: 6, move: 1.6 },
      { f: "crouch", t: 0.3, move: 0.3 },
      { f: "wipeout", t: 0.8, hop: 0.45, move: 0.7, say: ["WHOOOA!"] },
      { f: "crashed", t: 0.1, fx: "thud" },
      { f: "crashed", t: 3, fx: "stars", say: ["Nailed it.", "Totally meant that.", "Ow."] },
      { f: "base", t: 0.8 } ] },
    snap: { who: "guitar", react: { dancer: "dance" }, steps: [
      { f: ["base", "play2"], t: 2.4, fps: 5, fx: "notes" },
      { f: "play3", t: 0.3 },
      { f: "snap", t: 2.4, hop: 0.1, say: ["TWANG!", "*SPROING*"] },
      { f: "base", t: 1.2, say: ["...unplugged set it is."] } ] },
    slip: { who: "dancer", react: { stout: "laugh", sitter: "point" }, steps: [
      { f: ["d1", "d2", "d3"], t: 2.2, fps: 3.6, fx: "notes" },
      { f: "slip", t: 0.9, hop: 0.3, move: 0.3, say: ["WHOOPS!"] },
      { f: "slip", t: 0.1, fx: "thud" },
      { f: "base", t: 1.8, say: ["I'm OK!", "Totally choreographed."] } ] },
    tangle: { who: "cowboy", react: { skater: "chill", sitter: "point" }, steps: [
      { f: ["lasso1", "lasso2"], t: 2.2, fps: 6, say: ["Watch this, partner!"] },
      { f: "tangled", t: 0.1, fx: "thud" },
      { f: "tangled", t: 3.4, hop: 0.06, say: ["Nobody saw that.", "Little help here?"] },
      { f: "base", t: 1 } ] },
    startle: { who: "sitter", react: { fisher: "yawn" }, steps: [
      { f: "doze", t: 3.6, fx: "zzz" },
      { f: "startle", t: 1.3, hop: 0.12, say: ["WHOA!", "I'm awake!"] },
      { f: "base", t: 1.4, say: ["...that was close."] } ] },
    ladder: { who: "stout", enters: true, react: { sitter: "point", guitar: "play" }, steps: [
      { f: ["carry1", "carry2"], fps: 4, walkTo: "spot", t: 99, say: ["Hold my beer...", "Make way!", "Ladder coming through!"] },
      { f: "base", t: 1.0, ladder: "raise" },
      { f: ["climb1", "climb2"], fps: 3, t: 4.6, climb: 1 },
      { f: "top", t: 3.8, climb: 1, say: ["Best seat in the house!", "I can see the brewery from here!", "Who ordered a tall one?", "Top shelf!"] },
      { f: ["climb1", "climb2"], fps: 3, t: 3.6, climb: 0 },
      { f: "base", t: 1.0, ladder: "lower" },
      { f: ["carry1", "carry2"], fps: 4, walkTo: "off", t: 99 } ] },
    boot: { who: "fisher", react: { sitter: "point" }, steps: [
      { f: "wait", t: 2.4 },
      { f: ["bite", "reel"], t: 1.8, fps: 3, say: ["Big one!"] },
      { f: "boot", t: 3, say: ["...a boot.", "Not again.", "Size nine?"] },
      { f: "base", t: 1 } ] }
  };

  /* ------------------------------------------------------------ a character --- */
  function Buddy(world, name, x){
    this.w = world; this.name = name; this.rep = ACTS[name];
    this.x = x; this.y = 0; this.dir = 1; this.t = rnd(0, 9);
    this.act = null; this.actT = 0; this.frame = ""; this.lastAct = ""; this.to = x;
    var m = CAST[name]; this.aspect = m ? m.w / m.h : 1;
    var el = this.el = document.createElement("div"); el.className = "bb2";
    var sh = this.sh = document.createElement("div"); sh.className = "bb2-sh";
    var inner = this.inner = document.createElement("div"); inner.className = "bb2-in";
    this.imgs = [document.createElement("img"), document.createElement("img")];
    this.imgs[0].alt = this.imgs[1].alt = ""; this.top = 0;
    inner.appendChild(this.imgs[0]); inner.appendChild(this.imgs[1]);
    if(world.zone === "floor") el.appendChild(sh);
    el.appendChild(inner); world.stage.appendChild(el);
    this.size();
    this.show("base", true);
  }
  Buddy.prototype.size = function(){
    var h = this.w.charH * (this.rep.scale || 1), wd = h * this.aspect;
    this.h = h; this.wd = wd;
    this.inner.style.width = wd + "px"; this.inner.style.height = h + "px";
    this.inner.style.marginLeft = (-wd / 2) + "px"; this.inner.style.marginTop = (-h) + "px";
    this.sh.style.width = (wd * 0.55) + "px"; this.sh.style.marginLeft = (-wd * 0.275) + "px";
  };
  /* cross-fade to a new painted frame: the hidden layer takes the new picture and
     fades up over the old one, then the old one drops away */
  Buddy.prototype.show = function(f, instant){
    if(!has(this.name, f)) f = "base";
    if(f === this.frame) return;
    this.frame = f;
    var next = this.imgs[1 - this.top], cur = this.imgs[this.top];
    next.src = src(this.name, f);
    var tr = instant ? "none" : "opacity .1s linear";
    next.style.transition = next.style.webkitTransition = tr;
    next.style.zIndex = 2; cur.style.zIndex = 1;
    next.style.opacity = 1;
    var self = this, c = cur;
    setTimeout(function(){ if(self.imgs[self.top] !== c){ c.style.transition = c.style.webkitTransition = "none"; c.style.opacity = 0; } }, instant ? 0 : 130);
    this.top = 1 - this.top;
  };

  Buddy.prototype.choose = function(){
    var rep = this.rep, names = [], total = 0, k, i, r;
    for(k in rep) if(rep.hasOwnProperty(k) && rep[k] && rep[k].w){
      if(k === this.lastAct && keys(rep).length > 3) continue;
      names.push(k); total += rep[k].w;
    }
    r = Math.random() * total;
    for(i = 0; i < names.length; i++){ r -= rep[names[i]].w; if(r <= 0) break; }
    this.begin(names[Math.min(i, names.length - 1)]);
  };

  Buddy.prototype.gag = function(name){
    var g = GAGS[name]; if(!g) return;
    this.act = "gag:" + name; this.a = { gag: g, fps: 3 }; this.g = g; this.si = -1; this.sT = 0; this.actT = 0;
    this.lastAct = this.act; this.rot = 0; this.climbFrom = 0;
    var W = this.w.W; this.gagSpot = pick([0.22, 0.3, 0.7, 0.78]) * W;
    this.nextStep();
  };
  Buddy.prototype.nextStep = function(){
    this.si++; this.sT = 0; this.fT = 0; this.idx = 0; this.climbFrom = this.y;
    var st = this.g.steps[this.si]; if(!st) return false;
    if(st.fx) this.w.fx(st.fx, this);
    if(st.say) this.w.say(this, pick(st.say));
    this.show(typeof st.f === "string" ? st.f : st.f[0]);
    if(this.si === 2 && this.g.react) this.w.react(this.g.react, this);
    return true;
  };
  Buddy.prototype.begin = function(name, opts){
    var a = this.rep[name]; if(!a) return;
    if(this.g) return;                     /* never cut a gag short */
    this.act = name; this.a = a; this.actT = 0; this.lastAct = name; this.idx = 0; this.fT = 0;
    this.fxT = 0.3; this.said = false;
    this.dur = a.dur ? rnd(a.dur[0], a.dur[1]) : 99;
    if(a.travel){
      var W = this.w.W, m = this.wd * 0.5 + 10;
      if(opts && opts.to != null) this.to = opts.off ? opts.to : clamp(opts.to, m, W - m);
      else if(a.cross) this.to = this.x < W / 2 ? rnd(W * 0.72, W - m) : rnd(m, W * 0.28);
      else {
        /* head for the emptiest spot on the bar, so they spread out instead of piling up */
        var best = this.x, bestGap = -1, c, k2, gap, o;
        for(var tries = 0; tries < 14; tries++){
          c = rnd(m, W - m); if(Math.abs(c - this.x) < W * 0.12) continue;
          gap = 1e9;
          for(k2 = 0; k2 < this.w.buddies.length; k2++){
            o = this.w.buddies[k2]; if(o === this) continue;
            gap = Math.min(gap, Math.abs(c - o.x), Math.abs(c - (o.a && o.a.travel ? o.to : o.x)));
          }
          if(gap > bestGap){ bestGap = gap; best = c; }
        }
        this.to = best;
      }
      this.dir = this.to >= this.x ? 1 : -1;
    }
    if(a.turn) this.dir = -this.dir;
    this.sayLater = a.say && Math.random() < 0.55 ? rnd(0.4, 1.6) : -1;
  };

  /* coming on and going off: walk in from an edge, walk out past the nearest edge */
  Buddy.prototype.enter = function(gagName){
    var W = this.w.W, side = Math.random() < 0.5 ? -1 : 1;
    this.away = false; this.leaving = false; this.g = null; this.act = null;
    this.el.style.display = ""; this.el.style.opacity = 1;
    if(this.w.zone === "ledge"){ this.pop = { t: 0, dir: 1 }; return; }
    this.x = side < 0 ? -this.wd * 0.7 : W + this.wd * 0.7; this.dir = -side;
    if(gagName){ this.gag(gagName); return; }
    var mv = moveAct(this); if(mv) this.begin(mv);
  };
  Buddy.prototype.exit = function(){
    if(this.g || this.away || this.leaving) return;
    if(this.w.zone === "ledge"){ this.leaving = true; this.pop = { t: 0, dir: -1 }; return; }
    var mv = moveAct(this); if(!mv) return;
    var W = this.w.W, side = this.x < W / 2 ? -1 : 1;
    this.leaving = true; this.act = null;
    this.begin(mv, { to: side < 0 ? -this.wd * 0.8 : W + this.wd * 0.8, off: true });
  };
  Buddy.prototype.goAway = function(){
    this.away = true; this.leaving = false; this.act = null; this.g = null;
    this.el.style.display = "none"; this.awayT = rnd(10, 45);
  };

  Buddy.prototype.tickGag = function(dt){
    var st = this.g.steps[this.si], H = this.h, flip = this.dir < 0 ? -1 : 1;
    this.sT += dt; this.fT += dt;
    if(typeof st.f !== "string" && st.fps && this.fT >= 1 / st.fps){ this.fT = 0; this.idx++; this.show(st.f[this.idx % st.f.length]); }
    var u = Math.min(1, this.sT / st.t), arrived = false;
    if(st.walkTo){
      var W2 = this.w.W, tx = st.walkTo === "off" ? (this.x < W2 / 2 ? -this.wd * 0.8 : W2 + this.wd * 0.8) : this.gagSpot;
      if(st.walkTo === "off" && this.offTo == null) this.offTo = tx;
      if(st.walkTo === "off") tx = this.offTo;
      var dd = tx - this.x, vv = 0.42 * H * dt;
      this.dir = dd >= 0 ? 1 : -1; flip = this.dir;
      if(Math.abs(dd) <= vv){ this.x = tx; arrived = true; } else this.x += this.dir * vv;
    }
    if(st.ladder) this.w.ladder(this, st.ladder, u);
    if(st.move){
      var m = this.w.W, nx = this.x + st.move * H * flip * dt / st.t;
      this.x = clamp(nx, this.wd * 0.5, m - this.wd * 0.5);
    }
    var hop = st.hop ? st.hop * H * Math.sin(u * Math.PI) : 0;
    var wob = st.wob ? st.wob * Math.sin(this.t * 3.1) : 0;
    if(st.climb != null){
      var cu = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      this.y = this.climbFrom + (st.climb * this.w.climbH - this.climbFrom) * cu + 2 * Math.abs(Math.sin(this.t * 9));
    } else this.y = hop;
    var lean = wob, sq = 1 + 0.014 * Math.sin(this.t * 6);
    this.el.style.transform = this.el.style.webkitTransform = "translate3d(" + this.x.toFixed(1) + "px," + (this.w.floor - this.y).toFixed(1) + "px,0)";
    this.inner.style.transform = this.inner.style.webkitTransform =
      "rotate(" + (lean * flip).toFixed(2) + "deg) scale(" + (flip * (2 - sq)).toFixed(3) + "," + sq.toFixed(3) + ")";
    this.sh.style.transform = this.sh.style.webkitTransform = "translate3d(0," + this.y.toFixed(1) + "px,0) scale(" + Math.max(0.4, 1 - this.y / H * 1.6).toFixed(2) + ",1)";
    if((this.sT >= st.t || (st.walkTo && arrived)) && !this.nextStep()){
      var gone = this.g.enters; this.g = null; this.act = null; this.offTo = null;
      if(gone) this.goAway();
    }
  };

  Buddy.prototype.tick = function(dt){
    this.t += dt;
    if(this.pop){
      /* on the beam: rise up from behind it, or sink down behind it */
      var pp = this.pop; pp.t += dt; var pu = Math.min(1, pp.t / 0.7), vis = pp.dir > 0 ? pu : 1 - pu;
      this.el.style.opacity = vis.toFixed(2);
      this.el.style.transform = this.el.style.webkitTransform = "translate3d(" + this.x.toFixed(1) + "px," + (this.w.floor + (1 - vis) * this.h * 0.5).toFixed(1) + "px,0)";
      if(pu >= 1){ this.pop = null; if(pp.dir < 0){ this.goAway(); return; } }
      else return;
    }
    if(this.g){ this.tickGag(dt); return; }
    if(!this.act) this.choose();
    var a = this.a; this.actT += dt; this.fT += dt;
    /* next painted frame */
    var step = 1 / (a.fps || 3);
    if(this.fT >= step){
      this.fT -= step;
      if(a.shuffle){ var f, guard = 0; do { f = pick(a.shuffle); } while(f === this.frame && ++guard < 5); this.show(f); }
      else { this.idx++; if(a.once && this.idx >= a.seq.length) this.idx = a.seq.length - 1; this.show(a.seq[this.idx % a.seq.length]); }
    }
    /* travel */
    var done = false, H = this.h;
    if(a.travel){
      var d = this.to - this.x, v = a.travel * H * dt;
      if(Math.abs(d) <= v){ this.x = this.to; done = true; } else this.x += (d > 0 ? 1 : -1) * v;
    } else if(this.actT >= this.dur) done = true;
    /* motion: bob on the frame beat, sway, squash and stretch, hops */
    var beat = this.t * Math.PI * (a.fps || 3);
    var bob = (a.bob || 0.012) * H * Math.abs(Math.sin(beat));
    var hop = 0;
    if(a.hop && this.frame === a.hopOn){ this.hopT = (this.hopT || 0) + dt; hop = a.hop * H * Math.sin(Math.min(1, this.hopT / 0.45) * Math.PI); }
    else this.hopT = 0;
    var sway = (a.sway || 1.2) * Math.sin(this.t * 1.7);
    var sq = 1 + 0.016 * Math.sin(beat * 2);
    this.y = bob + hop;
    /* effects and lines */
    if(a.fx){ this.fxT -= dt; if(this.fxT <= 0){ this.fxT = a.fx === "smoke" ? 0.2 : a.fx === "dust" ? 0.14 : a.fx === "zzz" ? 1.1 : a.fx === "foam" ? 0.08 : 0.55; this.w.fx(a.fx, this); } }
    if(this.sayLater >= 0 && this.actT >= this.sayLater && !this.said){ this.said = true; this.w.say(this, pick(a.say)); }
    var flip = this.dir < 0 ? -1 : 1;
    this.el.style.transform = this.el.style.webkitTransform = "translate3d(" + this.x.toFixed(1) + "px," + (this.w.floor - this.y).toFixed(1) + "px,0)";
    this.inner.style.transform = this.inner.style.webkitTransform =
      "rotate(" + (sway * flip).toFixed(2) + "deg) scale(" + (flip * (2 - sq)).toFixed(3) + "," + sq.toFixed(3) + ")";
    this.sh.style.transform = this.sh.style.webkitTransform = "translate3d(0," + this.y.toFixed(1) + "px,0) scale(" + Math.max(0.4, 1 - this.y / H * 1.6).toFixed(2) + ",1)";
    if(done){
      this.act = null;
      if(this.leaving){ this.goAway(); return; }
      this.w.after(this);
    }
  };

  /* ------------------------------------------------------------ the stage --- */
  function World(stage, opts){
    this.stage = stage; this.zone = (opts && opts.zone) || "floor";
    this.buddies = []; this.parts = []; this.party = rnd(45, 75);
    this.gagT = this.zone === "floor" ? rnd(14, 24) : rnd(45, 70); this.deck = [];
    this.target = this.rollTarget(); this.targetT = rnd(35, 80); this.dirT = 1.5; this.churnT = rnd(18, 35);
    this.measure();
  }
  World.prototype.measure = function(){
    this.W = this.stage.clientWidth || 1280; this.H = this.stage.clientHeight || 200;
    this.charH = this.zone === "ledge" ? this.H * 1.0 : this.H * 0.9;
    this.floor = this.zone === "ledge" ? this.H * 1.5 : this.H * 0.94;
    /* how far up the ladder goes: from the bar to the top of the beer list (about 25% down the screen) */
    var r = this.stage.getBoundingClientRect ? this.stage.getBoundingClientRect() : { top: 0 };
    this.climbH = Math.max(this.H, r.top + this.floor - (window.innerHeight || 1080) * 0.245);
    for(var i = 0; i < this.buddies.length; i++) this.buddies[i].size();
  };
  World.prototype.rollTarget = function(){
    return this.zone === "ledge" ? pick([1, 1, 2, 2, 2, 0]) : pick([2, 3, 3, 4, 4, 2, 3]);
  };
  World.prototype.visible = function(){ var n = 0; for(var i = 0; i < this.buddies.length; i++) if(!this.buddies[i].away) n++; return n; };
  World.prototype.here = function(){ var out = [], i; for(i = 0; i < this.buddies.length; i++){ var b = this.buddies[i]; if(!b.away && !b.leaving) out.push(b); } return out; };
  /* keep 2-4 on the bar (0-2 on the beam): bring someone on or send someone off, at random */
  World.prototype.direct = function(dt){
    var i, here = this.here();
    this.targetT -= dt; if(this.targetT <= 0){ this.targetT = rnd(35, 80); this.target = this.rollTarget(); }
    for(i = 0; i < this.buddies.length; i++) if(this.buddies[i].away) this.buddies[i].awayT -= dt;
    this.churnT -= dt;
    this.dirT -= dt; if(this.dirT > 0) return; this.dirT = rnd(1.2, 3);
    if(here.length < this.target || (this.churnT <= 0 && here.length <= this.target)){
      var ready = [];
      for(i = 0; i < this.buddies.length; i++) if(this.buddies[i].away && this.buddies[i].awayT <= 0) ready.push(this.buddies[i]);
      if(ready.length && this.visible() < (this.zone === "ledge" ? 2 : 4)){ pick(ready).enter(); if(this.churnT <= 0 && here.length >= this.target) this.sendOff(); return; }
    }
    if(here.length > this.target || this.churnT <= 0){ this.sendOff(); }
  };
  World.prototype.sendOff = function(){
    var c = [], here = this.here(), i;
    for(i = 0; i < here.length; i++) if(!here[i].g && !(here[i].a && here[i].a.travel) && moveAct(here[i])) c.push(here[i]);
    if(c.length){ pick(c).exit(); this.churnT = rnd(18, 40); }
  };
  /* the ladder for the ladder gag: one per stage, drawn behind the climber */
  World.prototype.ladder = function(b, mode, u){
    if(!this.lad){
      var L = this.lad = document.createElement("div"); L.className = "bb2-ladder";
      var im = document.createElement("img"); im.alt = ""; im.src = BASE.replace(/chars\/$/, "") + "ladder.webp";
      im.onerror = function(){ L.className += " drawn"; im.style.display = "none"; };
      L.appendChild(im); this.stage.insertBefore(L, this.stage.firstChild);
    }
    var L2 = this.lad, h = this.climbH + b.h * 0.25, w = Math.max(26, b.wd * 0.32);
    var ang = mode === "raise" ? -90 * (1 - (u < 1 ? u * u * (3 - 2 * u) : 1)) : -90 * (u * u * (3 - 2 * u));
    L2.style.display = "block";
    L2.style.width = w + "px"; L2.style.height = h + "px"; L2.style.marginLeft = (-w / 2) + "px"; L2.style.marginTop = (-h) + "px";
    L2.style.transform = L2.style.webkitTransform = "translate3d(" + b.x.toFixed(1) + "px," + this.floor.toFixed(1) + "px,0) rotate(" + (ang * b.dir).toFixed(1) + "deg)";
    if(mode === "lower" && u >= 1) L2.style.display = "none";
  };
  World.prototype.cast = function(){
    var want = [], k, i;
    for(k in ACTS) if(ACTS.hasOwnProperty(k) && ACTS[k].zone === this.zone && CAST[k]) want.push(k);
    if(this.buddies.length) return;
    var W = this.W;
    if(this.zone === "ledge"){
      for(i = 0; i < want.length; i++) this.buddies.push(new Buddy(this, want[i], (i % 2 ? rnd(0.79, 0.85) : rnd(0.14, 0.2)) * W));
    } else {
      var spots = [0.1, 0.27, 0.6, 0.75, 0.9], j = 0;
      for(i = 0; i < want.length; i++){
        var x = want[i] === "chef" ? 0.4 : spots[j++ % spots.length];
        this.buddies.push(new Buddy(this, want[i], x * W));
      }
    }
    for(i = 0; i < this.buddies.length; i++){ var b = this.buddies[i]; b.dir = b.x > W / 2 ? -1 : 1; b.t = rnd(0, 20); }
    /* only some start on screen; the rest turn up later */
    /* the chef is always at his barbecue; of the rest, only some start on screen */
    var order = this.buddies.slice().sort(function(a, b){ return (b.rep.anchored ? 1 : 0) - (a.rep.anchored ? 1 : 0) || Math.random() - 0.5; });
    for(i = 0; i < order.length; i++){
      if(order[i].rep.anchored){ order[i].dir = 1; continue; }
      if(i >= this.target){ order[i].goAway(); order[i].awayT = rnd(4, 40); }
    }
  };
  /* when one finishes, sometimes another reacts, so they seem to notice each other */
  World.prototype.after = function(b){
    var g;
    if(b.name === "guitar" && b.lastAct === "walk" && Math.random() < 0.55){ b.begin("play"); this.join("dancer", b); return; }
    if(b.name === "guitar" && b.lastAct === "play" && Math.random() < 0.4){ b.begin("bow"); var s = this.get("stout"); if(s && !s.away && !s.leaving && s.act !== "walk") s.begin("cheers"); return; }
    if(b.name === "skater" && b.lastAct === "ride" && Math.random() < 0.45){ b.exit(); return; }
    if(b.name === "skater" && Math.random() < 0.3){ var c = this.get("cowboy"); if(c && !c.away && !c.leaving && c.act !== "walk") c.begin("tip"); }
    if(b.name === "dancer" && Math.random() < 0.25){ g = this.get("guitar"); if(g && !g.away && g.act !== "walk"){ b.begin("walk", { to: g.x + (g.x > this.W / 2 ? -1 : 1) * g.wd * 1.1 }); b.joinThen = "dance"; return; } }
  };
  World.prototype.join = function(name, near){
    var d = this.get(name); if(!d || d.away || d.leaving || d.g || d.act === "walk" || d.act === "ride") return;
    var side = near.x > this.W / 2 ? -1 : 1;
    d.begin("walk", { to: near.x + side * near.wd * 1.15 });
    d.joinThen = "dance";
  };
  /* the next gag: a shuffled deck, so every gag comes round before any repeats */
  World.prototype.runGag = function(){
    if(!this.deck.length){
      for(var k in GAGS) if(GAGS.hasOwnProperty(k)){
        var b = this.get(GAGS[k].who), ok = !!b;
        if(ok) for(var i = 0; i < GAGS[k].steps.length; i++){ var f = GAGS[k].steps[i].f; if(typeof f === "string" && !has(b.name, f)) ok = false; }
        if(ok) this.deck.push(k);
      }
      for(var j = this.deck.length - 1; j > 0; j--){ var r = Math.floor(Math.random() * (j + 1)), t = this.deck[j]; this.deck[j] = this.deck[r]; this.deck[r] = t; }
      if(!this.deck.length) return;
    }
    for(var tries = 0; tries < this.deck.length; tries++){
      var name = this.deck.shift(), G = GAGS[name], who = this.get(G.who);
      if(who && !who.g && !who.leaving && (!who.away || G.enters) && !(who.a && who.a.travel && !who.away)){
        if(who.away){ if(this.visible() >= 4){ this.deck.push(name); continue; } who.enter(name); }
        else if(G.enters){ this.deck.push(name); continue; } else who.gag(name);
        return;
      }
      this.deck.push(name);
    }
    this.gagT = 6;                         /* nobody free for a gag: try again shortly */
  };
  /* everyone nearby (on either stage) reacts to a gag */
  World.prototype.react = function(map, src){
    for(var w = 0; w < worlds.length; w++) for(var n in map) if(map.hasOwnProperty(n)){
      var b = worlds[w].get(n);
      if(b && b !== src && !b.g && !b.away && !b.leaving && b.act !== "ride"){
        if(map[n] !== "walk") b.begin(map[n]);
        if(b.rep[map[n]] && worlds[w] === this && !b.rep.anchored) b.dir = src.x > b.x ? 1 : -1;
      }
    }
  };
  World.prototype.get = function(n){ for(var i = 0; i < this.buddies.length; i++) if(this.buddies[i].name === n) return this.buddies[i]; return null; };

  /* speech bubbles + effects are plain DOM moved with transforms */
  World.prototype.say = function(b, text){
    var d = document.createElement("div"); d.className = "bb2-say"; d.textContent = text;
    this.stage.appendChild(d);
    this.parts.push({ el: d, t: 0, life: 2.6, follow: b, kind: "say" });
  };
  World.prototype.fx = function(kind, b){
    var d = document.createElement("div"), H = b.h, p = { el: d, t: 0, kind: kind };
    if(kind === "notes"){ d.className = "bb2-fx note"; d.textContent = pick(["♪", "♫", "♬"]);
      p.x = b.x + b.dir * b.wd * rnd(0.1, 0.4); p.y = this.floor - H * rnd(0.75, 0.95); p.vx = rnd(-14, 14); p.vy = -H * 0.32; p.life = 2.2; }
    else if(kind === "smoke"){ d.className = "bb2-fx smoke";
      p.x = b.x + b.dir * b.wd * 0.3 + rnd(-8, 8); p.y = this.floor - H * 0.5; p.vx = rnd(-6, 12); p.vy = -H * 0.24; p.life = 2.4; p.grow = 2.6; }
    else if(kind === "dust"){ d.className = "bb2-fx dust";
      p.x = b.x - b.dir * b.wd * 0.3; p.y = this.floor - 4; p.vx = -b.dir * rnd(20, 50); p.vy = -rnd(6, 20); p.life = 0.8; p.grow = 1.8; }
    else if(kind === "zzz"){ d.className = "bb2-fx zzz"; d.textContent = "z";
      p.x = b.x + b.wd * 0.2; p.y = this.floor - H * 0.85; p.vx = 14; p.vy = -H * 0.18; p.life = 2.4; p.grow = 1.8; }
    else if(kind === "flame"){
      /* a fireball off the grill: a flash plus a column of flame blobs */
      var gx = b.x + b.dir * b.wd * 0.3, gy = this.floor - H * 0.5;
      var fl = document.createElement("div"); fl.className = "bb2-fx flash"; this.stage.appendChild(fl);
      this.parts.push({ el: fl, t: 0, life: 0.9, x: gx, y: gy, vx: 0, vy: 0, grow: 3 });
      for(var q = 0; q < 14; q++){
        var e = document.createElement("div"); e.className = "bb2-fx flame"; this.stage.appendChild(e);
        this.parts.push({ el: e, t: 0, life: rnd(0.7, 1.3), x: gx + rnd(-18, 18), y: gy, vx: rnd(-30, 30), vy: -H * rnd(0.9, 1.8), grow: rnd(1.6, 2.8) });
      }
      return;
    }
    else if(kind === "soot"){ for(var s2 = 0; s2 < 5; s2++){ var so = document.createElement("div"); so.className = "bb2-fx smoke soot"; this.stage.appendChild(so);
        this.parts.push({ el: so, t: -s2 * 0.4, life: 2.6, x: b.x + rnd(-10, 10), y: this.floor - H * 1.0, vx: rnd(-8, 8), vy: -H * 0.2, grow: 2.2 }); } return; }
    else if(kind === "thud"){ for(var s3 = 0; s3 < 8; s3++){ var du = document.createElement("div"); du.className = "bb2-fx dust"; this.stage.appendChild(du);
        this.parts.push({ el: du, t: 0, life: 0.8, x: b.x + rnd(-b.wd * 0.4, b.wd * 0.4), y: this.floor - 6, vx: rnd(-70, 70), vy: -rnd(10, 40), grow: 2.2 }); } return; }
    else if(kind === "stars"){
      for(var s4 = 0; s4 < 3; s4++){ var st = document.createElement("div"); st.className = "bb2-fx star"; st.textContent = "\u2605"; this.stage.appendChild(st);
        this.parts.push({ el: st, t: 0, life: 3.2, orbit: b, ph: s4 * 2.09, kind: "orbit" }); }
      return;
    }
    else if(kind === "foam"){ if(b.frame !== "cheers") return; d.className = "bb2-fx foam";
      p.x = b.x + b.dir * b.wd * 0.25; p.y = this.floor - b.y - H * 0.95; p.vx = rnd(-60, 60); p.vy = -rnd(60, 140); p.g = 320; p.life = 1.1; }
    else return;
    this.stage.appendChild(d); this.parts.push(p);
  };
  World.prototype.tickParts = function(dt){
    for(var i = this.parts.length - 1; i >= 0; i--){
      var p = this.parts[i]; p.t += dt;
      var a = 1 - p.t / p.life;
      if(a <= 0){ if(p.el.parentNode) p.el.parentNode.removeChild(p.el); this.parts.splice(i, 1); continue; }
      if(p.kind === "say"){
        var b = p.follow, pop = Math.min(1, p.t / 0.18);
        p.el.style.transform = p.el.style.webkitTransform = "translate3d(" + b.x.toFixed(1) + "px," + (this.floor - b.y - b.h * 1.0).toFixed(1) + "px,0) translate(-50%,-100%) scale(" + (0.6 + 0.4 * pop).toFixed(2) + ")";
        p.el.style.opacity = Math.min(1, a * 5).toFixed(2);
        continue;
      }
      if(p.kind === "orbit"){
        var ob = p.orbit, ang = p.t * 4.2 + p.ph;
        /* round the head: up top when standing, off to the side when lying down */
        var hx = ob.x + Math.cos(ang) * ob.wd * 0.32, hy = this.floor - ob.y - ob.h * (ob.frame === "fall" || ob.frame === "crashed" ? 0.45 : 0.92) + Math.sin(ang) * ob.h * 0.06;
        p.el.style.transform = p.el.style.webkitTransform = "translate3d(" + hx.toFixed(1) + "px," + hy.toFixed(1) + "px,0) scale(" + (0.85 + 0.25 * Math.sin(ang)).toFixed(2) + ")";
        p.el.style.opacity = Math.min(1, a * 3).toFixed(2);
        continue;
      }
      if(p.g) p.vy += p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      var sc = p.grow ? 1 + (p.grow - 1) * (p.t / p.life) : 1;
      p.el.style.transform = p.el.style.webkitTransform = "translate3d(" + (p.x + Math.sin(p.t * 3) * 6).toFixed(1) + "px," + p.y.toFixed(1) + "px,0) scale(" + sc.toFixed(2) + ")";
      p.el.style.opacity = Math.min(1, a * 2).toFixed(2);
    }
  };
  World.prototype.tick = function(dt){
    var i;
    for(i = 0; i < this.buddies.length; i++){
      var b = this.buddies[i];
      /* a dancer who walked over to the guitarist starts dancing on arrival */
      if(b.away) continue;
      if(b.joinThen && b.act === null){ var j = b.joinThen; b.joinThen = null; b.begin(j); var g = this.get("guitar"); if(g) b.dir = g.x > b.x ? 1 : -1; }
      b.tick(dt);
    }
    this.direct(dt);
    /* a gag every 40-70 seconds */
    this.gagT -= dt;
    if(this.gagT <= 0){ this.gagT = this.zone === "floor" ? rnd(40, 70) : rnd(70, 110); this.runGag(); }
    /* every minute or so: a party moment, everyone does their liveliest bit at once */
    this.party -= dt;
    var hereNow = this.here();
    if(this.party <= 0 && this.zone === "floor" && hereNow.length){
      this.party = rnd(60, 100);
      for(i = 0; i < hereNow.length; i++){
        var c = hereNow[i], r = c.rep, best = r.dance ? "dance" : r.play ? "play" : r.lasso ? "lasso" : r.cheers ? "cheers" : r.grill ? "grill" : null;
        if(best && !(c.a && c.a.travel) && !c.g) c.begin(best);
      }
      this.say(hereNow[0], pick(["Party time!", "Everybody dance!", "Last drinks? Never!"]));
    }
    this.tickParts(dt);
  };

  /* ------------------------------------------------------------ the loop --- */
  var worlds = [], raf = null, last = 0, preloaded = false;
  var reqFrame = window.requestAnimationFrame || window.webkitRequestAnimationFrame || function(f){ return setTimeout(function(){ f(Date.now()); }, 16); };
  var cancelFrame = window.cancelAnimationFrame || window.webkitCancelAnimationFrame || clearTimeout;
  function preload(){
    if(preloaded) return; preloaded = true;
    for(var c in CAST) if(CAST.hasOwnProperty(c)) for(var f in CAST[c].frames) if(CAST[c].frames.hasOwnProperty(f)){ var im = new Image(); im.src = src(c, f); }
  }
  function frame(now){
    raf = reqFrame(frame);
    if(!last) last = now;
    var dt = Math.min(0.06, (now - last) / 1000); last = now;
    if(document.hidden || dt <= 0) return;
    for(var i = 0; i < worlds.length; i++) worlds[i].tick(dt);
  }
  function onResize(){ for(var i = 0; i < worlds.length; i++) worlds[i].measure(); }
  function find(stage){ for(var i = 0; i < worlds.length; i++) if(worlds[i].stage === stage) return worlds[i]; return null; }

  window.BeerBuddies = {
    start: function(stage, colors, opts){
      if(!stage || find(stage)) return;
      preload();
      var W = new World(stage, opts); worlds.push(W); W.cast();
      if(!raf){ last = 0; raf = reqFrame(frame); window.addEventListener("resize", onResize); }
    },
    stop: function(){
      if(raf) cancelFrame(raf); raf = null; window.removeEventListener("resize", onResize);
      for(var i = 0; i < worlds.length; i++){ var s = worlds[i].stage; while(s.firstChild) s.removeChild(s.firstChild); }
      worlds = [];
    },
    running: function(){ return worlds.length > 0; },
    /* for testing: drive time by hand (recording) and force an act */
    manual: function(on){ if(on && raf){ cancelFrame(raf); raf = null; } },
    step: function(dt){ for(var i = 0; i < worlds.length; i++) worlds[i].tick(dt); },
    force: function(name, act){ for(var i = 0; i < worlds.length; i++){ var b = worlds[i].get(name); if(b){ if(GAGS[act]){ if(b.away) b.enter(act); else b.gag(act); } else { if(b.away) b.enter(); b.begin(act); } } } }
  };
})();
