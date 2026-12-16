/**
 * app.js
 * - Related Videos row (max 8 items)
 * - Dedicated row per news genre: Technology, Business, Science, Economics, Markets
 * - Two visible columns with side-scroll below the advert
 * - Title-only captions (max 6 words + "...") outside underneath each thumbnail
 * - Real images with image-first sorting and styled per-genre fallbacks (no broken-image icons)
 * - On-demand TTS audio via /.netlify/functions/tts triggered on user click (no auto-play on load)
 */
document.addEventListener("DOMContentLoaded", async () => {
  const GENRES = ["Technology", "Business", "Science", "Economics", "Markets"];
  const MAX_RELATED_VIDEOS = 8;
  const MAX_TITLE_WORDS = 6;
  const TTS_ENDPOINT = "/.netlify/functions/tts";

  const GENRE_STYLES = {
    Technology: {
      badge: "TECH",
      gradient: "linear-gradient(135deg, #0b192e 0%, #132c4e 100%)",
      accent: "#38bdf8",
      border: "rgba(56, 189, 248, 0.35)"
    },
    Business: {
      badge: "BUSINESS",
      gradient: "linear-gradient(135deg, #141b29 0%, #262216 100%)",
      accent: "#eab308",
      border: "rgba(234, 179, 8, 0.35)"
    },
    Science: {
      badge: "SCIENCE",
      gradient: "linear-gradient(135deg, #0a2024 0%, #123b3a 100%)",
      accent: "#2dd4bf",
      border: "rgba(45, 212, 191, 0.35)"
    },
    Economics: {
      badge: "ECONOMICS",
      gradient: "linear-gradient(135deg, #18152b 0%, #2b2145 100%)",
      accent: "#a78bfa",
      border: "rgba(167, 139, 250, 0.35)"
    },
    Markets: {
      badge: "MARKETS",
      gradient: "linear-gradient(135deg, #0d221a 0%, #143a2a 100%)",
      accent: "#34d399",
      border: "rgba(52, 211, 153, 0.35)"
    }
  };

  function resolveGenre(rawGenre) {
    return (
      GENRES.find((g) => g.toLowerCase() === String(rawGenre || "").toLowerCase()) ||
      "Business"
    );
  }

  function getGenreStyle(rawGenre) {
    const genre = resolveGenre(rawGenre);
    return GENRE_STYLES[genre] || {
      badge: genre.toUpperCase(),
      gradient: "linear-gradient(135deg, #131e31 0%, #1d2c46 100%)",
      accent: "#c9a44c",
      border: "rgba(201, 164, 76, 0.35)"
    };
  }

  function getCleanImageUrl(rawUrl) {
    if (typeof rawUrl !== "string") return "";
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.startsWith("data:")) return "";
    return trimmed;
  }

  function prioritiseWithImages(items) {
    const withImg = [];
    const withoutImg = [];
    for (const item of items) {
      if (getCleanImageUrl(item.image || item.thumbnailImg || item.posterImg)) {
        withImg.push(item);
      } else {
        withoutImg.push(item);
      }
    }
    return [...withImg, ...withoutImg];
  }

  function ensureFallbackCard(hostEl, rawGenre) {
    if (!hostEl) return null;
    const style = getGenreStyle(rawGenre);
    let fallbackEl = hostEl.querySelector(".genre-fallback-card");
    if (!fallbackEl) {
      fallbackEl = document.createElement("div");
      fallbackEl.className = "genre-fallback-card";
      fallbackEl.style.cssText = [
        "position:relative",
        "width:100%",
        "height:100%",
        "display:flex",
        "flex-direction:column",
        "justify-content:center",
        "align-items:flex-start",
        "padding:14%",
        "box-sizing:border-box",
        "border-radius:inherit",
        "overflow:hidden",
        "user-select:none"
      ].join(";");

      const brandTag = document.createElement("span");
      brandTag.className = "genre-fallback-brand";
      brandTag.style.cssText = [
        "font-size:0.65rem",
        "font-weight:700",
        "letter-spacing:0.14em",
        "text-transform:uppercase",
        "margin-bottom:6px"
      ].join(";");

      const bar = document.createElement("span");
      bar.className = "genre-fallback-bar";
      bar.style.cssText = [
        "width:32px",
        "height:3px",
        "border-radius:2px",
        "margin-bottom:8px"
      ].join(";");

      const titleEl = document.createElement("span");
      titleEl.className = "genre-fallback-label";
      titleEl.style.cssText = [
        "font-size:1rem",
        "font-weight:800",
        "letter-spacing:0.06em",
        "color:#f8fafc",
        "line-height:1.15"
      ].join(";");

      const subEl = document.createElement("span");
      subEl.className = "genre-fallback-sub";
      subEl.style.cssText = [
        "font-size:0.68rem",
        "color:#94a3b8",
        "margin-top:4px"
      ].join(";");
      subEl.textContent = "Briefing & Audio";

      fallbackEl.appendChild(brandTag);
      fallbackEl.appendChild(bar);
      fallbackEl.appendChild(titleEl);
      fallbackEl.appendChild(subEl);
      hostEl.appendChild(fallbackEl);
    }

    fallbackEl.style.background = style.gradient;
    fallbackEl.style.border = `1px solid ${style.border}`;

    const brandTag = fallbackEl.querySelector(".genre-fallback-brand");
    const bar = fallbackEl.querySelector(".genre-fallback-bar");
    const titleEl = fallbackEl.querySelector(".genre-fallback-label");
    if (brandTag) {
      brandTag.textContent = "MY NEWS";
      brandTag.style.color = style.accent;
    }
    if (bar) {
      bar.style.background = style.accent;
    }
    if (titleEl) {
      titleEl.textContent = style.badge;
    }

    return fallbackEl;
  }

  function applySmartImage(imgEl, hostEl, primaryUrl, rawGenre) {
    if (!imgEl) return;
    const targetHost = hostEl || imgEl.parentElement;
    const cleanUrl = getCleanImageUrl(primaryUrl);

    const showFallback = () => {
      imgEl.onerror = null;
      imgEl.onload = null;
      imgEl.style.display = "none";
      const fb = ensureFallbackCard(targetHost, rawGenre);
      if (fb) fb.style.display = "flex";
    };

    const showImage = () => {
      imgEl.style.display = "";
      const fb = targetHost ? targetHost.querySelector(".genre-fallback-card") : null;
      if (fb) fb.style.display = "none";
    };

    if (!cleanUrl) {
      showFallback();
      return;
    }

    imgEl.onload = () => {
      if (imgEl.naturalWidth > 0) {
        showImage();
      } else {
        showFallback();
      }
    };
    imgEl.onerror = showFallback;
    imgEl.src = cleanUrl;
  }

  const baseData = window.NEWS_DATA || { videos: [], otherStories: [], topics: GENRES };
  let relatedVideos = prioritiseWithImages(baseData.videos || []).slice(0, MAX_RELATED_VIDEOS);
  let storiesByGenre = {
    Technology: [],
    Business: [],
    Science: [],
    Economics: [],
    Markets: []
  };

  const seedPool = prioritiseWithImages([
    ...(baseData.videos || []),
    ...(baseData.otherStories || [])
  ]);
  GENRES.forEach((genre, idx) => {
    const matching = prioritiseWithImages(
      seedPool.filter((s) => (s.category || "").toLowerCase() === genre.toLowerCase())
    );
    storiesByGenre[genre] = matching.length
      ? matching
      : [seedPool[idx % Math.max(1, seedPool.length)]].filter(Boolean);
  });

  let allStories = [...relatedVideos, ...Object.values(storiesByGenre).flat()];
  let currentStory = relatedVideos[0] || allStories[0] || null;
  let selectedTopics = new Set(GENRES);
  let isGeneratingAudio = false;

  // Dedicated HTML5 Audio element (triggered only on user click)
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
  const audioStatusBadge = document.getElementById("audio-status-badge");
  const storySourceLabel = document.getElementById("story-source-label");
  const audioProgressFill = document.getElementById("audio-progress-fill");
  const audioProgressThumb = document.getElementById("audio-progress-thumb");

  const adContainer = document.getElementById("ad-container");
  const adBrand = document.getElementById("ad-brand");
  const adHeadline = document.getElementById("ad-headline");
  const adCta = document.getElementById("ad-cta");
  const adImage = document.getElementById("ad-image");

  const relatedCarouselTrack = document.getElementById("related-carousel");
  const genreRowsContainer = document.getElementById("genre-rows-container");
  const drawer = document.getElementById("subview-drawer");
  const drawerTitle = document.getElementById("drawer-title");
  const drawerBody = document.getElementById("drawer-body");
  const navButtons = document.querySelectorAll(".nav-item");

  function formatShortTitle(rawTitle) {
    const cleaned = String(rawTitle || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleaned) return "";
    const words = cleaned.split(" ");
    if (words.length <= MAX_TITLE_WORDS) {
      return cleaned;
    }
    return `${words.slice(0, MAX_TITLE_WORDS).join(" ")}...`;
  }

  function setAudioBadge(text, speaking = false) {
    if (!audioStatusBadge) return;
    audioStatusBadge.textContent = text;
    audioStatusBadge.classList.toggle("is-speaking", speaking);
  }

  function stopVoiceAudio() {
    voiceAudio.pause();
    voiceAudio.currentTime = 0;
    if (audioProgressFill) audioProgressFill.style.width = "0%";
    if (audioProgressThumb) audioProgressThumb.style.left = "0%";
    setAudioBadge("TAP IMAGE FOR VOICE", false);
  }

  voiceAudio.addEventListener("timeupdate", () => {
    if (!voiceAudio.duration || !Number.isFinite(voiceAudio.duration)) return;
    const pct = Math.min(100, Math.max(0, (voiceAudio.currentTime / voiceAudio.duration) * 100));
    if (audioProgressFill) audioProgressFill.style.width = `${pct}%`;
    if (audioProgressThumb) audioProgressThumb.style.left = `${pct}%`;
    const curSec = Math.floor(voiceAudio.currentTime);
    const durSec = Math.floor(voiceAudio.duration);
    if (videoDuration) {
      videoDuration.textContent = `${Math.floor(curSec / 60)}:${String(curSec % 60).padStart(2, "0")} / ${Math.floor(durSec / 60)}:${String(durSec % 60).padStart(2, "0")}`;
    }
  });

  voiceAudio.addEventListener("ended", () => {
    stopVoiceAudio();
  });

  voiceAudio.addEventListener("error", () => {
    setAudioBadge("AUDIO ERROR", false);
  });

  async function fetchOnDemandAudioUrl(storyObj) {
    const spokenText = String(
      storyObj.script || storyObj.summary || storyObj.title || ""
    ).trim();

    if (!spokenText) {
      throw new Error("No script text available for TTS");
    }

    const res = await fetch(TTS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: storyObj.id,
        title: storyObj.title || "",
        category: storyObj.category || "",
        text: spokenText,
        script: spokenText
      })
    });

    if (!res.ok) {
      throw new Error(`TTS function HTTP ${res.status}`);
    }

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (contentType.includes("application/json")) {
      const payload = await res.json();
      const url = payload.audioUrl || payload.url || "";
      if (!url && payload.audioBase64) {
        return `data:${payload.mimeType || "audio/mpeg"};base64,${payload.audioBase64}`;
      }
      if (!url) {
        throw new Error("TTS JSON response missing audioUrl");
      }
      return url;
    }

    const audioBlob = await res.blob();
    if (!audioBlob || audioBlob.size === 0) {
      throw new Error("Empty audio response from TTS function");
    }
    return URL.createObjectURL(audioBlob);
  }

  function startAudioPlayback(audioUrl) {
    voiceAudio.pause();
    voiceAudio.currentTime = 0;
    voiceAudio.src = audioUrl;
    setAudioBadge("PLAYING VOICE", true);
    if (storySourceLabel) {
      storySourceLabel.textContent = "ELEVENLABS READY";
    }

    const playPromise = voiceAudio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        setAudioBadge("TAP TO PLAY AUDIO", false);
      });
    }
  }

  async function playElevenLabsStoryAudio(storyObj, forceRestart = false) {
    if (!storyObj) return;

    let audioUrl = typeof storyObj.audioUrl === "string" ? storyObj.audioUrl.trim() : "";

    if (audioUrl) {
      const cleanPath = audioUrl.replace(/^\.\//, "");
      const isSameTrack = Boolean(voiceAudio.src) && voiceAudio.src.endsWith(cleanPath);
      const isPlayingNow = isSameTrack && !voiceAudio.paused;

      if (isPlayingNow && !forceRestart) {
        stopVoiceAudio();
        return;
      }

      startAudioPlayback(audioUrl);
      return;
    }

    if (isGeneratingAudio) return;
    isGeneratingAudio = true;
    setAudioBadge("GENERATING VOICE...", true);

    try {
      audioUrl = await fetchOnDemandAudioUrl(storyObj);
      storyObj.audioUrl = audioUrl;
      if (currentStory && currentStory.id === storyObj.id) {
        startAudioPlayback(audioUrl);
      }
    } catch (err) {
      console.error("On-demand TTS failed:", err);
      setAudioBadge("TTS UNAVAILABLE", false);
      if (storySourceLabel) {
        storySourceLabel.textContent = "ON-DEMAND TTS FAILED";
      }
    } finally {
      isGeneratingAudio = false;
    }
  }

  function highlightActiveCard() {
    const activeId = currentStory ? currentStory.id : "";
    document.querySelectorAll(".story-card").forEach((card) => {
      card.classList.toggle("active", card.dataset.storyId === activeId);
    });
  }

  function renderCarousel(trackElement, items) {
    if (!trackElement) return;
    trackElement.innerHTML = "";

    items.forEach((story) => {
      const displayTitle = formatShortTitle(story.title || story.shortCaption || "");
      const card = document.createElement("button");
      card.type = "button";
      card.dataset.storyId = story.id;
      card.className = `story-card ${currentStory && story.id === currentStory.id ? "active" : ""}`;
      card.setAttribute("aria-label", story.title || displayTitle || "Story");

      const thumbWrap = document.createElement("div");
      thumbWrap.className = "story-card-thumb";
      thumbWrap.style.position = "relative";

      const img = document.createElement("img");
      img.alt = displayTitle || "News story";
      img.loading = "lazy";
      thumbWrap.appendChild(img);
      applySmartImage(
        img,
        thumbWrap,
        story.thumbnailImg || story.image || story.posterImg,
        story.category
      );

      const caption = document.createElement("div");
      caption.className = "story-card-caption";
      caption.textContent = displayTitle;

      card.appendChild(thumbWrap);
      card.appendChild(caption);

      card.addEventListener("click", () => {
        closeDrawer();
        setActiveNav("home");
        loadStory(story, false, false);
        playElevenLabsStoryAudio(story, true);
      });

      trackElement.appendChild(card);
    });
  }

  function buildGenreSections() {
    if (!genreRowsContainer) return;
    genreRowsContainer.innerHTML = "";

    GENRES.forEach((genre) => {
      if (!selectedTopics.has(genre)) return;
      const items = storiesByGenre[genre] || [];
      if (!items.length) return;

      const trackId = `genre-track-${genre.toLowerCase()}`;
      const section = document.createElement("section");
      section.className = "row-related";
      section.setAttribute("aria-label", `${genre} Stories`);

      section.innerHTML = `
        <div class="related-header">
          <span class="related-title">${genre.toUpperCase()}</span>
          <button type="button" class="view-all-btn" data-scroll-target="${trackId}" aria-label="Scroll ${genre}">
            More
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </div>
        <div class="carousel-wrapper">
          <div class="carousel-track" id="${trackId}"></div>
          <button type="button" class="carousel-arrow-btn" data-scroll-target="${trackId}" aria-label="Scroll right on ${genre}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </div>
      `;

      genreRowsContainer.appendChild(section);
      const trackEl = section.querySelector(`#${trackId}`);
      renderCarousel(trackEl, items);
    });

    wireScrollButtons();
  }

  function renderAllCarousels() {
    renderCarousel(relatedCarouselTrack, relatedVideos.slice(0, MAX_RELATED_VIDEOS));
    buildGenreSections();
  }

  function loadStory(storyObj, autoStartEmbed = false, rebuildLists = true) {
    if (!storyObj) return;
    currentStory = storyObj;

    const posterHost = videoPosterImg ? videoPosterImg.parentElement : null;
    applySmartImage(
      videoPosterImg,
      posterHost,
      storyObj.posterImg || storyObj.image || storyObj.thumbnailImg,
      storyObj.category
    );
    if (videoHeadline) videoHeadline.textContent = storyObj.title || "";
    if (videoCategory) videoCategory.textContent = (storyObj.category || "NEWS").toUpperCase();
    if (videoTicker) videoTicker.textContent = storyObj.ticker || `${storyObj.category || "MY NEWS"}`;
    if (videoDuration) videoDuration.textContent = storyObj.duration || "0:45 / 1:00";
    if (storySourceLabel) {
      storySourceLabel.textContent = storyObj.audioUrl ? "ELEVENLABS READY" : "TAP FOR ON-DEMAND VOICE";
    }
    setAudioBadge(storyObj.audioUrl ? "TAP FOR VOICE" : "TAP IMAGE FOR VOICE", false);

    if (videoIframe && broadcastOverlay) {
      if (autoStartEmbed && storyObj.embedUrl) {
        videoIframe.src = storyObj.embedUrl;
        broadcastOverlay.classList.add("is-playing");
      } else {
        videoIframe.src = "";
        broadcastOverlay.classList.remove("is-playing");
      }
    }

    const ad = storyObj.associatedAd || {};
    if (adBrand) adBrand.textContent = ad.brand || "MY NEWS SPONSOR";
    if (adHeadline) adHeadline.textContent = ad.headline || "Featured Partner";
    if (adCta) adCta.textContent = ad.cta || "Learn More";
    if (adImage) {
      applySmartImage(adImage, adImage.parentElement, ad.imageUrl, storyObj.category);
    }
    if (adContainer) adContainer.href = ad.targetUrl || "#";

    if (rebuildLists) {
      renderAllCarousels();
    } else {
      highlightActiveCard();
    }
  }

  async function hydrateFromClearedFeed() {
    try {
      const res = await fetch(`./data/cleared_stories.json?t=${Date.now()}`, {
        cache: "no-store"
      });
      if (!res.ok) return;

      const repo = await res.json();
      const rawCleared = Array.isArray(repo.clearedFlat) ? repo.clearedFlat : [];
      const clearedList = rawCleared.filter(
        (item) => !item.status || item.status === "_cleared"
      );

      if (!clearedList.length) return;

      const mappedAll = clearedList.map((item, index) => {
        const genre = resolveGenre(item.category);
        const cleanImg = getCleanImageUrl(item.image);
        const shortTitle = formatShortTitle(item.title || "");

        return {
          id: item.id,
          status: item.status || "_cleared",
          veracityScore: item.veracityScore ?? item.accuracyScore,
          category: genre,
          title: item.title,
          summary: item.summary || "",
          script: item.script || item.summary || item.title || "",
          audioUrl: item.audioUrl || "",
          image: cleanImg,
          posterImg: cleanImg,
          thumbnailImg: cleanImg,
          shortCaption: shortTitle,
          ticker: `${genre.toUpperCase()} • VERIFIED`,
          duration: "0:45 / 1:00",
          embedUrl: "",
          associatedAd:
            (baseData.videos &&
              baseData.videos[index % Math.max(1, baseData.videos.length)]?.associatedAd) || {
              brand: "MY NEWS PARTNER",
              headline: "Sponsored Briefing",
              cta: "Explore",
              imageUrl: "",
              targetUrl: "#"
            }
        };
      });

      const prioritisedAll = prioritiseWithImages(mappedAll);
      relatedVideos = prioritisedAll.slice(0, MAX_RELATED_VIDEOS);

      GENRES.forEach((genre) => {
        const genreItems = prioritisedAll.filter((s) => s.category === genre);
        storiesByGenre[genre] = prioritiseWithImages(genreItems);
      });

      allStories = [...relatedVideos, ...prioritisedAll];
      const firstStory = relatedVideos[0] || prioritisedAll[0];
      if (firstStory) {
        loadStory(firstStory, false, true);
      }
    } catch {
      // Keep initial stories when JSON feed is unavailable
    }
  }

  function wireScrollButtons() {
    document.querySelectorAll("[data-scroll-target]").forEach((btn) => {
      if (btn.dataset.scrollBound === "true") return;
      btn.dataset.scrollBound = "true";
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.scrollTarget;
        const trackEl = document.getElementById(targetId);
        if (!trackEl) return;
        const step = trackEl.clientWidth;
        if (trackEl.scrollLeft + trackEl.clientWidth >= trackEl.scrollWidth - 5) {
          trackEl.scrollTo({ left: 0, behavior: "smooth" });
        } else {
          trackEl.scrollBy({ left: step, behavior: "smooth" });
        }
      });
    });
  }

  const posterHostEl = videoPosterImg ? videoPosterImg.parentElement : null;
  if (posterHostEl) {
    posterHostEl.addEventListener("click", (e) => {
      e.stopPropagation();
      playElevenLabsStoryAudio(currentStory, false);
    });
  }

  const btnPlayToggle = document.getElementById("btn-play-toggle");
  if (btnPlayToggle) {
    btnPlayToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      if (currentStory) {
        playElevenLabsStoryAudio(currentStory, false);
      } else if (currentStory && currentStory.embedUrl && videoIframe && broadcastOverlay) {
        stopVoiceAudio();
        videoIframe.src = currentStory.embedUrl;
        broadcastOverlay.classList.add("is-playing");
      }
    });
  }

  const btnMuteToggle = document.getElementById("btn-mute-toggle");
  if (btnMuteToggle) {
    btnMuteToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      voiceAudio.muted = !voiceAudio.muted;
    });
  }

  const btnExpandVideo = document.getElementById("btn-expand-video");
  if (btnExpandVideo) {
    const frameEl = document.querySelector(".video-square-frame");
    btnExpandVideo.addEventListener("click", (e) => {
      e.stopPropagation();
      if (frameEl && frameEl.requestFullscreen) {
        frameEl.requestFullscreen().catch(() => {});
      }
    });
  }

  function setActiveNav(viewName) {
    navButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
  }

  function closeDrawer() {
    if (!drawer) return;
    if (drawer.contains(document.activeElement) && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    drawer.inert = true;
  }

  function openDrawer(viewName) {
    if (!drawer || !drawerTitle || !drawerBody) return;
    setActiveNav(viewName);
    drawer.inert = false;
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");

    if (viewName === "personalise") {
      drawerTitle.textContent = "Personalise Genres";
      drawerBody.innerHTML = `
        <p style="font-size:0.84rem;color:#cbd5e1;">Toggle which genre rows appear on My News:</p>
        <div class="chip-grid" id="topic-chips">
          ${GENRES.map(
            (g) => `
            <button type="button" class="topic-chip ${selectedTopics.has(g) ? "selected" : ""}" data-topic="${g}">${g}</button>
          `
          ).join("")}
        </div>
        <button type="button" class="ui-btn-primary" id="btn-save-prefs">Apply Genres</button>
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
          buildGenreSections();
          closeDrawer();
          setActiveNav("home");
        });
      }
    } else if (viewName === "share") {
      const shareUrl = window.location.href;
      const activeTitle = currentStory ? currentStory.title : "My News";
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
        <input class="ui-input" type="search" id="search-input" placeholder="Search headlines, genres..." />
        <div id="search-results" style="display:flex;flex-direction:column;gap:8px;"></div>
      `;

      const searchInput = document.getElementById("search-input");
      const resultsBox = document.getElementById("search-results");
      requestAnimationFrame(() => searchInput?.focus());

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
              loadStory(chosen, false, false);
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
              <p style="font-size:0.8rem;color:#cbd5e1;margin-top:4px;">Active Genres: ${Array.from(selectedTopics).join(", ")}</p>
            </div>
          `;
        });
      }
    } else if (viewName === "menu") {
      drawerTitle.textContent = "News Genres";
      drawerBody.innerHTML = GENRES.map(
        (genre) => `
        <button type="button" class="share-btn" style="text-align:left;" data-menu-genre="${genre}">${genre}</button>
      `
      ).join("");
      drawerBody.querySelectorAll("[data-menu-genre]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const genre = btn.dataset.menuGenre;
          const match =
            (storiesByGenre[genre] && storiesByGenre[genre][0]) ||
            allStories.find((s) => s.category === genre);
          if (match) {
            loadStory(match, false, false);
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
      if (currentStory) {
        loadStory(currentStory, false, false);
      }
    });
  }

  loadStory(currentStory, false, true);
  await hydrateFromClearedFeed();
});
