(() => {
  "use strict";
  const root = document.documentElement;
  const body = document.body;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const CONFIG = { smoke: { opacity: 1, speed: 1, density: 1 }, bokeh: true };
  root.classList.add("js");

  const atmosphere = () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.className = "atmosphere";
    canvas.setAttribute("aria-hidden", "true");
    body.prepend(canvas);

    const rgba = (c, a) => "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
    const rnd = (a, b) => a + Math.random() * (b - a);
    const make = (w, h, paint) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      paint(c.getContext("2d"), w, h);
      return c;
    };
    const TINTS = [[198, 190, 242], [170, 192, 240], [214, 200, 236], [255, 208, 170]];
    const GLOWS = [[255, 180, 84], [255, 95, 162], [47, 217, 198], [155, 123, 255]];

    const puffSprite = (tint, shape) => make(shape === 1 ? 256 : 192, shape === 1 ? 112 : 192, (x, w, h) => {
      const blob = (cx, cy, r, a) => {
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, rgba(tint, a));
        g.addColorStop(.45, rgba(tint, a * .5));
        g.addColorStop(.8, rgba(tint, a * .12));
        g.addColorStop(1, rgba(tint, 0));
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
      };
      if (shape === 0) blob(w / 2, h / 2, w / 2, 1);
      else if (shape === 1) {
        blob(w * .5, h * .5, h * .62, 1);
        blob(w * .27, h * .55, h * .5, .8);
        blob(w * .75, h * .45, h * .5, .8);
      } else {
        blob(w * .42, h * .5, w * .34, .9);
        blob(w * .62, h * .4, w * .3, .8);
        blob(w * .55, h * .66, w * .28, .7);
      }
    });
    const puffs = TINTS.map(t => [0, 1, 2].map(s => puffSprite(t, s)));
    const glows = GLOWS.map(c => make(128, 128, (x, w) => {
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, rgba(c, .05));
      g.addColorStop(.6, rgba(c, .09));
      g.addColorStop(.85, rgba(c, .3));
      g.addColorStop(.94, rgba(c, .18));
      g.addColorStop(1, rgba(c, 0));
      x.fillStyle = g;
      x.fillRect(0, 0, w, w);
    }));
    const bokeh = [
      { g: 0, x: .12, y: .22, r: 62, d: .05 }, { g: 1, x: .84, y: .12, r: 48, d: .09 },
      { g: 2, x: .9, y: .66, r: 84, d: .04 }, { g: 3, x: .3, y: .84, r: 58, d: .08 },
      { g: 0, x: .56, y: .48, r: 38, d: .11 }, { g: 1, x: .06, y: .64, r: 44, d: .07 },
      { g: 3, x: .7, y: .92, r: 54, d: .06 }, { g: 2, x: .44, y: .08, r: 34, d: .1 }
    ];

    let W = 0, H = 0, k = 1, level = 0, t = 0, last = 0, acc = 0, ema = 16, slow = 0, raf = 0, rt = 0, lastY = scrollY;
    const items = [];
    const scaleFor = l => [innerWidth < 700 ? .5 : .6, .42, .32][l];
    const unit = () => Math.min(Math.max(W * .5, 260), 560);
    const target = () => Math.max(6, Math.round(Math.min(24, Math.max(9, W / 58)) * CONFIG.smoke.density * [1, .7, .45][level]));

    const spawn = fresh => {
      const size = unit() * rnd(.75, 1.4);
      const vy = rnd(16, 34) * CONFIG.smoke.speed;
      const life = (H + size * 2) / vy * rnd(.85, 1.1);
      const age = fresh ? 0 : Math.random();
      const y0 = H + size * .6;
      return {
        img: puffs[Math.random() < .14 ? 3 : Math.floor(Math.random() * 3)][Math.floor(Math.random() * 3)],
        size, vy, life, age, y0, x: rnd(-.1, 1.1) * W, y: y0 - vy * life * age,
        a: rnd(.16, .3) * CONFIG.smoke.opacity, rot: rnd(0, 6.28), vr: rnd(-.05, .05),
        ph: rnd(0, 6.28), f: rnd(.12, .3), amp: rnd(5, 14), grow: rnd(.7, 1.3), depth: rnd(.15, .4), ex: 0, ey: 0
      };
    };

    function apply() {
      k = scaleFor(level);
      canvas.width = Math.max(1, Math.round(W * k));
      canvas.height = Math.max(1, Math.round(H * k));
      const n = target();
      while (items.length < n) items.push(spawn(false));
      items.length = Math.min(items.length, n);
    }

    function resize() {
      const w = innerWidth, h = innerHeight;
      if (w === W && Math.abs(h - H) < 140) return;
      W = w;
      H = h;
      apply();
      if (reduceMotion) render();
    }

    function setLevel(l) {
      if (l > level) {
        level = l;
        apply();
      }
    }

    function step(dt) {
      const y = scrollY;
      const ds = Math.max(-120, Math.min(120, y - lastY));
      lastY = y;
      const wind = 5 * Math.sin(t * .07) + 3 * Math.sin(t * .031 + 1.3);
      const damp = Math.exp(-dt * 1.6);
      for (const p of items) {
        p.age += dt / p.life;
        if (p.age >= 1 || p.y < -p.size) {
          Object.assign(p, spawn(true));
          continue;
        }
        p.ex *= damp;
        p.ey *= damp;
        p.x += (wind + Math.sin(t * p.f + p.ph) * p.amp + p.ex) * dt;
        p.y += (-p.vy + p.ey) * dt - ds * p.depth;
        p.rot += p.vr * dt;
      }
    }

    function render() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (CONFIG.bokeh) {
        const rs = Math.min(1.5, Math.max(.8, W / 900));
        const sy = scrollY;
        bokeh.forEach((b, i) => {
          const r = b.r * rs, span = H + r * 4;
          const px = b.x * W + Math.sin(t * .18 + i * 1.7) * 26;
          let py = b.y * H + Math.cos(t * .14 + i * 2.3) * 22 - sy * b.d;
          py = ((py + r * 2) % span + span) % span - r * 2;
          ctx.globalAlpha = (.4 + .6 * (.5 + .5 * Math.sin(t * .55 + i * 2.1))) * .9;
          ctx.setTransform(k, 0, 0, k, 0, 0);
          ctx.drawImage(glows[b.g], px - r, py - r, r * 2, r * 2);
        });
      }
      for (const p of items) {
        const a = p.a * Math.pow(Math.sin(Math.PI * Math.min(p.age, 1)), .85);
        if (a < .004) continue;
        const w = p.size * (1 + p.age * p.grow), h = w * p.img.height / p.img.width;
        const c = Math.cos(p.rot) * k, s = Math.sin(p.rot) * k;
        ctx.globalAlpha = a;
        ctx.setTransform(c, s, -s, c, p.x * k, p.y * k);
        ctx.drawImage(p.img, -w / 2, -h / 2, w, h);
      }
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!last) {
        last = now;
        return;
      }
      let ms = now - last;
      last = now;
      if (level === 2) {
        acc += ms;
        if (acc < 33) return;
        ms = acc;
        acc = 0;
      }
      const dt = Math.min(ms, 50) / 1000;
      t += dt;
      step(dt);
      render();
      ema += (ms - ema) * .05;
      if (level < 2 && ema > 30) {
        if (++slow > 90) {
          slow = 0;
          ema = 16;
          setLevel(level + 1);
        }
      } else slow = 0;
    }

    const start = () => {
      if (!raf && !reduceMotion) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(resize, 150);
    });
    if (finePointer && !reduceMotion) {
      addEventListener("pointermove", e => {
        const mx = e.movementX || 0, my = e.movementY || 0;
        if (!mx && !my) return;
        const R = 200;
        for (const p of items) {
          const dx = p.x - e.clientX, dy = p.y - e.clientY, d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            const f = 1 - Math.sqrt(d2) / R;
            p.ex = Math.max(-160, Math.min(160, p.ex + mx * f * 5));
            p.ey = Math.max(-160, Math.min(160, p.ey + my * f * 5));
          }
        }
      }, { passive: true });
    }
    if (navigator.connection && navigator.connection.saveData) setLevel(1);
    if (navigator.getBattery) {
      navigator.getBattery().then(b => {
        if (b.level < .2 && !b.charging) setLevel(2);
      }).catch(() => {});
    }
    resize();
    start();
  };

  const lantern = () => {
    if (!finePointer || reduceMotion) return;
    const el = document.createElement("div");
    el.className = "lantern";
    el.setAttribute("aria-hidden", "true");
    body.append(el);
    let x = 0, y = 0, queued = false;
    addEventListener("pointermove", e => {
      x = e.clientX;
      y = e.clientY;
      el.classList.add("on");
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        el.style.transform = "translate3d(" + x + "px," + y + "px,0)";
        queued = false;
      });
    }, { passive: true });
    root.addEventListener("mouseleave", () => el.classList.remove("on"));
  };

  const chrome = () => {
    const header = $("header");
    const progress = document.createElement("div");
    progress.className = "scroll-progress";
    progress.setAttribute("aria-hidden", "true");
    body.append(progress);

    const toTop = document.createElement("button");
    toTop.className = "to-top";
    toTop.type = "button";
    toTop.setAttribute("aria-label", "Back to top");
    toTop.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    body.append(toTop);
    const goTop = () => scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    toTop.addEventListener("click", goTop);

    const logo = $("header p");
    if (logo) {
      logo.setAttribute("role", "link");
      logo.setAttribute("tabindex", "0");
      logo.setAttribute("aria-label", "Ember & Brew, back to top");
      logo.addEventListener("click", goTop);
      logo.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          goTop();
        }
      });
    }

    const home = $("#home");
    if (home) home.insertAdjacentHTML("beforeend", '<a class="scroll-hint" href="#about" aria-label="Scroll down"><span></span></a>');

    let ticking = false, prev = scrollY;
    const update = () => {
      ticking = false;
      const y = scrollY;
      const max = root.scrollHeight - innerHeight;
      progress.style.transform = "scaleX(" + (max > 0 ? Math.min(1, y / max) : 0) + ")";
      root.classList.toggle("scrolled", y > 40);
      toTop.classList.toggle("show", y > innerHeight * .9);
      if (header) {
        header.classList.toggle("scrolled", y > 12);
        if (innerWidth > 720) {
          if (y > 240 && y - prev > 4) header.classList.add("hide");
          else if (y < 240 || y < prev) header.classList.remove("hide");
        } else header.classList.remove("hide");
      }
      prev = y;
    };
    addEventListener("scroll", () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  };

  const observers = () => {
    const sections = $$("main > section");
    const links = $$("nav a[href^='#']");
    const byId = new Map(links.map(a => [a.getAttribute("href").slice(1), a]));
    const setActive = id => links.forEach(a => {
      if (a === byId.get(id)) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    const spy = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) setActive(e.target.id);
    }), { rootMargin: "-45% 0px -50% 0px" });
    const pauser = new IntersectionObserver(es => es.forEach(e => {
      e.target.classList.toggle("is-paused", !e.isIntersecting);
    }), { rootMargin: "240px 0px" });
    sections.forEach(s => {
      spy.observe(s);
      pauser.observe(s);
    });

    const mark = (els, step = 1, base = 0) => els.forEach((el, i) => {
      el.classList.add("reveal");
      el.style.setProperty("--i", base + i * step);
    });
    mark($$("#about .about-text, #about .about-img"));
    mark($$("#menu > p"));
    mark($$("#menu > div"), 1, 1);
    $$("#menu > div").forEach(card => mark($$("li", card), 1, 2));
    mark($$(".gallery"));
    mark($$("#reserve > p, #reserve > form"));
    mark($$("#contact > p, #contact > a"), 1, 1);
    $$("section h2").forEach(h => h.classList.add(h.closest(".about-text") ? "line" : "reveal"));

    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    }), { threshold: .12, rootMargin: "0px 0px -6% 0px" });
    $$(".reveal, .line").forEach(el => io.observe(el));
  };

  const interactions = () => {
    if (finePointer) {
      $$("#menu > div").forEach(card => {
        let r = null;
        card.addEventListener("pointerenter", () => {
          r = card.getBoundingClientRect();
        });
        card.addEventListener("pointermove", e => {
          if (!r) r = card.getBoundingClientRect();
          card.style.setProperty("--sx", e.clientX - r.left + "px");
          card.style.setProperty("--sy", e.clientY - r.top + "px");
        }, { passive: true });
        card.addEventListener("pointerleave", () => {
          r = null;
          card.style.removeProperty("--sx");
          card.style.removeProperty("--sy");
        });
      });
    }
    $$("form button, #contact a[href^='tel'], #contact a[href^='mailto']").forEach(el => {
      el.addEventListener("pointerdown", e => {
        const r = el.getBoundingClientRect();
        const d = Math.max(r.width, r.height) * 2;
        const s = document.createElement("span");
        s.className = "ripple";
        s.style.cssText = "width:" + d + "px;height:" + d + "px;left:" + (e.clientX - r.left - d / 2) + "px;top:" + (e.clientY - r.top - d / 2) + "px";
        el.append(s);
        s.addEventListener("animationend", () => s.remove());
      });
    });
  };

  const reserveForm = () => {
    const form = $("#reserve form");
    const note = $("#note");
    if (!form) return;
    const date = $("#date", form);
    if (date) {
      const d = new Date();
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      date.min = d.toISOString().slice(0, 10);
    }
    if (note) note.setAttribute("aria-live", "polite");
    const btn = $("button[type='submit']", form);
    const label = btn ? btn.textContent : "";
    form.addEventListener("submit", e => {
      e.preventDefault();
      const nameInput = $("#name", form);
      const first = nameInput ? nameInput.value.trim().split(/\s+/)[0] : "";
      if (note) {
        note.classList.add("ok");
        note.textContent = "Thank you" + (first ? ", " + first : "") + ". Your request is in and we will call you within the hour.";
      }
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Request sent";
        setTimeout(() => {
          btn.disabled = false;
          btn.textContent = label;
        }, 3500);
      }
      form.reset();
    });
    form.addEventListener("input", () => {
      if (note && note.classList.contains("ok")) {
        note.classList.remove("ok");
        note.textContent = "We'll confirm by phone within an hour.";
      }
    });
  };

  const lightbox = () => {
    const tiles = $$(".gallery > svg");
    if (!tiles.length) return;
    const icon = d => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
    const lb = document.createElement("div");
    lb.className = "lb";
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");
    lb.setAttribute("aria-label", "Gallery viewer");
    lb.setAttribute("aria-hidden", "true");
    lb.innerHTML =
      '<button type="button" class="lb-btn lb-close" aria-label="Close">' + icon("M6 6l12 12M18 6L6 18") + "</button>" +
      '<button type="button" class="lb-btn lb-prev" aria-label="Previous image">' + icon("M15 5l-7 7 7 7") + "</button>" +
      '<div class="lb-stage"></div>' +
      '<button type="button" class="lb-btn lb-next" aria-label="Next image">' + icon("M9 5l7 7-7 7") + "</button>" +
      '<div class="lb-count" aria-live="polite"></div>';
    body.append(lb);
    const stage = $(".lb-stage", lb);
    const count = $(".lb-count", lb);
    const buttons = $$("button", lb);
    let idx = 0, opener = null, startX = 0;

    const labels = tiles.map(t => t.getAttribute("aria-label") || "Gallery image");
    tiles.forEach((tile, i) => {
      tile.setAttribute("role", "button");
      tile.setAttribute("tabindex", "0");
      tile.setAttribute("aria-label", "Open image: " + labels[i]);
      tile.addEventListener("click", () => open(i, tile));
      tile.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open(i, tile);
        }
      });
    });

    function show(i, animate) {
      idx = (i + tiles.length) % tiles.length;
      const clone = tiles[idx].cloneNode(true);
      clone.removeAttribute("tabindex");
      clone.setAttribute("role", "img");
      clone.setAttribute("aria-label", labels[idx]);
      stage.replaceChildren(clone);
      count.textContent = idx + 1 + " / " + tiles.length;
      if (animate && !reduceMotion) {
        stage.animate([{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(.22,.8,.24,1)" });
      }
    }
    function open(i, from) {
      opener = from;
      show(i, false);
      lb.classList.add("open");
      lb.setAttribute("aria-hidden", "false");
      root.classList.add("lock");
      $(".lb-close", lb).focus();
    }
    function close() {
      lb.classList.remove("open");
      lb.setAttribute("aria-hidden", "true");
      root.classList.remove("lock");
      if (opener) opener.focus({ preventScroll: true });
    }

    $(".lb-close", lb).addEventListener("click", close);
    $(".lb-prev", lb).addEventListener("click", () => show(idx - 1, true));
    $(".lb-next", lb).addEventListener("click", () => show(idx + 1, true));
    lb.addEventListener("click", e => {
      if (e.target === lb) close();
    });
    lb.addEventListener("touchstart", e => {
      startX = e.changedTouches[0].clientX;
    }, { passive: true });
    lb.addEventListener("touchend", e => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1), true);
    }, { passive: true });
    document.addEventListener("keydown", e => {
      if (!lb.classList.contains("open")) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") show(idx - 1, true);
      else if (e.key === "ArrowRight") show(idx + 1, true);
      else if (e.key === "Tab") {
        const first = buttons[0], lastBtn = buttons[buttons.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          lastBtn.focus();
        } else if (!e.shiftKey && document.activeElement === lastBtn) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  };

  atmosphere();
  lantern();
  chrome();
  observers();
  interactions();
  reserveForm();
  lightbox();
})();
