import { esc, safeUrl } from "./util.js";

/* ---------- Tutorial videos ---------- */
function info(u) {
  const s = safeUrl(u);
  if (!s) return null;
  const x = new URL(s);
  const h = x.hostname.replace(/^(www|m)\./, "");
  let id = "";
  if (h === "youtu.be") id = x.pathname.slice(1);
  else if (h.endsWith("youtube.com")) {
    id = x.searchParams.get("v") ||
      (x.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/) || [])[1] || "";
  }
  if (/^[\w-]{11}$/.test(id)) return { kind: "yt", id: id, url: s };
  const m = h === "vimeo.com" && x.pathname.match(/^\/(\d+)/);
  if (m) return { kind: "vimeo", id: m[1], url: s };
  if (/\.(mp4|webm|ogg)$/i.test(x.pathname)) {
    return { kind: "file", url: s };
  }
  return { kind: "link", url: s };
}

function card(v) {
  if (v.kind === "yt") {
    return `<div class="vid" data-vid="yt:${v.id}">
      <img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg"
       alt="" loading="lazy"><span class="play">&#9654;</span></div>`;
  }
  if (v.kind === "vimeo") {
    return `<div class="vid" data-vid="vimeo:${v.id}">
      <span class="play">&#9654;</span>
      <span class="vlab">Vimeo video</span></div>`;
  }
  if (v.kind === "file") {
    return `<video class="vfile" controls playsinline
      preload="metadata" src="${esc(v.url)}"></video>`;
  }
  return `<a class="vlink" href="${esc(v.url)}" target="_blank"
    rel="noopener">&#9654; Watch video
    <span class="mut">${esc(new URL(v.url).hostname)}</span></a>`;
}

export function videosHtml(list) {
  const items = (list || []).map(info).filter(Boolean);
  if (!items.length) return "";
  return `<h3>Tutorials</h3>
    <div class="vids">${items.map(card).join("")}</div>`;
}

function play(el) {
  const p = el.dataset.vid.split(":");
  const src = p[0] === "yt"
    ? "https://www.youtube-nocookie.com/embed/" + p[1] +
      "?autoplay=1&rel=0&playsinline=1"
    : "https://player.vimeo.com/video/" + p[1] + "?autoplay=1";
  el.innerHTML = '<iframe src="' + src + '" allowfullscreen ' +
    'allow="autoplay; fullscreen; picture-in-picture"></iframe>';
  el.classList.add("on");
}

/* Tap a screenshot to zoom, tap a video preview to play. */
export function bindMedia(v) {
  v.onclick = (e) => {
    const im = e.target.closest(".shots img");
    if (im) {
      const all = Array.from(v.querySelectorAll(".shots img"));
      openLightbox(all.map((x) => x.src), all.indexOf(im));
      return;
    }
    const vd = e.target.closest("[data-vid]");
    if (vd && !vd.classList.contains("on")) play(vd);
  };
}

/* ---------- Full screen picture: pinch, drag, double tap ---------- */
export function openLightbox(srcs, start) {
  let i = start, s = 1, tx = 0, ty = 0, d0 = 0, s0 = 1;
  let last = 0, sx = 0, moved = false;
  const pts = new Map();
  const box = document.createElement("div");
  box.className = "lb";
  box.innerHTML = `<button class="lbx" aria-label="Close">&times;</button>
    ${srcs.length > 1 ? `<button class="lbn lbp">&#8249;</button>
    <button class="lbn lbq">&#8250;</button>` : ""}
    <div class="lbc"></div><img class="lbi" alt="" draggable="false">`;
  const img = box.querySelector(".lbi");
  const cnt = box.querySelector(".lbc");
  const apply = () => {
    const mx = Math.max(0, (img.clientWidth * s - innerWidth) / 2);
    const my = Math.max(0, (img.clientHeight * s - innerHeight) / 2);
    tx = Math.min(mx, Math.max(-mx, tx));
    ty = Math.min(my, Math.max(-my, ty));
    img.style.transform =
      "translate(" + tx + "px," + ty + "px) scale(" + s + ")";
  };
  const go = (n) => {
    i = (n + srcs.length) % srcs.length;
    s = 1; tx = 0; ty = 0;
    img.src = srcs[i];
    cnt.textContent = srcs.length > 1
      ? (i + 1) + " / " + srcs.length : "";
    apply();
  };
  const key = (e) => { if (e.key === "Escape") close(); };
  function close() {
    box.remove();
    document.body.style.overflow = "";
    window.removeEventListener("hashchange", close);
    document.removeEventListener("keydown", key);
  }
  box.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.classList.contains("lbx")) close();
    else go(i + (b.classList.contains("lbp") ? -1 : 1));
  };
  box.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = false;
    sx = e.clientX;
    if (pts.size === 2) {
      const a = Array.from(pts.values());
      d0 = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      s0 = s;
    }
  });
  box.addEventListener("pointermove", (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.abs(e.clientX - sx) > 6) moved = true;
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) {
      const a = Array.from(pts.values());
      const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      s = Math.min(6, Math.max(1, s0 * d / (d0 || 1)));
      apply();
    } else if (s > 1) {
      tx += dx; ty += dy;
      apply();
    }
  });
  const up = (e) => {
    if (!pts.delete(e.pointerId) || pts.size) return;
    if (s === 1 && srcs.length > 1 && e.type === "pointerup" &&
        Math.abs(e.clientX - sx) > 70) {
      go(i + (e.clientX < sx ? 1 : -1));
    } else if (!moved && e.type === "pointerup") {
      const now = Date.now();
      if (now - last < 300) {
        s = s > 1 ? 1 : 2.5; tx = 0; ty = 0;
        apply();
        last = 0;
      } else last = now;
    }
  };
  box.addEventListener("pointerup", up);
  box.addEventListener("pointercancel", up);
  box.addEventListener("wheel", (e) => {
    e.preventDefault();
    s = Math.min(6, Math.max(1, s * (e.deltaY < 0 ? 1.15 : 0.87)));
    if (s === 1) { tx = 0; ty = 0; }
    apply();
  }, { passive: false });
  document.body.appendChild(box);
  document.body.style.overflow = "hidden";
  window.addEventListener("hashchange", close);
  document.addEventListener("keydown", key);
  go(i);
}
