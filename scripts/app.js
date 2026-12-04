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

// =========================================
// DISTRICT BUDGET DATA
// =========================================

const districtBudgets = {

    1: 8382,   // Innere Stadt
    2: 13754,   // St. Leonhard
    3: 143,   // Geidorf
    4: 58,   // Lend
    5: 784,   // Gries
    6: 2217,   // Jakomini
    7: 77382,   // Liebenau
    8: 10430,   // St. Peter
    9: 28188,   // Waltendorf
    10: 14628,  // Ries
    11: 15784,  // Mariatrost
    12: 21194,  // Andritz
    13: 24439,  // Gösting
    14: 6314,  // Eggenberg
    15: 31247,  // Wetzelsdorf
    16: 29932,  // Straßgang
    17: 30921   // Puntigam

};

// =========================================
// CREATE DISTRICT BUDGET MAP
// =========================================

const budgetMap = L.map("budget-map")
    .setView([47.0707, 15.4395], 12);

// Add OpenStreetMap basemap

L.tileLayer(
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        maxZoom: 19,
        attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }
).addTo(budgetMap);

// Add scale bar

L.control.scale({
    position: "bottomleft",
    metric: true,
    imperial: false,
    maxWidth: 150
}).addTo(budgetMap);

// =========================================
// DISTRICT BUDGET COLORS
// =========================================

function getBudgetColor(budget) {

    if (budget == null) return "#cccccc";

    return budget > 20000 ? "#08519c" :
           budget > 10000 ? "#3182bd" :
           budget > 5000 ? "#6baed6" :
           budget > 1000  ? "#bdd7e7" :
                             "#eff3ff";
}

function districtStyle(feature) {

    const districtNumber =
        feature.properties.BEZIRKS_NR;

    const budget = districtBudgets[districtNumber];

    return {
        fillColor: getBudgetColor(budget),
        color: "#455a64",
        weight: 1.5,
        opacity: 1,
        fillOpacity: 0.65
    };
}

// =========================================
// DISTRICT HOVER INFORMATION
// =========================================

let districtLayer;

function onEachDistrict(feature, layer) {

    const districtNumber =
        feature.properties.BEZIRKS_NR;

    const districtName =
        feature.properties.BEZIRKS_NAME;

    const budget =
        districtBudgets[districtNumber];

    // Format the budget as a euro amount

    const formattedBudget = budget == null
        ? "No data available"
        : new Intl.NumberFormat("de-AT", {
            style: "currency",
            currency: "EUR",
            maximumFractionDigits: 2
        }).format(budget);

    // Display information when hovering

    layer.bindTooltip(
        `<strong>${districtNumber}. ${districtName}</strong>
         <br>Accumulated district budget:
         <br>${formattedBudget}`,
        {
            sticky: true,
            direction: "top",
            className: "budget-tooltip"
        }
    );

    // Highlight the district when hovering

    layer.on("mouseover", function () {

        layer.setStyle({
            weight: 3,
            color: "#174b39",
            fillOpacity: 0.85
        });

    });

    // Restore the original appearance

    layer.on("mouseout", function () {

        districtLayer.resetStyle(layer);

    });

    // Also allow users to click or tap a district

    layer.bindPopup(
        `<strong>${districtNumber}. ${districtName}</strong>
         <br>Accumulated district budget:
         <br>${formattedBudget}`
    );
}

// =========================================
// LOAD DISTRICT BOUNDARIES
// =========================================

async function loadDistricts() {

    const response = await fetch(
        "data/graz-districts.geojson"
    );

    if (!response.ok) {
        throw new Error("Could not load district boundaries.");
    }

    const data = await response.json();

    // Check the dataset

    if (data.type !== "FeatureCollection") {
        throw new Error("Invalid district GeoJSON file.");
    }

    // Create the district polygons

    districtLayer = L.geoJSON(data, {

        style: districtStyle,

        onEachFeature: onEachDistrict

    }).addTo(budgetMap);

    // Zoom to the boundaries of Graz

    budgetMap.fitBounds(
        districtLayer.getBounds(),
        {
            padding: [20, 20]
        }
    );
}

// =========================================
// REPAIR STATIONS ON THE BUDGET MAP
// =========================================

let budgetStationsLayer;

async function loadBudgetStations() {

    const response = await fetch(dataUrl);

    if (!response.ok) {
        throw new Error("Could not load repair stations.");
    }

    const data = await response.json();

    checkData(data);

    // Create a separate pane above district polygons

    budgetMap.createPane("budgetStations");

    budgetMap.getPane("budgetStations")
        .style.zIndex = 450;

    // Create repair station markers

    budgetStationsLayer = L.geoJSON(data, {

        pointToLayer: function (feature, latlng) {

            return L.circleMarker(latlng, {
                pane: "budgetStations",
                radius: 6,
                color: "#174b39",
                fillColor: "#287b54",
                fillOpacity: 1,
                weight: 2
            });

        },

        onEachFeature: addPopup

    }).addTo(budgetMap);

    return data.features.length;
}

