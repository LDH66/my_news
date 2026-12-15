/**
 * app.js
 * Handles video switching, dynamic ad syncing, dual carousel scrolling
 * (Related Videos + Other Stories), Web Speech API script playback on image click,
 * portrait orientation lock, and control-row navigation views.
 */
document.addEventListener("DOMContentLoaded", () => {
  const data = window.NEWS_DATA || { videos: [], otherStories: [], topics: [] };
  const allStories = [...(data.videos || []), ...(data.otherStories || [])];
  let currentVideo =
    allStories.find((v) => v.id === data.defaultVideoId) ||
    (data.videos && data.videos[0]) ||
    null;
  let selectedTopics = new Set(["Business", "Technology", "Science", "Economics", "Markets"]);

  if (screen.orientation && screen.orientation.lock) {
    screen.orientation.lock("portrait").catch(() => {});
  }

  // Warm up browser speech synthesis voices where supported
  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      window.speechSynthesis.getVoices();
    };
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

  const relatedCarouselTrack = document.getElementById("related-carousel");
  const otherStoriesTrack = document.getElementById("other-stories-carousel");
  const drawer = document.getElementById("subview-drawer");
  const drawerTitle = document.getElementById("drawer-title");
  const drawerBody = document.getElementById("drawer-body");
  const navButtons = document.querySelectorAll(".nav-item");

  if (videoPosterImg) {
    videoPosterImg.style.cursor = "pointer";
  }

  /**
   * Speaks the story's cleared broadcast script via Web Speech API.
   * Clicking the active image again while speaking stops speech.
   */
  function speakStoryScript(storyObj, forceRestart = false) {
    const scriptText = storyObj && typeof storyObj.script === "string"
      ? storyObj.script.trim()
      : "";

    if (!scriptText) {
      return;
    }

    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      console.warn("Web Speech API is not supported in this browser.");
      return;
    }

    const wasSpeaking = window.speechSynthesis.speaking;
    window.speechSynthesis.cancel();

    if (wasSpeaking && !forceRestart) {
      return;
    }

    const utterance = new SpeechSynthesisUtterance(scriptText);
    utterance.lang = "en-GB";
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const britishOrEnglishVoice =
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("en-gb")) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("en"));

    if (britishOrEnglishVoice) {
      utterance.voice = britishOrEnglishVoice;
    }

    window.speechSynthesis.speak(utterance);
  }

  /**
   * Loads a story/video object into Row 2, updates its paired Ad in Row 3,
   * and refreshes active highlights in both Row 4A and Row 4B.
   */
  function loadStory(videoObj, autoStartEmbed = false) {
    if (!videoObj) return;
    currentVideo = videoObj;

    if (videoPosterImg) videoPosterImg.src = videoObj.posterImg || "";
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
    if (adBrand) adBrand.textContent = ad.brand || "";
    if (adHeadline) adHeadline.textContent = ad.headline || "";
    if (adCta) adCta.textContent = ad.cta || "";
    if (adImage) adImage.src = ad.imageUrl || "";
    if (adContainer) adContainer.href = ad.targetUrl || "#";

    renderCarousel(relatedCarouselTrack, data.videos || []);
    renderCarousel(otherStoriesTrack, data.otherStories || []);
  }

  /**
   * Populates a carousel container with thumbnail cards.
   * Clicking a card selects the story and speaks its cleared script.
   */
  function renderCarousel(trackElement, items) {
    if (!trackElement) return;
    trackElement.innerHTML = "";

    items.forEach((video) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `story-card ${currentVideo && video.id === currentVideo.id ? "active" : ""}`;
      card.setAttribute("aria-label", `${video.shortCaption || video.title} — click to read aloud`);
      card.innerHTML = `
        <img src="${video.thumbnailImg}" alt="${video.shortCaption || video.title}" loading="lazy" />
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
        speakStoryScript(video, true);
      });

      trackElement.appendChild(card);
    });
  }

  // Clicking the main story poster image speaks the active story's script
  if (videoPosterImg) {
    videoPosterImg.addEventListener("click", (e) => {
      e.stopPropagation();
      speakStoryScript(currentVideo, false);
    });
  }

  // Play Button on Overlay starts the Embed URL and stops speech synthesis
  const btnPlayToggle = document.getElementById("btn-play-toggle");
  if (btnPlayToggle) {
    btnPlayToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (currentVideo && currentVideo.embedUrl && videoIframe && broadcastOverlay) {
        videoIframe.src = currentVideo.embedUrl;
        broadcastOverlay.classList.add("is-playing");
      }
    });
  }

  // Carousel Horizontal Scroll Helper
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

  // Navigation & Drawer Management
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
          <a class="share-btn" style="text-decoration:none;" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(`${activeTitle}${shareUrl}`)}">WhatsApp</a>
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
              speakStoryScript(chosen, true);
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
});