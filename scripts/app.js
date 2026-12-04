// 1. Connect HTML elements and give a file path a name.
const loadButton = document.querySelector("#load-data");
const status = document.querySelector("#status");
const observations = document.querySelector("#observations");
// fetch resolves this path relative to the HTML page, not to this scripts folder.
const dataUrl = "data/places.geojson";

// 2. A function can take an input (feature) and return a value (our description).
// properties is an object. The dot reads one of its named fields.
function describeFeature(feature) {
  const properties = feature.properties;
  return properties.place + ": " + properties.description +
    " Rating: " + properties.rating + "/5 stars.";
}

// Leaflet calls this function once per feature, supplying two arguments.
function addPopup(feature, layer) {
  const popup = document.createElement("p");
  // The same safe text pattern as Lab 03; data is not interpreted as HTML.
  popup.textContent = describeFeature(feature);
  layer.bindPopup(popup);
}

// 3. Support checks for this lab's point-only file. Keep these while experimenting.
// Invalid input throws an error before we replace the existing observations.
function checkData(data) {
  if (!data || data.type !== "FeatureCollection" || !Array.isArray(data.features)) {
    throw new Error("Expected a GeoJSON FeatureCollection with a features array.");
  }
  data.features.forEach(function (feature) {
    if (!feature || feature.type !== "Feature" || !feature.geometry || feature.geometry.type !== "Point") {
      throw new Error("This lab expects Point Features.");
    }
    const coordinates = feature.geometry.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length !== 2 ||
        !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1]) ||
        Math.abs(coordinates[0]) > 180 || Math.abs(coordinates[1]) > 90) {
      throw new Error("Use two numbers in [longitude, latitude] order, within valid degree ranges.");
    }
    
const properties = feature.properties;

if (!properties ||
    typeof properties.place !== "string" ||
    typeof properties.description !== "string" ||
    typeof properties.rating !== "number" ||
    !Number.isInteger(properties.rating) ||
    properties.rating < 1 ||
    properties.rating > 5) {

  throw new Error("Each point needs a place, description and rating (1-5).");
}

  });
}

