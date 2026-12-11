"use strict";

/**
 * BEN 10 — THE OMNITRIX EXPERIENCE
 * KAGE-faithful scroll physics, parallax layers, particles, sound toggle & chapter interactions
 */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (a, b, v) => {
    const t = cl((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  const rmQuery = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  let RM = Boolean(rmQuery && rmQuery.matches);

  const page = $("#page");
  const secs = $$("#page > section");
  const hero = $("#hero");
  const stage = $(".stage");
  const veil = $(".veil");
  const word = $(".word");
  const hc = $(".hc");
  const cur = $("#cur");
  const glow = $("#glow");
  const lb = $("#lb2");
  const rail = $("#rail i");
  const lit = $("#alien-database .lit");
  const sil = $(".sil");
  const cv = $("#fx");
  const c2 = cv ? cv.getContext("2d") : null;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let H = 0;
  let tops = [];
  let y = 0;
  let vel = 0;
  let mx = 0;
  let my = 0;
  let tx = 0;
  let tyy = 0;
  let cx = -99;
  let cy = -99;
  let rx = -99;
  let ry = -99;
  let idx = 0;

  /* 8-Layer Hero Parallax Mapping (KAGE L array equivalent) */
  const L = [
    ["sky", 4, (p) => [p * 6, 1 + p * 0.12]],
    ["moon", 7, (p) => [p * 12, 1 + p * 0.25]],
    ["mtn", 10, (p) => [p * 18, 1 + p * 0.28]],
    ["tpl", 16, (p) => [p * 30, 1 + p * 1.15]],
    ["tor", 26, (p) => [p * 52, 1 + p * 1.7]],
    ["fog", 14, (p) => [p * 26, 1 + p * 0.3]],
    ["grs", 38, (p) => [p * 58, 1 + p * 0.45]]
  ]
    .map(([k, d, f]) => [$("#l-" + k), d, f])
    .filter(([el]) => Boolean(el));

  function size() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    if (page) {
      H = page.offsetHeight;
      document.body.style.height = H + "px";
      tops = secs.map((s) => s.offsetTop);
    }
    if (cv) {
      cv.width = vw * dpr;
      cv.height = vh * dpr;
    }
  }

  /* ======================================================================
     Ambient Dust & Omnitrix Energy Particles (#fx)
     ====================================================================== */
  const R = Math.random;
  const N = RM ? 0 : vw < 700 ? 18 : 34;
  const P = Array.from({ length: N }, () => ({
    x: R(),
    y: R(),
    z: 0.2 + R() * 0.8,
    a: R() * 6.3,
    v: R() * 6.3,
    w: R() * 6.3
  }));
  const D = Array.from({ length: RM ? 0 : 70 }, () => ({
    x: R(),
    y: R(),
    z: R(),
    t: R() * 6.3
  }));

  function draw(t, dt) {
    if (!c2 || !cv) {
      return;
    }
    c2.clearRect(0, 0, cv.width, cv.height);

    D.forEach((d) => {
      d.y -= (0.004 + d.z * 0.01) * dt;
      if (d.y < -0.02) {
        d.y = 1.02;
      }
      c2.globalAlpha = (0.25 + 0.5 * Math.abs(Math.sin(t * 0.8 + d.t))) * 0.7;
      c2.fillStyle = d.z > 0.7 ? "#72ff57" : "#ffffff";
      c2.fillRect(
        d.x * cv.width + Math.sin(t * 0.3 + d.t) * 10,
        d.y * cv.height,
        (0.8 + d.z * 1.4) * dpr,
        (0.8 + d.z * 1.4) * dpr
      );
    });

    P.forEach((p) => {
      p.y += (0.03 + 0.05 * p.z) * dt + vel * 0.00022 * p.z;
      p.x += (0.015 + 0.02 * p.z) * dt + Math.sin(t * 0.6 + p.w) * 0.0004 + mx * 0.0003;
      p.a += dt * (0.4 + p.z);
      p.v += dt * 1.4;

      if (p.y > 1.1 || p.x > 1.1) {
        p.y = -0.1;
        p.x = R() * 1.1 - 0.2;
      }
      if (p.y < -0.2) {
        p.y = 1.1;
      }

      const sz = (5 + p.z * 10) * dpr;
      c2.save();
      c2.globalAlpha = 0.22 + p.z * 0.38;
      c2.translate(p.x * cv.width, p.y * cv.height);
      c2.rotate(p.a);
      c2.scale(1, Math.abs(Math.cos(p.v)) * 0.75 + 0.25);
      c2.beginPath();
      c2.moveTo(0, -sz * 0.6);
      c2.lineTo(sz * 0.45, 0);
      c2.lineTo(0, sz * 0.6);
      c2.lineTo(-sz * 0.45, 0);
      c2.closePath();
      c2.fillStyle = p.z > 0.65 ? "rgba(57, 255, 20, 0.75)" : "rgba(163, 230, 53, 0.55)";
      c2.fill();
      c2.restore();
    });
  }

  /* ======================================================================
     Audio Toggle (#snd + #bgm · Off by Default, Plays User Audio up to 20s)
     ====================================================================== */
  const MAX_AUDIO_SECONDS = 20;
  const bgm = $("#bgm");
  const sndBtn = $("#snd");
  let soundOn = false;
  let fadeRafId = null;
  let maxAudioTimerId = null;

  function clearMaxAudioTimer() {
    if (maxAudioTimerId !== null) {
      clearTimeout(maxAudioTimerId);
      maxAudioTimerId = null;
    }
  }

  function fadeBgmTo(targetVol, durationMs = 700, onComplete = null) {
    if (!bgm) {
      return;
    }
    if (fadeRafId !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(fadeRafId);
      fadeRafId = null;
    }
    const startVol = typeof bgm.volume === "number" ? bgm.volume : 0;
    const t0 = performance.now();

    const step = (now) => {
      const progress = cl((now - t0) / durationMs);
      bgm.volume = cl(startVol + (targetVol - startVol) * progress);
      if (progress < 1) {
        fadeRafId = requestAnimationFrame(step);
      } else {
        fadeRafId = null;
        if (typeof onComplete === "function") {
          onComplete();
        }
      }
    };

    if (typeof requestAnimationFrame === "function") {
      fadeRafId = requestAnimationFrame(step);
    } else {
      bgm.volume = cl(targetVol);
      if (typeof onComplete === "function") {
        onComplete();
      }
    }
  }

  function stopSoundPlayback(fadeMs = 450) {
    clearMaxAudioTimer();
    soundOn = false;
    if (sndBtn) {
      sndBtn.setAttribute("aria-pressed", "false");
      sndBtn.textContent = "Sound off";
      sndBtn.classList.remove("on");
    }
    if (!bgm) {
      return;
    }
    fadeBgmTo(0, fadeMs, () => {
      if (!soundOn) {
        if (typeof bgm.pause === "function") {
          bgm.pause();
        }
        try {
          bgm.currentTime = 0;
        } catch (_err) {
          /* Ignore seek error if media not loaded yet */
        }
      }
    });
  }

  if (bgm && typeof bgm.addEventListener === "function") {
    bgm.addEventListener("timeupdate", () => {
      if (soundOn && bgm.currentTime >= MAX_AUDIO_SECONDS) {
        stopSoundPlayback(350);
      }
    });
    bgm.addEventListener("ended", () => {
      if (soundOn) {
        stopSoundPlayback(0);
      }
    });
  }

  if (sndBtn) {
    sndBtn.onclick = function toggleSound() {
      const on = this.getAttribute("aria-pressed") !== "true";
      if (!on) {
        stopSoundPlayback(450);
        return;
      }

      soundOn = true;
      this.setAttribute("aria-pressed", "true");
      this.textContent = "Sound on";
      this.classList.add("on");

      if (!bgm) {
        return;
      }

      clearMaxAudioTimer();
      try {
        bgm.currentTime = 0;
      } catch (_err) {
        /* Ignore seek error before metadata loads */
      }
      bgm.volume = 0;

      const scheduleStopAt20s = () => {
        clearMaxAudioTimer();
        maxAudioTimerId = setTimeout(() => {
          if (soundOn) {
            stopSoundPlayback(450);
          }
        }, MAX_AUDIO_SECONDS * 1000);
      };

      const playPromise = typeof bgm.play === "function" ? bgm.play() : null;
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            if (soundOn) {
              fadeBgmTo(0.85, 800);
              scheduleStopAt20s();
            }
          })
          .catch(() => {
            stopSoundPlayback(0);
          });
      } else {
        fadeBgmTo(0.85, 800);
        scheduleStopAt20s();
      }
    };
  }

  /* ======================================================================
     Main Virtual Scroll, Parallax & Chrome Loop (KAGE frame loop)
     ====================================================================== */
  size();
  let last = performance.now();

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = now / 1000;

    const currentScrollY = window.scrollY || 0;
    const ny = y + (currentScrollY - y) * (RM ? 1 : 0.085);
    vel = ny - y;
    y = ny;

    if (page) {
      page.style.transform = `translate3d(0,${-y.toFixed(2)}px,0)`;
    }

    mx += (tx - mx) * 0.06;
    my += (tyy - my) * 0.06;

    if (hero && stage) {
      const hh = Math.max(1, hero.offsetHeight - vh);
      const p = cl(y / hh);
      stage.style.transform = `translate3d(0,${cl(y, 0, hh).toFixed(1)}px,0)`;

      if (y < hh + vh) {
        L.forEach(([e, d, f]) => {
          const [a, s] = f(p);
          e.style.transform = `translate3d(${(mx * d).toFixed(1)}px,${(my * d + (a * vh) / 100).toFixed(1)}px,0) scale(${s.toFixed(3)})`;
        });
        if (word) {
          word.style.transform = `translate3d(${mx * 30}px,${-p * vh * 0.2 + my * 20}px,0) scale(${1 + p * 0.5})`;
          word.style.opacity = String(1 - sm(0.5, 0.85, p));
        }
        if (hc) {
          hc.style.transform = `translate3d(0,${-p * vh * 0.12}px,0)`;
          hc.style.opacity = String(1 - sm(0, 0.28, p));
        }
        if (veil) {
          veil.style.opacity = String(sm(0.68, 0.98, p));
        }
      }
    }

    secs.forEach((s) => {
      const r = s.getBoundingClientRect();
      s._p = cl((vh - r.top) / (vh + r.height));
    });

    $$("[data-s]").forEach((e) => {
      const sec = e.closest("section");
      const sp = sec && typeof sec._p === "number" ? sec._p : 0.5;
      e.style.transform = `translate3d(0,${((sp - 0.5) * Number(e.dataset.s) * vh).toFixed(1)}px,0)`;
    });

    const alienDb = $("#alien-database");
    if (lit && alienDb) {
      lit.style.opacity = String(sm(0.28, 0.62, alienDb._p || 0));
    }

    const beyond = $("#beyond");
    if (sil && beyond) {
      if (vw > 820) {
        sil.style.transform = `translate3d(0,${(1 - sm(0.15, 0.65, beyond._p || 0)) * 10}vh,0)`;
      } else {
        sil.style.transform = "none";
      }
    }

    $$(".rv:not(.in), .cw:not(.in)").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < vh * 0.95 && r.bottom > 0) {
        revealEl(el);
      }
    });

    if (rail && H > vh) {
      rail.style.transform = `scaleY(${cl(y / (H - vh))})`;
    }

    const mid = y + vh * 0.5;
    let k = 0;
    tops.forEach((tp, i) => {
      if (tp <= mid) {
        k = i;
      }
    });

    if (k !== idx || frame.f !== 1) {
      idx = k;
      frame.f = 1;
      const activeId = secs[k] ? secs[k].id : "";
      $$("nav a").forEach((a) => a.classList.toggle("on", a.dataset.go === activeId));
      $$(".bt li").forEach((li, i) => li.classList.toggle("on", i === Math.max(k, 1) - 1));
    }

    rx += (cx - rx) * 0.2;
    ry += (cy - ry) * 0.2;
    if (cur) {
      cur.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    }
    if (glow) {
      glow.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    }

    draw(t, dt);
    requestAnimationFrame(frame);
  }

  /* ======================================================================
     Events, Heading Stagger Split, Lightbox, Cards & IntersectionObserver
     ====================================================================== */
  window.addEventListener("pointermove", (e) => {
    cx = e.clientX;
    cy = e.clientY;
    tx = (e.clientX / vw - 0.5) * 2;
    tyy = (e.clientY / vh - 0.5) * 2;
  });

  window.addEventListener("pointerover", (e) => {
    if (cur) {
      cur.classList.toggle("big", Boolean(e.target.closest("a, button, [data-h], .bt li")));
    }
  });

  window.addEventListener("resize", size);
  if (typeof ResizeObserver === "function" && page) {
    new ResizeObserver(size).observe(page);
  }

  /* Split chapter headings (.h) into animated word spans matching KAGE */
  $$(".h").forEach((h) => {
    const s = h.textContent.trim();
    h.setAttribute("aria-label", s);
    h.innerHTML = s
      .split(/\s+/)
      .map((w, i) => `<span class="w" aria-hidden="true"><i style="--k:${i}">${w}</i></span>`)
      .join(" ");
  });

  /* Bento interactive cards (#transformations) -> Lightbox (#lb2) */
  $$(".card").forEach((c) => {
    c.removeAttribute("data-go");
    c.addEventListener("click", (e) => {
      e.preventDefault();
      if (!lb) {
        return;
      }
      const cardImg = $("img", c);
      const lbImg = $("img", lb);
      const lbText = $("p", lb);
      if (lbImg && cardImg) {
        lbImg.src = cardImg.src;
        lbImg.alt = cardImg.alt;
      }
      if (lbText) {
        lbText.textContent = c.dataset.caption || `${$("h3", c).textContent} — ${$("i", c).textContent}`;
      }
      lb.classList.add("op");
    });

    const im = $("img", c);
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      c.style.transform = `perspective(900px) rotateY(${px * 7}deg) rotateX(${-py * 7}deg)`;
      if (im) {
        im.style.transform = `scale(1.1) translate(${-px * 16}px,${-py * 16}px)`;
      }
    });
    c.addEventListener("pointerleave", () => {
      c.style.transform = "";
      if (im) {
        im.style.transform = "";
      }
    });
  });

  if (lb) {
    lb.onclick = () => lb.classList.remove("op");
  }

  /* Magnetic CTA / Menu / Logo hover */
  $$(".cta, #bg, .logo").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      if (RM) {
        return;
      }
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px,${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
    });
    b.addEventListener("pointerleave", () => {
      b.style.transform = "";
    });
  });

  /* Chapter 03 Heatblast cards spotlight */
  $$(".cards3 article").forEach((a) => {
    a.addEventListener("pointermove", (e) => {
      const r = a.getBoundingClientRect();
      a.style.setProperty("--mx", e.clientX - r.left + "px");
      a.style.setProperty("--my", e.clientY - r.top + "px");
    });
  });

  /* Click Ripple */
  window.addEventListener("click", (e) => {
    if (RM) {
      return;
    }
    const d = document.createElement("div");
    d.className = "rp";
    d.style.left = e.clientX + "px";
    d.style.top = e.clientY + "px";
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1300);
  });

  /* Mobile Device Orientation Tilt */
  if (typeof matchMedia === "function" && matchMedia("(pointer:coarse)").matches) {
    window.addEventListener("deviceorientation", (e) => {
      if (e.gamma == null) {
        return;
      }
      tx = cl(e.gamma / 25, -1, 1);
      tyy = cl((e.beta - 50) / 25, -1, 1);
    });
  }

  /* Smooth Chapter Navigation */
  const menuToggle = $("#bg");
  const menuOverlay = $("#menu");

  const setMenuOpen = (open) => {
    document.body.classList.toggle("mn", open);
    if (menuToggle) {
      menuToggle.setAttribute("aria-expanded", String(open));
    }
    if (menuOverlay) {
      menuOverlay.setAttribute("aria-hidden", String(!open));
    }
  };

  $$("[data-go]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      setMenuOpen(false);
      const target = $("#" + a.dataset.go);
      if (!target) {
        return;
      }
      window.scrollTo({
        top: target.id === "hero" ? 0 : target.offsetTop,
        behavior: RM ? "auto" : "smooth"
      });
    });
  });

  if (menuToggle) {
    menuToggle.onclick = () => setMenuOpen(!document.body.classList.contains("mn"));
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (lb) {
        lb.classList.remove("op");
      }
      setMenuOpen(false);
    }
  });

  /* Scroll Reveal & Number Count-Up */
  function revealEl(el) {
    if (!el || el.classList.contains("in")) {
      return;
    }
    el.classList.add("in");
    const n = $("[data-n]", el) || (el.dataset && el.dataset.n ? el : null);
    if (n && !n.dataset.counted) {
      n.dataset.counted = "1";
      const to = Number(n.dataset.n);
      const z = Number(n.dataset.z || 0);
      const t0 = performance.now();
      (function u(now) {
        const q = cl((now - t0) / 1600);
        const v = Math.round(to * (1 - Math.pow(1 - q, 3)));
        n.textContent = String(v).padStart(z, "0");
        if (q < 1) {
          requestAnimationFrame(u);
        }
      })(t0);
    }
  }

  if (typeof IntersectionObserver === "function") {
    const io = new IntersectionObserver(
      (es) => {
        es.forEach((e) => {
          if (!e.isIntersecting) {
            return;
          }
          revealEl(e.target);
          io.unobserve(e.target);
        });
      },
      { threshold: 0.12 }
    );
    $$(".rv, .cw").forEach((e) => io.observe(e));
  } else {
    $$(".rv, .cw").forEach((e) => revealEl(e));
  }

  if (rmQuery && typeof rmQuery.addEventListener === "function") {
    rmQuery.addEventListener("change", (ev) => {
      RM = ev.matches;
    });
  }

  /* Entrance Sequence */
  let started = 0;
  const go = () => {
    document.body.classList.add("rd");
    size();
    requestAnimationFrame(frame);
  };
  const start = () => {
    if (!started) {
      started = 1;
      setTimeout(go, RM ? 50 : 1200);
    }
  };
  window.addEventListener("load", start);
  setTimeout(start, 3200);
})();
