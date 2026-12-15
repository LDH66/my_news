/**
 * app.js
 * Handles video switching, dynamic ad syncing, carousel scrolling,
 * portrait orientation lock attempts, and control-row navigation views.
 */
document.addEventListener("DOMContentLoaded", () => {
  const data = window.NEWS_DATA;
  let currentVideo = data.videos.find(v => v.id === data.defaultVideoId) || data.videos[0];
  let selectedTopics = new Set(["Breaking News", "Economy & Markets", "AI & Tech"]);

  // Attempt Screen Orientation API lock where supported (Android/PWA)
  if (screen.orientation && screen.orientation.lock) {
    screen.orientation.lock("portrait").catch(() => {
      // Silently ignored on desktop/iOS Safari where CSS media query handles fallback
    });
  }

  // DOM References
  const videoIframe = document.getElementById("video-iframe");
  const broadcastOverlay = document.getElementById("broadcast-overlay");
  const videoPosterImg = document.getElementById("video-poster-img");
  const videoHeadline = document.getElementById("video-headline");
  const videoCategory = document.getElementById("video-category");
  const videoTicker = document.getElementById("video-ticker");
  const videoDuration = document.getElementById("video-duration");

  const adContainer = document.getElementById("ad-container");
  const adBrand = document.getElementById("ad-brand");
  const adHeadline = document.getElementById("ad-headline");
  const adCta = document.getElementById("ad-cta");
  const adImage = document.getElementById("ad-image");

  const carouselTrack = document.getElementById("related-carousel");
  const drawer = document.getElementById("subview-drawer");
  const drawerTitle = document.getElementById("drawer-title");
  const drawerBody = document.getElementById("drawer-body");
  const navButtons = document.querySelectorAll(".nav-item");

  /**
   * Loads a video object into Row 2, updates its paired Ad in Row 3,
   * and refreshes active highlights in Row 4.
   */
  function loadStory(videoObj, autoStartEmbed = false) {
    currentVideo = videoObj;

    // Row 2: Video & Overlay
    videoPosterImg.src = videoObj.posterImg;
    videoHeadline.textContent = videoObj.title;
    videoCategory.textContent = videoObj.category;
    videoTicker.textContent = videoObj.ticker;
    videoDuration.textContent = videoObj.duration;

    if (autoStartEmbed) {
      videoIframe.src = videoObj.embedUrl;
      broadcastOverlay.classList.add("is-playing");
    } else {
      videoIframe.src = "";
      broadcastOverlay.classList.remove("is-playing");
    }

    // Row 3: Associated Advert
    const ad = videoObj.associatedAd;
    adBrand.textContent = ad.brand;
    adHeadline.textContent = ad.headline;
    adCta.textContent = ad.cta;
    adImage.src = ad.imageUrl;
    adContainer.href = ad.targetUrl;

    // Row 4: Related Carousel
    renderCarousel();
  }

  /**
   * Renders at least 3 visible thumbnails in the horizontal carousel
   */
  function renderCarousel() {
    carouselTrack.innerHTML = "";
    data.videos.forEach((video) => {
      const card = document.createElement("button");
      card.className = `story-card ${video.id === currentVideo.id ? "active" : ""}`;
      card.setAttribute("aria-label", video.shortCaption);
      card.innerHTML = `
        <img src="${video.thumbnailImg}" alt="${video.shortCaption}" loading="lazy" />
        <div class="story-card-caption">${video.shortCaption}</div>
      `;
      card.addEventListener("click", () => {
        closeDrawer();
        setActiveNav("home");
        loadStory(video, false);
      });
      carouselTrack.appendChild(card);
    });
  }

  // Play Button on Overlay starts the Embed URL
  document.getElementById("btn-play-toggle").addEventListener("click", () => {
    videoIframe.src = currentVideo.embedUrl;
    broadcastOverlay.classList.add("is-playing");
  });

  // Carousel Scroll Arrow
  function scrollCarouselRight() {
    const scrollAmount = carouselTrack.clientWidth * 0.68;
    if (carouselTrack.scrollLeft + carouselTrack.clientWidth >= carouselTrack.scrollWidth - 5) {
      carouselTrack.scrollTo({ left: 0, behavior: "smooth" });
    } else {
      carouselTrack.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  }

  document.getElementById("btn-scroll-right").addEventListener("click", scrollCarouselRight);
  document.getElementById("btn-carousel-next").addEventListener("click", scrollCarouselRight);

  // Navigation & Drawer Management
  function setActiveNav(viewName) {
    navButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
  }

  function closeDrawer() {
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
  }

  function openDrawer(viewName) {
    setActiveNav(viewName);
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");

    if (viewName === "personalise") {
      drawerTitle.textContent = "Personalise Your Feed";
      drawerBody.innerHTML = `
        <p style="font-size:0.84rem;color:#cbd5e1;">Select topics to tailor your video stream and related stories:</p>
        <div class="chip-grid" id="topic-chips">
          ${data.topics.map(t => `
            <button class="topic-chip ${selectedTopics.has(t) ? "selected" : ""}" data-topic="${t}">${t}</button>
          `).join("")}
        </div>
        <button class="ui-btn-primary" id="btn-save-prefs">Save Preferences</button>
      `;

      drawerBody.querySelectorAll(".topic-chip").forEach(chip => {
        chip.addEventListener("click", () => {
          const topic = chip.dataset.topic;
          if (selectedTopics.has(topic)) selectedTopics.delete(topic);
          else selectedTopics.add(topic);
          chip.classList.toggle("selected");
        });
      });

      document.getElementById("btn-save-prefs").addEventListener("click", () => {
        closeDrawer();
        setActiveNav("home");
      });
    }

    else if (viewName === "share") {
      drawerTitle.textContent = "Share Story";
      const shareUrl = window.location.href;
      drawerBody.innerHTML = `
        <p style="font-size:0.84rem;color:#cbd5e1;">Share <strong>"${currentVideo.title}"</strong>:</p>
        <input class="ui-input" type="text" readonly value="${shareUrl}" id="share-url-input" />
        <div class="share-grid">
          <button class="share-btn" id="btn-copy-link">Copy Link</button>
          <a class="share-btn" style="text-decoration:none;" href="mailto:?subject=${encodeURIComponent(currentVideo.title)}&body=${encodeURIComponent(shareUrl)}">Email</a>
          <a class="share-btn" style="text-decoration:none;" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(currentVideo.title)}&url=${encodeURIComponent(shareUrl)}">X / Twitter</a>
          <a class="share-btn" style="text-decoration:none;" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(currentVideo.title + ' ' + shareUrl)}">WhatsApp</a>
        </div>
      `;

      document.getElementById("btn-copy-link").addEventListener("click", (e) => {
        navigator.clipboard?.writeText(shareUrl);
        e.target.textContent = "Copied!";
      });
    }

    else if (viewName === "search") {
      drawerTitle.textContent = "Search News Stories";
      drawerBody.innerHTML = `
        <input class="ui-input" type="search" id="search-input" placeholder="Search headlines, topics..." autofocus />
        <div id="search-results" style="display:flex;flex-direction:column;gap:8px;"></div>
      `;

      const searchInput = document.getElementById("search-input");
      const resultsBox = document.getElementById("search-results");

      const renderResults = (query = "") => {
        const q = query.toLowerCase().trim();
        const matches = data.videos.filter(v =>
          v.title.toLowerCase().includes(q) || v.category.toLowerCase().includes(q)
        );
        resultsBox.innerHTML = matches.map(m => `
          <button class="share-btn" style="text-align:left;" data-vid="${m.id}">
            <div style="font-size:0.65rem;color:#c9a44c;">${m.category}</div>
            <div>${m.title}</div>
          </button>
        `).join("") || `<p style="font-size:0.82rem;color:#9aa7bd;">No matching stories found.</p>`;

        resultsBox.querySelectorAll("[data-vid]").forEach(btn => {
          btn.addEventListener("click", () => {
            const chosen = data.videos.find(v => v.id === btn.dataset.vid);
            if (chosen) loadStory(chosen, false);
            closeDrawer();
            setActiveNav("home");
          });
        });
      };

      renderResults();
      searchInput.addEventListener("input", (e) => renderResults(e.target.value));
    }

    else if (viewName === "profile") {
      drawerTitle.textContent = "Login / Profile";
      drawerBody.innerHTML = `
        <p style="font-size:0.84rem;color:#cbd5e1;">Sign in to sync your personalised news feed across devices.</p>
        <input class="ui-input" type="email" placeholder="Email address" />
        <input class="ui-input" type="password" placeholder="Password" />
        <button class="ui-btn-primary" id="btn-login-submit">Sign In</button>
        <button class="share-btn" id="btn-register-mode">Create Free Account</button>
      `;
      document.getElementById("btn-login-submit").addEventListener("click", () => {
        drawerBody.innerHTML = `
          <div style="padding:12px;background:#131e31;border-radius:8px;border:1px solid #c9a44c;">
            <strong style="color:#c9a44c;">Signed in as Guest Viewer</strong>
            <p style="font-size:0.8rem;color:#cbd5e1;margin-top:4px;">Active Topics: ${Array.from(selectedTopics).join(", ")}</p>
          </div>
        `;
      });
    }

    else if (viewName === "menu") {
      drawerTitle.textContent = "Sections & Live Channels";
      drawerBody.innerHTML = data.topics.map(topic => `
        <button class="share-btn" style="text-align:left;" data-menu-topic="${topic}">${topic}</button>
      `).join("");
      drawerBody.querySelectorAll("[data-menu-topic]").forEach(btn => {
        btn.addEventListener("click", () => {
          closeDrawer();
          setActiveNav("home");
        });
      });
    }
  }

  // Bottom Control Row Listeners
  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.view;
      if (view === "home") {
        closeDrawer();
        setActiveNav("home");
      } else {
        openDrawer(view);
      }
    });
  });

  // Top Bar Triggers
  document.getElementById("btn-hamburger").addEventListener("click", () => openDrawer("menu"));
  document.getElementById("btn-top-search").addEventListener("click", () => openDrawer("search"));
  document.getElementById("btn-close-drawer").addEventListener("click", () => {
    closeDrawer();
    setActiveNav("home");
  });
  document.getElementById("brand-home-trigger").addEventListener("click", () => {
    closeDrawer();
    setActiveNav("home");
    loadStory(data.videos[0], false);
  });

  // Initial Boot
  loadStory(currentVideo, false);
});