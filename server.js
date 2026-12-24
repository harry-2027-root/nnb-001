const state = {
  data: null,
  imageManifest: {},
  filters: { location: "", area: "", keyword: "" },
  favorites: new Set(),
};

const elements = {
  form: document.querySelector("#searchForm"),
  location: document.querySelector("#location"),
  area: document.querySelector("#area"),
  keyword: document.querySelector("#keyword"),
  destinationGrid: document.querySelector("#destinationGrid"),
  listingGrid: document.querySelector("#listingGrid"),
  resultsTitle: document.querySelector("#resultsTitle"),
  activeFilter: document.querySelector("#activeFilter"),
  clearFilters: document.querySelector("#clearFilters"),
  emptyState: document.querySelector("#emptyState"),
  emptyClear: document.querySelector("#emptyClear"),
};

const images = [
  "images/airbnb1.jpeg",
  "images/airbnb2.jpeg",
  "images/Airbnb3.jpeg",
  "images/airbnb4.jpeg",
  "images/Airbnb5.jpeg",
  "images/Airbnb6.jpeg",
  "images/Airbnb7.jpeg",
];

async function initialize() {
  try {
    const [dataResponse, manifestResponse] = await Promise.all([
      fetch("data.json"),
      fetch("images/manifest.json"),
    ]);
    if (!dataResponse.ok) throw new Error("Could not load the listing data.");
    state.data = await dataResponse.json();
    if (manifestResponse.ok) state.imageManifest = await manifestResponse.json();
    await loadImageManifestFromGitHub();
    expandLocationsWithRandomListings();
    populateLocations();
    renderDestinations();
    renderListings();
  } catch (error) {
    elements.listingGrid.innerHTML = `<p class="empty-state">We couldn't load the stays. Please refresh the page.</p>`;
    console.error(error);
  }

  document.querySelector("#year").textContent = new Date().getFullYear();
}

function expandLocationsWithRandomListings() {
  const editionNames = ["Garden Edition", "City Edition", "Weekend Edition", "Select Stay", "Preferred Choice"];

  state.data.locations.forEach((location) => {
    const seed = [...location.name].reduce((sum, character) => sum + character.charCodeAt(0), 0);
    const random = (offset) => {
      const value = Math.sin(seed + offset * 91.17) * 10000;
      return value - Math.floor(value);
    };
    const total = 6 + Math.floor(random(1) * 4);
    const expanded = location.listings.map((listing) => ({ ...listing }));

    while (expanded.length < total) {
      const sourceIndex = Math.floor(random(expanded.length + 17) * location.listings.length);
      const source = location.listings[sourceIndex];
      const editionIndex = (expanded.length - location.listings.length) % editionNames.length;
      const copyNumber = Math.floor(expanded.length / location.listings.length);
      const suffix = copyNumber > 1 ? ` ${editionNames[(editionIndex + copyNumber) % editionNames.length]}` : ` ${editionNames[editionIndex]}`;

      expanded.push({
        ...source,
        title: `${source.title} — ${suffix.trim()}`,
      });
    }

    for (let index = expanded.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random(index + 31) * (index + 1));
      [expanded[index], expanded[swapIndex]] = [expanded[swapIndex], expanded[index]];
    }
    location.listings = expanded;
  });
}

async function loadImageManifestFromGitHub() {
  try {
    const rootResponse = await fetch("https://api.github.com/repos/harry-2027-root/nnb-001/contents/images");
    if (!rootResponse.ok) return;

    const folders = (await rootResponse.json()).filter((item) => item.type === "dir");
    const manifestEntries = await Promise.all(folders.map(async (folder) => {
      const folderResponse = await fetch(folder.url);
      if (!folderResponse.ok) return [folder.name, []];
      const files = await folderResponse.json();
      const images = files
        .filter((file) => file.type === "file" && /\.(avif|webp|jpe?g|png|gif)$/i.test(file.name))
        .map((file) => `${folder.name}/${file.name}`);
      return [folder.name, images];
    }));

    const discoveredManifest = Object.fromEntries(manifestEntries);
    if (Object.values(discoveredManifest).some((images) => images.length)) {
      state.imageManifest = discoveredManifest;
    }
  } catch (error) {
    console.warn("Could not discover image folders through GitHub; using the local manifest.", error);
  }
}

function populateLocations() {
  state.data.locations.forEach((location) => {
    const option = document.createElement("option");
    option.value = location.name;
    option.textContent = location.name;
    elements.location.append(option);
  });
}

