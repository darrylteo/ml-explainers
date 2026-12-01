/*
 * Chibi: the anime-style crew from the "LLMs for ESD" talk decks (fan art of Hololive's Houshou Marine and
 * Usada Pekora, in Marine's pirate hat), redrawn for canvas with arms and legs so they can climb, hop and cheer.
 *
 *   Chibi.draw(ctx, 'marine', x, y, scale, pose)    x, y: between the feet, on the ground
 *   pose: { face: 1 | -1, lean, bob, armL, armR (radians up from hanging), legL, legR (lift, px), eyes: 'open' |
 *           'squint' | 'happy', mouth: 'smile' | 'strain' | 'open', sweat: 0..1 (phase), ear: radians, bubble: '!' }
 * Unscaled, a character is about 120 px tall (to the tip of Pekora's ears) and 60 px wide.
 */
(function (root) {
  'use strict';
  const GOLD = '#e9b44c', CRIMSON = '#c8102e';
  const WHO = {
    marine: { hair: '#b3243b', hairD: '#7e1428', skin: '#ffe3d3', eyes: ['#e0304a', '#f2c230'], coat: CRIMSON, collar: '#fff', legs: '#2a1d2e', shoe: '#5a1220', tails: true },
    pekora: { hair: '#eef3fb', hairD: '#b9cbe6', skin: '#ffe6d8', eyes: ['#d6324a', '#d6324a'], coat: '#3c6fd1', collar: '#fff', legs: '#f4f6fb', shoe: '#2f4f9a', bunny: true, braids: true },
  };
  const cache = new Map();
  const P = d => { let p = cache.get(d); if (!p) { p = new Path2D(d); cache.set(d, p); } return p; };
  function fill(ctx, d, f, s, lw) { const p = P(d); ctx.fillStyle = f; ctx.fill(p); if (s) { ctx.strokeStyle = s; ctx.lineWidth = lw || 1; ctx.stroke(p); } }

  function hat(ctx) {
    fill(ctx, 'M-25,-55 Q-14,-62 0,-61 Q14,-62 25,-55 Q14,-57 0,-56 Q-14,-57 -25,-55 Z', '#141414', GOLD, 1.4);
    fill(ctx, 'M-15,-58 Q-14,-78 0,-80 Q14,-78 15,-58 Z', '#141414', GOLD, 1.4);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.stroke(P('M0,-75 L0,-63 M-5,-72 L5,-72 M-5,-66 Q0,-61 5,-66'));
    fill(ctx, 'M12,-76 Q22,-90 30,-84 Q22,-82 15,-72 Z', '#f4f0e8');
  }
  // one arm from the shoulder: a sleeve in the coat colour ending in a hand; a = 0 hangs down, π points straight up
  function arm(ctx, o, side, a) {
    const sx = side * 10, sy = -22, len = 15, ex = sx + side * Math.sin(a) * len, ey = sy + Math.cos(a) * len;
    ctx.lineCap = 'round'; ctx.strokeStyle = o.coat; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = o.skin; ctx.beginPath(); ctx.arc(ex + side * Math.sin(a) * 2, ey + Math.cos(a) * 2, 3.3, 0, Math.PI * 2); ctx.fill();
  }
  function leg(ctx, o, side, lift) {
    const x = side * 5.5;
    ctx.lineCap = 'round'; ctx.strokeStyle = o.legs; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, -3); ctx.lineTo(x, 7 - lift); ctx.stroke();
    ctx.fillStyle = o.shoe; ctx.beginPath(); ctx.ellipse(x + side * 1.2, 8.5 - lift, 4.2, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  }

  function draw(ctx, who, x, y, sc, pose) {
    const o = WHO[who], q = Object.assign({ face: 1, lean: 0, bob: 0, armL: .25, armR: .25, legL: 0, legR: 0, eyes: 'open', mouth: 'smile', sweat: 0, ear: 0 }, pose || {});
    ctx.save();
    ctx.translate(x, y - (q.bob || 0) * sc); ctx.scale(sc * q.face, sc);
    ctx.translate(0, -11);                                  // the drawing's waist line sits 11 px above the soles
    ctx.translate(0, -8); ctx.rotate(q.lean); ctx.translate(0, 8);
    // behind the head: twin tails, braids, rabbit ears
    if (o.tails) {
      fill(ctx, 'M-19,-52 C-34,-46 -36,-20 -28,-4 C-24,-16 -22,-34 -14,-44 Z', o.hairD);
      fill(ctx, 'M19,-52 C34,-46 36,-20 28,-4 C24,-16 22,-34 14,-44 Z', o.hairD);
    }
    if (o.braids) [-1, 1].forEach(d => {
      ctx.strokeStyle = o.hairD; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.setLineDash([5, 2]);
      ctx.stroke(P(`M${d * 15},-40 C${d * 22},-28 ${d * 20},-12 ${d * 17},-2`)); ctx.setLineDash([]);
    });
    if (o.bunny) [-1, 1].forEach(d => {
      ctx.save(); ctx.translate(d * 8, -68); ctx.rotate(d * q.ear); ctx.translate(-d * 8, 68);
      fill(ctx, `M${d * 6},-70 C${d * 4},-96 ${d * 14},-112 ${d * 18},-104 C${d * 22},-94 ${d * 16},-80 ${d * 12},-66 Z`, o.hair, o.hairD, 1.2);
      fill(ctx, `M${d * 9},-74 C${d * 9},-92 ${d * 14},-102 ${d * 16},-98 C${d * 17},-90 ${d * 14},-82 ${d * 12},-72 Z`, '#ffc4cf');
      ctx.restore();
    });
    leg(ctx, o, -1, q.legL); leg(ctx, o, 1, q.legR);
    // body
    fill(ctx, 'M-14,0 L-11,-24 Q0,-30 11,-24 L14,0 Z', o.coat);
    fill(ctx, 'M-7,-25 L0,-15 L7,-25 Z', o.collar);
    // head
    ctx.fillStyle = o.hair; ctx.beginPath(); ctx.ellipse(0, -44, 18, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = o.skin; ctx.beginPath(); ctx.ellipse(0, -40, 15, 14, 0, 0, Math.PI * 2); ctx.fill();
    fill(ctx, 'M-16,-46 Q-12,-60 0,-58 Q12,-60 16,-46 Q10,-50 6,-46 Q3,-52 0,-47 Q-4,-52 -7,-46 Q-11,-51 -16,-46 Z', o.hair);
    [[-6, o.eyes[0]], [6, o.eyes[1]]].forEach(([ex, c], k) => {
      if (q.eyes === 'squint') {                          // effort: eyes shut tight, > <
        const d = k ? -1 : 1; ctx.strokeStyle = '#2a0d14'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ex - 3 * d, -42); ctx.lineTo(ex + 2.5 * d, -39); ctx.lineTo(ex - 3 * d, -36); ctx.stroke();
      } else if (q.eyes === 'happy') {
        ctx.strokeStyle = '#2a0d14'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(ex, -38, 3.4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      } else {
        ctx.fillStyle = '#2a0d14'; ctx.beginPath(); ctx.ellipse(ex, -39, 4, 5.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(ex, -38.2, 3.1, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex - 1.3, -40.5, 1.4, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.fillStyle = '#ff8fa3'; ctx.globalAlpha = .7; [-10, 10].forEach(cx => { ctx.beginPath(); ctx.ellipse(cx, -33, 3, 1.6, 0, 0, Math.PI * 2); ctx.fill(); }); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#7e1428'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    if (q.mouth === 'strain') { ctx.beginPath(); ctx.moveTo(-3.5, -31); ctx.lineTo(-1.2, -32.2); ctx.lineTo(1.2, -30.8); ctx.lineTo(3.5, -32); ctx.stroke(); }
    else if (q.mouth === 'open') { ctx.fillStyle = '#7e1428'; ctx.beginPath(); ctx.moveTo(-3.2, -32); ctx.quadraticCurveTo(0, -26.5, 3.2, -32); ctx.closePath(); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(-2.5, -31.5); ctx.quadraticCurveTo(0, -29, 2.5, -31.5); ctx.stroke(); }
    if (o.bunny) fill(ctx, 'M-17,-50 L-22,-38 L-14,-47 Z', '#ff8a1f');     // carrot hair clip
    hat(ctx);
    arm(ctx, o, -1, q.armL); arm(ctx, o, 1, q.armR);
    // sweat drops fly off the head while the effort lasts
    if (q.sweat > 0) [[-1, 0], [1, .45]].forEach(([d, off]) => {
      const u = (q.sweat + off) % 1, sx = d * (19 + u * 14), sy = -52 - u * 6 + u * u * 22;
      ctx.globalAlpha = 1 - u; ctx.fillStyle = '#9fe3ff';
      ctx.beginPath(); ctx.moveTo(sx, sy - 5); ctx.quadraticCurveTo(sx + 3.4, sy, sx, sy + 2.6); ctx.quadraticCurveTo(sx - 3.4, sy, sx, sy - 5); ctx.fill();
      ctx.globalAlpha = 1;
    });
    ctx.restore();
    if (q.bubble) {                                      // a speech bubble above the hat, never mirrored
      const bx = x + 14 * sc, by = y - 112 * sc, r = Math.max(9, 13 * sc);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx - r * .5, by + r * .7); ctx.lineTo(bx - r * .9, by + r * 1.5); ctx.lineTo(bx - r * .05, by + r * .9); ctx.fill();
      ctx.fillStyle = '#c8102e'; ctx.font = `800 ${Math.round(r * 1.4)}px Space Grotesk, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(q.bubble, bx, by + 1);
    }
  }
  root.Chibi = { draw, WHO };
})(typeof window !== 'undefined' ? window : globalThis);