// =========================================
// BUDGET MAP LEGEND
// =========================================

const budgetLegend = L.control({
    position: "bottomright"
});

budgetLegend.onAdd = function () {

    const div = L.DomUtil.create(
        "div",
        "budget-legend"
    );

    div.innerHTML = `
        <strong>District Budget</strong>

        <div>
            <i style="background:#eff3ff"></i>
            €1,000 or less
        </div>

        <div>
            <i style="background:#bdd7e7"></i>
            €1,001 – €5,000
        </div>

        <div>
            <i style="background:#6baed6"></i>
            €5,001 – €10,000
        </div>

        <div>
            <i style="background:#3182bd"></i>
            €10,001 – €20,000
        </div>

        <div>
            <i style="background:#08519c"></i>
            More than €20,000
        </div>

        <div>
            <i style="background:#cccccc"></i>
            No data available
        </div>

        <hr>

        <div>
            <span style="color:#287b54;">●</span>
            Existing Repair Stations
        </div>
    `;

    L.DomEvent.disableClickPropagation(div);

    return div;
};

budgetLegend.addTo(budgetMap);

// =========================================
// INITIALIZE THE BUDGET MAP
// =========================================

async function initializeBudgetMap() {

    const budgetStatus =
        document.querySelector("#budget-map-status");

    try {

        // Load both datasets

        await loadDistricts();

        const stationCount =
            await loadBudgetStations();

        // Allow users to toggle individual layers

        L.control.layers(
            {},
            {
                "District Budgets": districtLayer,
                "Existing Repair Stations": budgetStationsLayer
            },
            {
                collapsed: false,
                position: "topright"
            }
        ).addTo(budgetMap);

        budgetStatus.textContent =
            "17 districts and " + stationCount +
            " existing bike repair stations loaded.";

    } catch (error) {

        budgetStatus.textContent =
            "Could not load the budget map: " +
            error.message;

        console.error(error);

    }
}

// Automatically load the budget map

initializeBudgetMap();

// =========================================
// DISTRICT POPULATION DATA
// January 2026 - City of Graz
// =========================================

const districtPopulations = {

    1: 3214,    // Innere Stadt
    2: 14522,   // St. Leonhard
    3: 23826,   // Geidorf
    4: 34684,   // Lend
    5: 30781,   // Gries
    6: 32316,   // Jakomini
    7: 16760,   // Liebenau
    8: 16610,   // St. Peter
    9: 12429,   // Waltendorf
    10: 6232,   // Ries
    11: 10005,  // Mariatrost
    12: 19432,  // Andritz
    13: 11426,  // Gösting
    14: 26273,  // Eggenberg
    15: 16932,  // Wetzelsdorf
    16: 21293,  // Straßgang
    17: 11194   // Puntigam

};

// =========================================
// CREATE POPULATION MAP
// =========================================

const populationMap = L.map("population-map")
    .setView([47.0707, 15.4395], 12);

// Add OpenStreetMap basemap

L.tileLayer(
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        maxZoom: 19,
        attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }
).addTo(populationMap);

// Add scale bar

L.control.scale({
    position: "bottomleft",
    metric: true,
    imperial: false,
    maxWidth: 150
}).addTo(populationMap);

// =========================================
// DISTRICT POPULATION COLORS
// =========================================

function getPopulationColor(population) {

    if (population == null) return "#cccccc";

    return population > 30000 ? "#54278f" :
           population > 20000 ? "#756bb1" :
           population > 15000 ? "#9e9ac8" :
           population > 10000 ? "#cbc9e2" :
                                "#f2f0f7";
}

function populationStyle(feature) {

    const districtNumber =
        feature.properties.BEZIRKS_NR;

    const population =
        districtPopulations[districtNumber];

    return {
        fillColor: getPopulationColor(population),
        color: "#455a64",
        weight: 1.5,
        opacity: 1,
        fillOpacity: 0.65
    };
}

// =========================================
// DISTRICT POPULATION HOVER INFORMATION
// =========================================

let populationDistrictLayer;