// 4. The basemap setup is reused from Lab 03. L is supplied by Leaflet.
if (typeof L === "undefined") {
  status.textContent = "Leaflet did not load. Check your connection and script links, then reload.";
} else {
  const map = L.map("map").setView([47.0707, 15.4395], 14);

  // MAP SCALE BAR
  L.control.scale({
    position: "bottomleft",
    metric: true,
    imperial: false,
    maxWidth: 150
  }).addTo(map);

  const basemap = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  basemap.on("tileerror", function () {
    document.querySelector("#basemap-status").textContent = "Some basemap images did not load. The local observations can still be loaded.";
  });

  // let allows reassignment: we will replace the loaded layer after another click.
  let placesLayer = null;

  // INTERACTIVE LEGEND
  const legend = L.control({ position: "bottomright" });

  legend.onAdd = function () {
    const div = L.DomUtil.create("div", "map-legend");


  div.innerHTML = `
  <strong>Legend</strong>

  <label>
    <input type="checkbox" id="toggle-stations" checked>
    <span style="color: #287b54;">●</span>
    Existing Repair Stations
  </label>

  <label>
    <input type="checkbox" id="toggle-suggestions" checked>
    <span style="color: #e58a24;">●</span>
    Suggested New Stations
  </label>
  `;


    // Prevent clicks on the legend from affecting the map
    L.DomEvent.disableClickPropagation(div);

    return div;
  };

  legend.addTo(map);

  document.querySelector("#toggle-stations")
    .addEventListener("change", function () {

      if (!placesLayer) return;

      if (this.checked) {
        placesLayer.addTo(map);
      } else {
        map.removeLayer(placesLayer);
      }

    });


document.querySelector("#toggle-suggestions")
  .addEventListener("change", function () {

    if (this.checked) {
      suggestedLayer.addTo(map);
    } else {
      map.removeLayer(suggestedLayer);
    }

  });


  // =========================================
  // USER SUGGESTIONS - NEW REPAIR STATIONS
  // =========================================

  // Separate layer for proposed stations
  const suggestedLayer = L.layerGroup().addTo(map);

  // Browser storage key
  const suggestionStorageKey = "grazRepairSuggestions";

  // Load suggestions from localStorage
  let suggestions = [];

  try {
    const saved = JSON.parse(
      localStorage.getItem(suggestionStorageKey) || "[]"
    );

    if (Array.isArray(saved)) {
      suggestions = saved.filter(item =>
        item &&
        typeof item.name === "string" &&
        typeof item.description === "string" &&
        Number.isFinite(item.lat) &&
        Number.isFinite(item.lng)
      );
    }
  } catch (error) {
    console.error("Could not load suggestions:", error);
  }

  // Selected search result
  let selectedSuggestion = null;


  // =========================================
  // DRAW SUGGESTED STATIONS
  // =========================================

  function drawSuggestions() {

    suggestedLayer.clearLayers();

    suggestions.forEach(function (suggestion) {

      // Orange circle
      const marker = L.circleMarker(
        [suggestion.lat, suggestion.lng],
        {
          radius: 9,
          color: "#9b4d00",
          fillColor: "#e58a24",
          fillOpacity: 0.9,
          weight: 2
        }
      );

      // Popup content
      const popup = document.createElement("div");

      const title = document.createElement("strong");
      title.textContent = "Suggested New Repair Station";

      const place = document.createElement("p");
      place.textContent = "Place: " + suggestion.name;

      const description = document.createElement("p");
      description.textContent =
        "Reason: " + suggestion.description;

      popup.append(title, place, description);

      marker.bindPopup(popup);

      marker.addTo(suggestedLayer);

    });

  }

  // Display previously saved suggestions
  drawSuggestions();


// =========================================
// DELETE ALL SUGGESTED REPAIR STATIONS
// =========================================

document.querySelector("#delete-suggestions")
  .addEventListener("click", function () {

    // Ask the user for confirmation
    const confirmed = confirm(
      "Are you sure you want to delete all suggested repair stations?"
    );

    if (!confirmed) {
      return;
    }

    // Empty the suggestions array
    suggestions.length = 0;

    // Remove saved suggestions from browser storage
    localStorage.removeItem(suggestionStorageKey);

    // Remove orange markers from the map
    drawSuggestions();

    // Display confirmation message
    document.querySelector("#suggest-status").textContent =
      "All suggested repair stations have been deleted.";

  });



  // =========================================
  // GET HTML ELEMENTS
  // =========================================

  const suggestForm =
    document.querySelector("#suggest-form");

  const placeInput =
    document.querySelector("#suggest-place");

  const searchResults =
    document.querySelector("#search-results");

  const searchStatus =
    document.querySelector("#search-status");

  const suggestDetails =
    document.querySelector("#suggest-details");

  const selectedPlaceName =
    document.querySelector("#selected-place-name");

  const addSuggestionButton =
    document.querySelector("#add-suggestion");

  const suggestStatus =
    document.querySelector("#suggest-status");

  const descriptionInput =
    document.querySelector("#suggest-description");


  // If the typed name changes, a new search is needed
  placeInput.addEventListener("input", function () {
    selectedSuggestion = null;
    suggestDetails.hidden = true;
    searchResults.replaceChildren();
  });


  // =========================================
  // SEARCH FOR A LOCATION
  // =========================================

  suggestForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const query = placeInput.value.trim();

    if (!query) return;

    selectedSuggestion = null;
    suggestDetails.hidden = true;
    searchResults.replaceChildren();

    searchStatus.textContent = "Searching for location...";

    const searchButton =
      document.querySelector("#search-place");

    searchButton.disabled = true;

    // Photon geocoding API
    const params = new URLSearchParams({
      q: query,
      lat: "47.0707",
      lon: "15.4395",
      limit: "10"
    });

    try {

      const response = await fetch(
        "https://photon.komoot.io/api/?" + params.toString()
      );

      if (!response.ok) {
        throw new Error("Location search failed.");
      }

      const data = await response.json();

      // Keep results within greater Graz
      const results = (data.features || []).filter(
        function (feature) {

          const coordinates =
            feature.geometry?.coordinates;

          if (!Array.isArray(coordinates)) return false;

          const lng = coordinates[0];
          const lat = coordinates[1];

          return Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            lat >= 46.98 &&
            lat <= 47.16 &&
            lng >= 15.28 &&
            lng <= 15.62;
        }
      );

      if (results.length === 0) {

        searchStatus.textContent =
          "No results found near Graz. Try another name.";

        return;
      }

      searchStatus.textContent =
        "Select the correct location from the results:";

      // Show each result as a button
      results.forEach(function (feature) {

        const [lng, lat] =
          feature.geometry.coordinates;

        const properties = feature.properties || {};

        const name = [
          properties.name,
          properties.street,
          properties.housenumber,
          properties.postcode,
          properties.city || properties.locality
        ].filter(Boolean).join(", ") ||
          lat.toFixed(5) + ", " + lng.toFixed(5);

        const button = document.createElement("button");

        button.type = "button";
        button.textContent = name;

        button.addEventListener("click", function () {

          // Store selected location
          selectedSuggestion = {
            name: name,
            lat: lat,
            lng: lng
          };

          // Zoom to the selected place
          map.setView([lat, lng], 16);

          // Display selected location
          selectedPlaceName.textContent =
            "Selected: " + name;

          suggestDetails.hidden = false;

          searchResults.replaceChildren();

          searchStatus.textContent =
            "Location selected. Add your explanation below.";

        });

        searchResults.appendChild(button);

      });

    } catch (error) {

      searchStatus.textContent =
        "Could not search for the location. Please try again.";

      console.error(error);

    } finally {

      searchButton.disabled = false;

    }

  });


  // =========================================
  // ADD SUGGESTED REPAIR STATION
  // =========================================

  addSuggestionButton.addEventListener("click", function () {

    if (!selectedSuggestion) {

      suggestStatus.textContent =
        "Please select a location first.";

      return;
    }

    const description = descriptionInput.value.trim();

    if (!description) {

      suggestStatus.textContent =
        "Please explain why a repair station is needed.";

      return;
    }

    // Create suggestion
    const newSuggestion = {

      name: selectedSuggestion.name,

      lat: selectedSuggestion.lat,

      lng: selectedSuggestion.lng,

      description: description

    };

    // Add to array
    suggestions.push(newSuggestion);

    // Save to browser
    try {

      localStorage.setItem(
        suggestionStorageKey,
        JSON.stringify(suggestions)
      );

    } catch (error) {

      console.warn("Could not save suggestion:", error);

    }

    // Update the map
    drawSuggestions();

    // Display new station and its popup
    map.setView(
      [newSuggestion.lat, newSuggestion.lng],
      16
    );

    // Show confirmation
    suggestStatus.textContent =
      "Your suggested repair station has been added!";

    // Reset the form
    suggestForm.reset();
    descriptionInput.value = "";
    suggestDetails.hidden = true;
    selectedSuggestion = null;
    searchStatus.textContent = "";

  });

  // 5. async allows await. Waiting for the file does not freeze the whole page.
  async function loadPlaces() {
    loadButton.disabled = true;
    status.textContent = "Loading " + dataUrl + "...";
    try {
      const response = await fetch(dataUrl);
      // A completed request can still be HTTP 404. Check before reading the body.
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();
      checkData(data);
      console.log("Loaded GeoJSON:", data);

      // Leaflet reads GeoJSON's [longitude, latitude] order for us. Do not reverse it.
      const nextLayer = L.geoJSON(data, {
        // Give keyboard users a meaningful marker name. latlng is supplied by Leaflet.
        pointToLayer: function (feature, latlng) {
          return L.marker(latlng, { alt: feature.properties.place });
        },
        // Pass the function name here. Leaflet calls it for each feature later.
        onEachFeature: addPopup
      });

      // Replace the previous layer so repeated clicks do not accumulate markers.
      if (placesLayer) map.removeLayer(placesLayer);
     
      placesLayer = nextLayer;

      if (document.querySelector("#toggle-stations").checked) {
       placesLayer.addTo(map);
      }

      observations.replaceChildren();
      // forEach runs this function once for each item in the features array.
      data.features.forEach(function (feature) {
        const item = document.createElement("li");
        item.textContent = describeFeature(feature);
        observations.append(item);
      });
      // Empty data has no extent to fit. A valid empty collection can still load.
      if (data.features.length > 0) {
        map.fitBounds(placesLayer.getBounds(), { padding: [30, 30], maxZoom: 17 });
      }
      status.textContent = data.features.length + " Bike Service stations loaded. Open a marker or read the list below for further information and ratings.";
    } catch (error) {
      status.textContent = "Could not load observations: " + error.message;
      console.error(error);
    } finally {
      // Runs after success or failure, so the visitor can try again.
      loadButton.disabled = false;
    }
  }

  // 6. Register the event. loadPlaces is a function reference, not loadPlaces().
  loadButton.disabled = false;
  loadButton.addEventListener("click", loadPlaces);
}
