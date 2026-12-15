const state = {
  data: null,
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
    const response = await fetch("data.json");
    if (!response.ok) throw new Error("Could not load the listing data.");
    state.data = await response.json();
    populateLocations();
    renderDestinations();
    renderListings();
  } catch (error) {
    elements.listingGrid.innerHTML = `<p class="empty-state">We couldn't load the stays. Please refresh the page.</p>`;
    console.error(error);
  }

  document.querySelector("#year").textContent = new Date().getFullYear();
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

function renderListings() {
  const listings = getFilteredListings();
  elements.listingGrid.innerHTML = listings.map((listing, index) => {
    const message = encodeURIComponent(`Hello BnB Spot Kenya, I'd like to book "${listing.title}" in ${listing.area}, ${listing.location}.`);
    return `
    <article class="listing-card">
      <div class="listing-image">
        <img src="${listing.image}" alt="${listing.title} in ${listing.area}" loading="${index < 3 ? "eager" : "lazy"}">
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
          <strong>KES ${listing.price.toLocaleString()} <small>/ night</small></strong>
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