function onEachPopulationDistrict(feature, layer) {

    const districtNumber =
        feature.properties.BEZIRKS_NR;

    const districtName =
        feature.properties.BEZIRKS_NAME;

    const population =
        districtPopulations[districtNumber];

    // Format the population number

    const formattedPopulation = population == null
        ? "No data available"
        : new Intl.NumberFormat("en-US")
            .format(population) + " inhabitants";

    // Display information when hovering

    layer.bindTooltip(
        `<strong>${districtNumber}. ${districtName}</strong>
         <br>Population:
         <br>${formattedPopulation}
         <br>January 2026`,
        {
            sticky: true,
            direction: "top",
            className: "population-tooltip"
        }
    );

    // Highlight the district when hovering

    layer.on("mouseover", function () {

        layer.setStyle({
            weight: 3,
            color: "#174b39",
            fillOpacity: 0.85
        });

    });

    // Restore the original appearance

    layer.on("mouseout", function () {

        populationDistrictLayer.resetStyle(layer);

    });

    // Allow users to click or tap a district

    layer.bindPopup(
        `<strong>${districtNumber}. ${districtName}</strong>
         <br>Population: ${formattedPopulation}
         <br>January 2026`
    );

}

// =========================================
// LOAD POPULATION DISTRICT BOUNDARIES
// =========================================

async function loadPopulationDistricts() {

    const response = await fetch(
        "data/graz-districts.geojson"
    );

    if (!response.ok) {
        throw new Error(
            "Could not load district boundaries."
        );
    }

    const data = await response.json();

    // Check the dataset

    if (data.type !== "FeatureCollection") {
        throw new Error("Invalid district GeoJSON.");
    }

    // Create the district polygons

    populationDistrictLayer = L.geoJSON(data, {

        style: populationStyle,

        onEachFeature: onEachPopulationDistrict

    }).addTo(populationMap);

    // Zoom to the boundaries of Graz

    populationMap.fitBounds(
        populationDistrictLayer.getBounds(),
        {
            padding: [20, 20]
        }
    );

}

// =========================================
// REPAIR STATIONS ON THE POPULATION MAP
// =========================================

let populationStationsLayer;

async function loadPopulationStations() {

    const response = await fetch(dataUrl);

    if (!response.ok) {
        throw new Error(
            "Could not load repair stations."
        );
    }

    const data = await response.json();

    checkData(data);

    // Create a separate pane above district polygons

    populationMap.createPane("populationStations");

    populationMap.getPane("populationStations")
        .style.zIndex = 450;

    // Create repair station markers

    populationStationsLayer = L.geoJSON(data, {

        pointToLayer: function (feature, latlng) {

            return L.circleMarker(latlng, {
                pane: "populationStations",
                radius: 6,
                color: "#174b39",
                fillColor: "#287b54",
                fillOpacity: 1,
                weight: 2
            });

        },

        onEachFeature: addPopup

    }).addTo(populationMap);

    return data.features.length;

}

// =========================================
// POPULATION MAP LEGEND
// =========================================

const populationLegend = L.control({
    position: "bottomright"
});

populationLegend.onAdd = function () {

    const div = L.DomUtil.create(
        "div",
        "population-legend"
    );

    div.innerHTML = `
        <strong>District Population</strong>

        <div>
            <i style="background:#f2f0f7"></i>
            10,000 or fewer
        </div>

        <div>
            <i style="background:#cbc9e2"></i>
            10,001 – 15,000
        </div>

        <div>
            <i style="background:#9e9ac8"></i>
            15,001 – 20,000
        </div>

        <div>
            <i style="background:#756bb1"></i>
            20,001 – 30,000
        </div>

        <div>
            <i style="background:#54278f"></i>
            More than 30,000
        </div>

        <div>
            <i style="background:#cccccc"></i>
            No data available
        </div>

        <hr>

        <div>
            <span style="color:#287b54;">●</span>
            Existing Repair Stations
        </div>
    `;

    L.DomEvent.disableClickPropagation(div);

    return div;

};

populationLegend.addTo(populationMap);

// =========================================
// INITIALIZE THE POPULATION MAP
// =========================================

async function initializePopulationMap() {

    const populationStatus =
        document.querySelector("#population-map-status");

    try {

        // Load both datasets

        await loadPopulationDistricts();

        const stationCount =
            await loadPopulationStations();

        // Allow users to toggle individual layers

        L.control.layers(
            {},
            {
                "District Population":
                    populationDistrictLayer,

                "Existing Repair Stations":
                    populationStationsLayer
            },
            {
                collapsed: false,
                position: "topright"
            }
        ).addTo(populationMap);

        populationStatus.textContent =
            populationDistrictLayer.getLayers().length +
            " districts and " + stationCount +
            " existing bike repair stations loaded.";

    } catch (error) {

        populationStatus.textContent =
            "Could not load the population map: " +
            error.message;

        console.error(error);

    }

}

// Automatically load the population map

initializePopulationMap();

}
