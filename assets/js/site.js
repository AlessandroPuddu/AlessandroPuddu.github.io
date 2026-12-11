(() => {
  // 1. Mobile navigation drawer
  const toggle = document.querySelector("[data-nav-toggle]");
  const nav = document.querySelector("[data-site-nav]");

  if (toggle && nav) {
    const closeNav = () => {
      toggle.setAttribute("aria-expanded", "false");
      nav.dataset.open = "false";
    };

    toggle.addEventListener("click", () => {
      const willOpen = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(willOpen));
      nav.dataset.open = String(willOpen);
    });

    nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) closeNav();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeNav();
        toggle.focus();
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 1024) closeNav();
    });
  }

  // 2. Active navigation indicator
  const normalizedPath = window.location.pathname.replace(/index\.html$/, "");
  document.querySelectorAll("[data-nav-link]").forEach((link) => {
    const linkPath = new URL(link.href).pathname.replace(/index\.html$/, "");
    const isHome = linkPath === "/" && normalizedPath === "/";
    const isSection =
      linkPath !== "/" &&
      (normalizedPath === linkPath || normalizedPath.startsWith(linkPath));

    if (isHome || isSection) link.setAttribute("aria-current", "page");
  });

  // 3. Privacy-friendly click-to-play YouTube embeds
  function bindVideoEmbed(container) {
    const trigger = container.querySelector("[data-video-trigger]");
    const videoId = container.dataset.videoEmbed;
    const title = container.dataset.videoTitle || "Official game trailer";

    if (!trigger || !videoId) return;

    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;
      iframe.title = title;
      iframe.allow =
        "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.allowFullscreen = true;
      iframe.loading = "eager";
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      container.replaceChildren(iframe);
    });
  }

  document.querySelectorAll("[data-video-embed]").forEach(bindVideoEmbed);

  // 4. Hero Video Reel Switcher (RaceClub VR <-> Alaloth PC)
  const heroStage = document.querySelector("[data-hero-stage]");
  if (heroStage) {
    const REELS = {
      raceclub: {
        id: "gEki0Ik8CD8",
        poster: "https://i.ytimg.com/vi/gEki0Ik8CD8/maxresdefault.jpg",
        alt: "RACECLUB Meta Quest VR racing game official launch trailer preview",
        badge: "Meta Quest · Official Trailer",
        caption: "RACECLUB — Meta Quest Early Access Launch Trailer",
        title: "RaceClub · Sandbox VR",
        sub: "Unity 6 · UI Toolkit · VR Gameplay · Multiplayer (Beta)",
        storeUrl: "https://www.meta.com/experiences/raceclub/8300022403455733/",
        storeLabel: "Meta Quest Store"
      },
      alaloth: {
        id: "u0xW9g2Y3iY",
        poster: "https://i.ytimg.com/vi/u0xW9g2Y3iY/maxresdefault.jpg",
        alt: "Alaloth: Champions of The Four Kingdoms official 1.0 trailer preview",
        badge: "Steam PC · Official 1.0 Trailer",
        caption: "Alaloth: Champions of The Four Kingdoms — Official 1.0 Trailer",
        title: "Alaloth · Gamera Interactive",
        sub: "Commercial Action-RPG · Gameplay, UI & Editor Tooling",
        storeUrl: "https://store.steampowered.com/app/919360/Alaloth_Champions_of_The_Four_Kingdoms/",
        storeLabel: "Steam Store"
      }
    };

    const embedBox = heroStage.querySelector("[data-hero-embed]");
    const metaTitle = heroStage.querySelector("[data-hero-reel-title]");
    const metaSub = heroStage.querySelector("[data-hero-reel-sub]");
    const buttons = heroStage.querySelectorAll("[data-reel-key]");

    const renderReel = (key) => {
      const r = REELS[key];
      if (!r || !embedBox) return;
      embedBox.dataset.videoEmbed = r.id;
      embedBox.dataset.videoTitle = r.caption;
      embedBox.innerHTML = `
        <button class="video-trigger" type="button" data-video-trigger aria-label="Play ${r.caption}">
          <img src="${r.poster}" alt="${r.alt}" decoding="async">
          <span class="video-badge">${r.badge}</span>
          <span class="video-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.14v14l11-7-11-7z"></path></svg></span>
          <span class="video-caption"><span>${r.caption}</span><span>Click to play</span></span>
        </button>
      `;
      bindVideoEmbed(embedBox);
      if (metaTitle) metaTitle.textContent = r.title;
      if (metaSub) metaSub.textContent = r.sub;
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.reelKey === key)));
    };

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => renderReel(btn.dataset.reelKey));
    });
  }

  // 5. Generic Category Filters (Work cards & Insights articles)
  document.querySelectorAll("[data-filter-group]").forEach((group) => {
    const targetName = group.dataset.filterGroup;
    const items = document.querySelectorAll(`[data-filter-item="${targetName}"]`);
    const pills = group.querySelectorAll("[data-filter-value]");

    pills.forEach((pill) => {
      pill.addEventListener("click", () => {
        const val = pill.dataset.filterValue;
        pills.forEach((p) => p.setAttribute("aria-pressed", String(p === pill)));
        items.forEach((item) => {
          const cats = (item.dataset.categories || "").split(/\s+/).filter(Boolean);
          const match = val === "all" || cats.includes(val);
          item.classList.toggle("is-hidden", !match);
        });
      });
    });
  });
})();