function renderDestinations() {
  elements.destinationGrid.innerHTML = state.data.locations.map((location, index) => `
    <button class="destination-card" data-location="${location.name}" aria-label="Browse BnBs in ${location.name}">
      <img src="${images[index % images.length]}" alt="" loading="lazy">
      <div>
        <h3>${location.name}</h3>
        <span>${location.listings.length} handpicked stays</span>
      </div>
    </button>
  `).join("");

  elements.destinationGrid.addEventListener("click", (event) => {
    const card = event.target.closest("[data-location]");
    if (!card) return;
    setLocation(card.dataset.location);
    document.querySelector("#stays").scrollIntoView({ behavior: "smooth" });
  });
}

function setLocation(locationName) {
  state.filters.location = locationName;
  state.filters.area = "";
  elements.location.value = locationName;
  updateAreaOptions();
  renderListings();
}

function updateAreaOptions() {
  const location = state.data.locations.find((item) => item.name === state.filters.location);
  elements.area.innerHTML = '<option value="">Any area</option>';
  elements.area.disabled = !location;

  if (!location) return;
  location.areas.forEach((area) => {
    const option = document.createElement("option");
    option.value = area;
    option.textContent = area;
    elements.area.append(option);
  });
}

function getFilteredListings() {
  const keyword = state.filters.keyword.toLowerCase().trim();
  return state.data.locations.flatMap((location) =>
    location.listings.map((listing) => ({ ...listing, location: location.name }))
  ).filter((listing) => {
    const matchesLocation = !state.filters.location || listing.location === state.filters.location;
    const matchesArea = !state.filters.area || listing.area === state.filters.area;
    const searchableText = `${listing.title} ${listing.area} ${listing.location} ${listing.description} ${listing.type}`.toLowerCase();
    return matchesLocation && matchesArea && (!keyword || searchableText.includes(keyword));
  });
}

function getListingImages(listing) {
  const folderImages = listing.imageFolder ? state.imageManifest[listing.imageFolder] : null;
  if (folderImages?.length) {
    return folderImages.map((path) => `images/${path}`);
  }
  return [listing.image];
}

function renderListingCarousel(listing, index) {
  const images = getListingImages(listing);
  if (images.length === 1) {
    return `<img src="${images[0]}" alt="${listing.title} in ${listing.area}" loading="${index < 3 ? "eager" : "lazy"}">`;
  }

  const slides = images.map((image, slideIndex) => `
    <div class="carousel-slide">
      <img src="${image}" alt="${listing.title} image ${slideIndex + 1} of ${images.length}" loading="${slideIndex === 0 && index < 3 ? "eager" : "lazy"}">
    </div>
  `).join("");
  const dots = images.map((_, slideIndex) => `
    <button class="carousel-dot${slideIndex === 0 ? " active" : ""}" type="button" data-carousel-dot="${slideIndex}" aria-label="View image ${slideIndex + 1}"></button>
  `).join("");

  return `
    <div class="listing-carousel" data-carousel>
      <div class="carousel-track">${slides}</div>
      <button class="carousel-control carousel-prev" type="button" data-carousel-prev aria-label="Previous image">‹</button>
      <button class="carousel-control carousel-next" type="button" data-carousel-next aria-label="Next image">›</button>
      <div class="carousel-dots">${dots}</div>
    </div>
  `;
}

