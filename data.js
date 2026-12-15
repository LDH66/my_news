/**
 * data.js
 * Structured placeholder data for NEWS SITE.
 * Future TBA programming can overwrite or fetch into `window.NEWS_DATA`.
 */
window.NEWS_DATA = {
  defaultVideoId: "climate-summit",
  topics: [
    "Breaking News",
    "World Politics",
    "Economy & Markets",
    "AI & Tech",
    "Climate & Energy",
    "Science"
  ],
  videos: [
    {
      id: "climate-summit",
      title: "Breaking: Global Climate Summit Reaches Historic Agreement",
      category: "MORE ECONOMY NEWS",
      ticker: "Tech Stocks Surge",
      duration: "0:24 / 2:15",
      // Default square/responsive embed URL (TBA dynamic programming hook)
      embedUrl: "https://www.youtube.com/embed/aqz-KE-bpKQ?autoplay=1&mute=1&rel=0",
      posterImg: "https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1080&q=80",
      thumbnailImg: "https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=400&q=80",
      shortCaption: "Climate Summit: Historic Deal",
      associatedAd: {
        brand: "TECHNOVATE",
        headline: "Laptops",
        cta: "Shop Now",
        imageUrl: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=400&q=80",
        targetUrl: "#technovate-laptops"
      }
    },
    {
      id: "market-update",
      title: "Market Update: Global Tech & Energy Stocks Rally in Late Trading",
      category: "MARKETS LIVE",
      ticker: "FTSE & S&P Hit Session Highs",
      duration: "1:10 / 3:05",
      embedUrl: "https://www.youtube.com/embed/ysz5S6PUM-U?autoplay=1&mute=1&rel=0",
      posterImg: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1080&q=80",
      thumbnailImg: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=400&q=80",
      shortCaption: "Market Update: Stocks Rise",
      associatedAd: {
        brand: "APEX WEALTH",
        headline: "Zero-Fee Trading",
        cta: "Open Account",
        imageUrl: "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=400&q=80",
        targetUrl: "#apex-wealth"
      }
    },
    {
      id: "eu-summit",
      title: "EU Leaders Summit: Key Decisions on Cross-Border Trade & Energy",
      category: "WORLD POLITICS",
      ticker: "Brussels Press Briefing Live",
      duration: "0:48 / 4:20",
      embedUrl: "https://www.youtube.com/embed/jNQXAC9IVRw?autoplay=1&mute=1&rel=0",
      posterImg: "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1080&q=80",
      thumbnailImg: "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=400&q=80",
      shortCaption: "EU Leaders Summit: Key Decisions",
      associatedAd: {
        brand: "EUROSTAR PRO",
        headline: "Business Rail",
        cta: "Book Seats",
        imageUrl: "https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=400&q=80",
        targetUrl: "#eurostar-pro"
      }
    },
    {
      id: "ai-innovations",
      title: "Tech Innovations: Next-Gen AI Chips Redefine Edge Computing",
      category: "TECH & AI",
      ticker: "Silicon Valley Keynote Highlights",
      duration: "1:45 / 2:50",
      embedUrl: "https://www.youtube.com/embed/aqz-KE-bpKQ?autoplay=1&mute=1&rel=0",
      posterImg: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1080&q=80",
      thumbnailImg: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=400&q=80",
      shortCaption: "Tech Innovations 2026",
      associatedAd: {
        brand: "CLOUDCORE AI",
        headline: "Enterprise GPU",
        cta: "Deploy Free",
        imageUrl: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=400&q=80",
        targetUrl: "#cloudcore-ai"
      }
    }
  ]
};