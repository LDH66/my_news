/**
 * app.js
 * Handles video switching, dynamic ad syncing, dual carousel scrolling
 * (Related Videos + Other Stories), ElevenLabs audio playback on image click,
 * portrait orientation lock, and control-row navigation views.
 */
document.addEventListener("DOMContentLoaded", async () => {
  const data = window.NEWS_DATA || { videos: [], otherStories: [], topics: [] };
  let allStories = [...(data.videos || []), ...(data.otherStories || [])];
  let currentVideo =
    allStories.find((v) => v.id === data.defaultVideoId) ||
    (data.videos && data.videos[0]) ||
    null;
  let selectedTopics = new Set(["Business", "Technology", "Science", "Economics", "Markets"]);

  const voiceAudio = new Audio();
  voiceAudio.preload = "none";

  if (screen.orientation && screen.orientation.lock) {
    screen.orientation.lock("portrait").catch(() => {});
  }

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

  const relatedCarouselTrack = document.getElementById("related-carousel");
  const otherStoriesTrack = document.getElementById("other-stories-carousel");
  const drawer = document.getElementById("subview-drawer");
  const drawerTitle = document.getElementById("drawer-title");
  const drawerBody = document.getElementById("drawer-body");
  const navButtons = document.querySelectorAll(".nav-item");

  if (videoPosterImg) {
    videoPosterImg.style.cursor = "pointer";
  }

  function stopVoiceAudio() {
    voiceAudio.pause();
    voiceAudio.currentTime = 0;
  }

  function playElevenLabsStoryAudio(storyObj, forceRestart = false) {
    const audioUrl = storyObj && typeof storyObj.audioUrl === "string"
      ? storyObj.audioUrl.trim()
      : "";

    if (!audioUrl) {
      return;
    }

    const isSameSource = voiceAudio.src && voiceAudio.src.endsWith(audioUrl.replace(/^\.\//, ""));
    const isCurrentlyPlaying = isSameSource && !voiceAudio.paused;

    if (isCurrentlyPlaying && !forceRestart) {
      stopVoiceAudio();
      return;
    }

    stopVoiceAudio();
    voiceAudio.src = audioUrl;
    voiceAudio.play().catch(() => {});
  }

  function loadStory(videoObj, autoStartEmbed = false) {
    if (!videoObj) return;
    currentVideo = videoObj;

    if (videoPosterImg) videoPosterImg.src = videoObj.posterImg || videoObj.image || "";
    if (videoHeadline) videoHeadline.textContent = videoObj.title || "";
    if (videoCategory) videoCategory.textContent = (videoObj.category || "").toUpperCase();
    if (videoTicker) videoTicker.textContent = videoObj.ticker || "";
    if (videoDuration) videoDuration.textContent = videoObj.duration || "";

    if (videoIframe && broadcastOverlay) {
      if (autoStartEmbed && videoObj.embedUrl) {
        videoIframe.src = videoObj.embedUrl;
        broadcastOverlay.classList.add("is-playing");
      } else {
        videoIframe.src = "";
        broadcastOverlay.classList.remove("is-playing");
      }
    }

    const ad = videoObj.associatedAd || {};
    if (adBrand) adBrand.textContent = ad.brand || "MY NEWS SPONSOR";
    if (adHeadline) adHeadline.textContent = ad.headline || "Featured Partner";
    if (adCta) adCta.textContent = ad.cta || "Learn More";
    if (adImage) adImage.src = ad.imageUrl || "";
    if (adContainer) adContainer.href = ad.targetUrl || "#";

    renderCarousel(relatedCarouselTrack, data.videos || []);
    renderCarousel(otherStoriesTrack, data.otherStories || []);
  }

  function renderCarousel(trackElement, items) {
    if (!trackElement) return;
    trackElement.innerHTML = "";

    items.forEach((video) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `story-card ${currentVideo && video.id === currentVideo.id ? "active" : ""}`;
      card.setAttribute("aria-label", `${video.shortCaption || video.title} — click to play voiceover`);
      const thumb = video.thumbnailImg || video.image || video.posterImg || "";
      card.innerHTML = `
        <img src="${thumb}" alt="${video.shortCaption || video.title}" loading="lazy" />
        <div class="story-card-caption">${video.shortCaption || video.title}</div>
      `;

      const imgEl = card.querySelector("img");
      if (imgEl) {
        imgEl.style.cursor = "pointer";
      }

      card.addEventListener("click", () => {
        closeDrawer();
        setActiveNav("home");
        loadStory(video, false);
        playElevenLabsStoryAudio(video, true);
      });

      trackElement.appendChild(card);
    });
  }

  async function hydrateFromClearedFeed() {
    try {
      const res = await fetch("./data/cleared_stories.json", { cache: "no-store" });
      if (!res.ok) return;

      const repo = await res.json();
      const clearedList = Array.isArray(repo.clearedFlat)
        ? repo.clearedFlat.filter((item) => item.status === "_cleared")
        : [];

      if (!clearedList.length) return;

      const mapped = clearedList.map((item, index) => ({
        id: item.id,
        status: item.status,
        veracityScore: item.veracityScore,
        category: item.category || "Business",
        title: item.title,
        script: item.script,
        audioUrl: item.audioUrl || "",
        ticker: `${(item.category || "NEWS").toUpperCase()} • VERIFIED`,
        duration: "0:45 / 1:00",
        embedUrl: "",
        posterImg: item.image || (data.videos[0] && data.videos[0].posterImg) || "",
        thumbnailImg: item.image || (data.videos[0] && data.videos[0].thumbnailImg) || "",
        shortCaption: item.title,
        associatedAd:
          (data.videos[index % Math.max(1, data.videos.length)] &&
            data.videos[index % Math.max(1, data.videos.length)].associatedAd) || {
            brand: "MY NEWS PARTNER",
            headline: "Sponsored Briefing",
            cta: "Explore",
            imageUrl: "",
            targetUrl: "#"
          }
      }));

      data.videos = mapped.slice(0, Math.max(4, Math.ceil(mapped.length / 2)));
      data.otherStories = mapped.slice(Math.max(4, Math.ceil(mapped.length / 2)));
      if (!data.otherStories.length) {
        data.otherStories = [...data.videos].reverse();
      }

      allStories = [...data.videos, ...data.otherStories];
      loadStory(data.videos[0], false);
    } catch {
      // Keep placeholder `data.js` stories when JSON feed is not yet generated
    }
  }

  if (videoPosterImg) {
    videoPosterImg.addEventListener("click", (e) => {
      e.stopPropagation();
      playElevenLabsStoryAudio(currentVideo, false);
    });
  }

  const btnPlayToggle = document.getElementById("btn-play-toggle");
  if (btnPlayToggle) {
    btnPlayToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      stopVoiceAudio();
      if (currentVideo && currentVideo.embedUrl && videoIframe && broadcastOverlay) {
        videoIframe.src = currentVideo.embedUrl;
        broadcastOverlay.classList.add("is-playing");
      }
    });
  }

  function scrollTrackRight(trackElement) {
    if (!trackElement) return;
    const scrollAmount = trackElement.clientWidth * 0.68;
    if (trackElement.scrollLeft + trackElement.clientWidth >= trackElement.scrollWidth - 5) {
      trackElement.scrollTo({ left: 0, behavior: "smooth" });
    } else {
      trackElement.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  }

  const btnScrollRelated = document.getElementById("btn-scroll-related");
  const btnRelatedNext = document.getElementById("btn-related-next");
  const btnScrollOther = document.getElementById("btn-scroll-other");
  const btnOtherNext = document.getElementById("btn-other-next");

  if (btnScrollRelated) btnScrollRelated.addEventListener("click", () => scrollTrackRight(relatedCarouselTrack));
  if (btnRelatedNext) btnRelatedNext.addEventListener("click", () => scrollTrackRight(relatedCarouselTrack));
  if (btnScrollOther) btnScrollOther.addEventListener("click", () => scrollTrackRight(otherStoriesTrack));
  if (btnOtherNext) btnOtherNext.addEventListener("click", () => scrollTrackRight(otherStoriesTrack));

  function setActiveNav(viewName) {
    navButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
  }

  function closeDrawer() {
    if (!drawer) return;
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
  }

  function openDrawer(viewName) {
    if (!drawer || !drawerTitle || !drawerBody) return;
    setActiveNav(viewName);
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");

    if (viewName === "personalise") {
      drawerTitle.textContent = "Personalise Your Feed";
      drawerBody.innerHTML = `
        <p style="font-size:0.84rem;color:#cbd5e1;">Select categories to tailor your My News feed:</p>
        <div class="chip-grid" id="topic-chips">
          ${(data.topics || []).map((t) => `
            <button type="button" class="topic-chip ${selectedTopics.has(t) ? "selected" : ""}" data-topic="${t}">${t}</button>
          `).join("")}
        </div>
        <button type="button" class="ui-btn-primary" id="btn-save-prefs">Save Preferences</button>
      `;

      drawerBody.querySelectorAll(".topic-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          const topic = chip.dataset.topic;
          if (selectedTopics.has(topic)) selectedTopics.delete(topic);
          else selectedTopics.add(topic);
          chip.classList.toggle("selected");
        });
      });

      const savePrefsBtn = document.getElementById("btn-save-prefs");
      if (savePrefsBtn) {
        savePrefsBtn.addEventListener("click", () => {
          closeDrawer();
          setActiveNav("home");
        });
      }
    } else if (viewName === "share") {
      const shareUrl = window.location.href;
      const activeTitle = currentVideo ? currentVideo.title : "My News";
      drawerTitle.textContent = "Share Story";
      drawerBody.innerHTML = `
        <p style="font-size:0.84rem;color:#cbd5e1;">Share <strong>"${activeTitle}"</strong>:</p>
        <input class="ui-input" type="text" readonly value="${shareUrl}" id="share-url-input" />
        <div class="share-grid">
          <button type="button" class="share-btn" id="btn-copy-link">Copy Link</button>
          <a class="share-btn" style="text-decoration:none;" href="mailto:?subject=${encodeURIComponent(activeTitle)}&body=${encodeURIComponent(shareUrl)}">Email</a>
          <a class="share-btn" style="text-decoration:none;" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(activeTitle)}&url=${encodeURIComponent(shareUrl)}">X / Twitter</a>
          <a class="share-btn" style="text-decoration:none;" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(`${activeTitle} ${shareUrl}`)}">WhatsApp</a>
        </div>
      `;

      const copyLinkBtn = document.getElementById("btn-copy-link");
      if (copyLinkBtn) {
        copyLinkBtn.addEventListener("click", (e) => {
          navigator.clipboard?.writeText(shareUrl);
          e.target.textContent = "Copied!";
        });
      }
    } else if (viewName === "search") {
      drawerTitle.textContent = "Search News Stories";
      drawerBody.innerHTML = `
        <input class="ui-input" type="search" id="search-input" placeholder="Search headlines, categories..." autofocus />
        <div id="search-results" style="display:flex;flex-direction:column;gap:8px;"></div>
      `;

      const searchInput = document.getElementById("search-input");
      const resultsBox = document.getElementById("search-results");

      const renderResults = (query = "") => {
        if (!resultsBox) return;
        const q = query.toLowerCase().trim();
        const matches = allStories.filter(
          (v) =>
            (v.title && v.title.toLowerCase().includes(q)) ||
            (v.category && v.category.toLowerCase().includes(q))
        );
        resultsBox.innerHTML =
          matches
            .map(
              (m) => `
          <button type="button" class="share-btn" style="text-align:left;" data-vid="${m.id}">
            <div style="font-size:0.65rem;color:#c9a44c;">${m.category}</div>
            <div>${m.title}</div>
          </button>
        `
            )
            .join("") || `<p style="font-size:0.82rem;color:#9aa7bd;">No matching stories found.</p>`;

        resultsBox.querySelectorAll("[data-vid]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const chosen = allStories.find((v) => v.id === btn.dataset.vid);
            if (chosen) {
              loadStory(chosen, false);
              playElevenLabsStoryAudio(chosen, true);
            }
            closeDrawer();
            setActiveNav("home");
          });
        });
      };

      renderResults();
      if (searchInput) {
        searchInput.addEventListener("input", (e) => renderResults(e.target.value));
      }
    } else if (viewName === "profile") {
      drawerTitle.textContent = "Login / Profile";
      drawerBody.innerHTML = `
        <p style="font-size:0.84rem;color:#cbd5e1;">Sign in to sync your personalised My News feed across devices.</p>
        <input class="ui-input" type="email" placeholder="Email address" />
        <input class="ui-input" type="password" placeholder="Password" />
        <button type="button" class="ui-btn-primary" id="btn-login-submit">Sign In</button>
        <button type="button" class="share-btn" id="btn-register-mode">Create Free Account</button>
      `;
      const loginBtn = document.getElementById("btn-login-submit");
      if (loginBtn) {
        loginBtn.addEventListener("click", () => {
          drawerBody.innerHTML = `
            <div style="padding:12px;background:#131e31;border-radius:8px;border:1px solid #c9a44c;">
              <strong style="color:#c9a44c;">Signed in as Guest Viewer</strong>
              <p style="font-size:0.8rem;color:#cbd5e1;margin-top:4px;">Active Categories: ${Array.from(selectedTopics).join(", ")}</p>
            </div>
          `;
        });
      }
    } else if (viewName === "menu") {
      drawerTitle.textContent = "My News Categories";
      drawerBody.innerHTML = (data.categories || data.topics || [])
        .map(
          (cat) => `
        <button type="button" class="share-btn" style="text-align:left;" data-menu-topic="${cat}">${cat}</button>
      `
        )
        .join("");
      drawerBody.querySelectorAll("[data-menu-topic]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cat = btn.dataset.menuTopic;
          const match = allStories.find(
            (s) => s.category && s.category.toLowerCase() === cat.toLowerCase()
          );
          if (match) {
            loadStory(match, false);
          }
          closeDrawer();
          setActiveNav("home");
        });
      });
    }
  }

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

  const btnHamburger = document.getElementById("btn-hamburger");
  const btnTopSearch = document.getElementById("btn-top-search");
  const btnCloseDrawer = document.getElementById("btn-close-drawer");
  const brandHomeTrigger = document.getElementById("brand-home-trigger");

  if (btnHamburger) btnHamburger.addEventListener("click", () => openDrawer("menu"));
  if (btnTopSearch) btnTopSearch.addEventListener("click", () => openDrawer("search"));
  if (btnCloseDrawer) {
    btnCloseDrawer.addEventListener("click", () => {
      closeDrawer();
      setActiveNav("home");
    });
  }
  if (brandHomeTrigger) {
    brandHomeTrigger.addEventListener("click", () => {
      closeDrawer();
      setActiveNav("home");
      if (data.videos && data.videos[0]) {
        loadStory(data.videos[0], false);
      }
    });
  }

  loadStory(currentVideo, false);
  await hydrateFromClearedFeed();
});