function renderListings() {
  const listings = getFilteredListings();
  elements.listingGrid.innerHTML = listings.map((listing, index) => {
    const christmasPrice = getChristmasTwoNightPrice(listing);
    const message = encodeURIComponent(`Hello BnB Spot Kenya, I'd like to book "${listing.title}" in ${listing.area}, ${listing.location} for 2 nights at the Christmas offer of KES ${christmasPrice.toLocaleString()}.`);
    return `
    <article class="listing-card">
      <div class="listing-image">
        ${renderListingCarousel(listing, index)}
        <span class="listing-badge">${listing.type}</span>
        <button class="listing-favorite" data-favorite="${listing.title}" aria-label="Save ${listing.title}" aria-pressed="${state.favorites.has(listing.title)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg>
        </button>
      </div>
      <div class="listing-content">
        <div class="listing-location">
          <span>${listing.location} · ${listing.area}</span>
          <span class="rating"><span>★</span> ${listing.rating}</span>
        </div>
        <h3>${listing.title}</h3>
        <p>${listing.description}</p>
        <div class="listing-meta">
          <span>${listing.guests} guests · ${listing.bedrooms} bedroom${listing.bedrooms === 1 ? "" : "s"}</span>
          <strong>KES ${christmasPrice.toLocaleString()} <small>/ 2 nights</small></strong>
        </div>
        <a class="book-button" href="https://wa.me/254183824082?text=${message}" target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a9.8 9.8 0 0 0-8.4 14.9L2 22l5.3-1.5A9.9 9.9 0 1 0 12 2Zm5.1 14.1c-.2.6-1.3 1.2-1.8 1.3-.5.1-1.1.2-3.5-.7-2.9-1.1-4.8-4.2-4.9-4.4-.1-.2-1.2-1.6-1.2-3s.7-2.1.9-2.4c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.7 1.7c.1.2.1.4 0 .6l-.3.5c-.1.2-.3.4-.1.7.2.3.8 1.3 1.7 2.1 1.2 1.1 2.2 1.4 2.5 1.6.3.1.5.1.7-.1l.9-1c.2-.2.4-.2.7-.1l1.6.8c.3.1.5.2.6.3.1.1.1.7-.1 1.3Z"/></svg>
          Book on WhatsApp
        </a>
      </div>
    </article>
  `;
  }).join("");

  const hasFilters = Boolean(state.filters.location || state.filters.area || state.filters.keyword);
  elements.clearFilters.hidden = !hasFilters;
  elements.emptyState.hidden = listings.length > 0;
  elements.listingGrid.hidden = listings.length === 0;
  elements.resultsTitle.innerHTML = hasFilters ? `Stays in <em>${state.filters.location || "Kenya"}</em>` : "Homes worth <em>discovering</em>";

  const filterParts = [];
  if (state.filters.location) filterParts.push(state.filters.location);
  if (state.filters.area) filterParts.push(state.filters.area);
  if (state.filters.keyword) filterParts.push(`“${state.filters.keyword}”`);
  elements.activeFilter.hidden = !hasFilters;
  elements.activeFilter.innerHTML = hasFilters
    ? `Showing <strong>${listings.length}</strong> stay${listings.length === 1 ? "" : "s"} for ${filterParts.join(" · ")}`
    : "";
}

function getChristmasTwoNightPrice(listing) {
  if (listing.type.toLowerCase() === "studio") return 3000;

  const pricesByBedrooms = { 1: 3500, 2: 4000, 3: 5000 };
  return pricesByBedrooms[listing.bedrooms] || 5000;
}

function clearFilters() {
  state.filters = { location: "", area: "", keyword: "" };
  elements.location.value = "";
  elements.area.value = "";
  elements.keyword.value = "";
  updateAreaOptions();
  renderListings();
}

elements.location.addEventListener("change", () => {
  state.filters.location = elements.location.value;
  state.filters.area = "";
  updateAreaOptions();
});

elements.area.addEventListener("change", () => {
  state.filters.area = elements.area.value;
});

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  state.filters.keyword = elements.keyword.value;
  renderListings();
  document.querySelector("#stays").scrollIntoView({ behavior: "smooth" });
});

elements.clearFilters.addEventListener("click", clearFilters);
elements.emptyClear.addEventListener("click", clearFilters);
elements.listingGrid.addEventListener("click", (event) => {
  const carouselButton = event.target.closest("[data-carousel-prev], [data-carousel-next], [data-carousel-dot]");
  if (carouselButton) {
    const carousel = carouselButton.closest("[data-carousel]");
    const track = carousel.querySelector(".carousel-track");
    const dots = [...carousel.querySelectorAll("[data-carousel-dot]")];
    const currentDot = carousel.querySelector(".carousel-dot.active");
    const current = dots.indexOf(currentDot);
    let next = current;

    if (carouselButton.hasAttribute("data-carousel-prev")) next = (current - 1 + dots.length) % dots.length;
    if (carouselButton.hasAttribute("data-carousel-next")) next = (current + 1) % dots.length;
    if (carouselButton.hasAttribute("data-carousel-dot")) next = Number(carouselButton.dataset.carouselDot);

    track.style.transform = `translateX(-${next * 100}%)`;
    dots.forEach((dot, dotIndex) => dot.classList.toggle("active", dotIndex === next));
    return;
  }

  const button = event.target.closest("[data-favorite]");
  if (!button) return;

  const title = button.dataset.favorite;
  const isFavorite = state.favorites.has(title);
  if (isFavorite) {
    state.favorites.delete(title);
  } else {
    state.favorites.add(title);
  }

  const saved = !isFavorite;
  button.setAttribute("aria-pressed", String(saved));
  button.setAttribute("aria-label", `${saved ? "Remove" : "Save"} ${title}`);
});

initialize();
