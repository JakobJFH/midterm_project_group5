// Story map: one map, chapters scroll past it.
// When a chapter becomes visible, the map changes its view and layers.
//
// Order of this file:
// 1. data and helper functions (no map needed yet)
// 2. map, layers, legend and chapters
// 3. loading the GeoJSON files and the gap analysis
// 4. the suggestion form

// fetch resolves these paths relative to the HTML page, not to this scripts folder.
const dataUrl = "data/places.geojson";
const districtsUrl = "data/graz-districts.geojson";

const status = document.querySelector("#status");
const observations = document.querySelector("#observations");

// Radius of the coverage circles around each station
const coverageRadius = 1000; // metres

// Districts above this density are compared in the "gaps" chapter
const gapDensityThreshold = 2000; // inhabitants per km²


// District data

// Unspent district funds carried over, early 2025 (MeinBezirk Graz, 19.02.2025)
const districtBudgets = {
  1: 8382,    // Innere Stadt
  2: 13754,   // St. Leonhard
  3: 143,     // Geidorf
  4: 58,      // Lend
  5: 784,     // Gries
  6: 2217,    // Jakomini
  7: 77382,   // Liebenau
  8: 10430,   // St. Peter
  9: 28188,   // Waltendorf
  10: 14628,  // Ries
  11: 15784,  // Mariatrost
  12: 21194,  // Andritz
  13: 24439,  // Gösting
  14: 6314,   // Eggenberg
  15: 31247,  // Wetzelsdorf
  16: 29932,  // Straßgang
  17: 30921   // Puntigam
};

// Population, January 2026 - City of Graz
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

// Area in km² - City of Graz, Stadtvermessung
const districtAreas = {
  1: 1.16,    // Innere Stadt
  2: 1.83,    // St. Leonhard
  3: 5.50,    // Geidorf
  4: 3.70,    // Lend
  5: 5.05,    // Gries
  6: 4.06,    // Jakomini
  7: 7.99,    // Liebenau
  8: 8.86,    // St. Peter
  9: 4.48,    // Waltendorf
  10: 10.16,  // Ries
  11: 13.99,  // Mariatrost
  12: 18.47,  // Andritz
  13: 10.83,  // Gösting
  14: 7.79,   // Eggenberg
  15: 5.77,   // Wetzelsdorf
  16: 11.75,  // Straßgang
  17: 6.18    // Puntigam
};

// Population density = inhabitants / area (inhabitants per km²)
// The three objects above use the district number (BEZIRKS_NR in the GeoJSON) as key,
// so all values of one district can be looked up with the same number.
function getDensity(districtNumber) {
  const population = districtPopulations[districtNumber];
  const area = districtAreas[districtNumber];
  if (population == null || area == null) return null;
  return population / area;
}


// Colours and legend classes

// Classes chosen at natural gaps in the 17 density values
const densityClasses = [
  { min: 6500, color: "#54278f", label: "More than 6,500" },
  { min: 3500, color: "#756bb1", label: "3,501 – 6,500" },
  { min: 2000, color: "#9e9ac8", label: "2,001 – 3,500" },
  { min: 1000, color: "#cbc9e2", label: "1,001 – 2,000" },
  { min: -Infinity, color: "#f2f0f7", label: "1,000 or fewer" }
];

const savingsClasses = [
  { min: 20000, color: "#08519c", label: "More than €20,000" },
  { min: 10000, color: "#3182bd", label: "€10,001 – €20,000" },
  { min: 5000, color: "#6baed6", label: "€5,001 – €10,000" },
  { min: 1000, color: "#bdd7e7", label: "€1,001 – €5,000" },
  { min: -Infinity, color: "#eff3ff", label: "€1,000 or less" }
];

// Returns the colour of the first class whose lower limit the value exceeds.
// The classes are sorted from high to low, so the loop stops at the right one.
// The last class has min -Infinity and therefore catches all remaining values.
function getClassColor(value, classes) {
  if (value == null) return "#cccccc";
  for (const item of classes) {
    if (value > item.min) return item.color;
  }
  return "#cccccc";
}

// Formats numbers with thousands separators (12,345) and amounts in euro (€ 12.345)
const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const euroFormat = new Intl.NumberFormat("de-AT", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0
});


// Stations: description, popup and data check

function describeFeature(feature) {
  const properties = feature.properties;
  return properties.place + ": " + properties.description +
    " Rating: " + properties.rating + "/5 stars.";
}

function addPopup(feature, layer) {
  const popup = document.createElement("p");
  // Safe text pattern: data is not interpreted as HTML.
  popup.textContent = describeFeature(feature);
  layer.bindPopup(popup);
}

// Checks the station file before it is used, so a broken file gives a clear
// error message instead of a map that silently shows nothing.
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


// Point in polygon: which district is a station in?
// Works with GeoJSON coordinates: [longitude, latitude], so x = longitude, y = latitude.
//
// Method (ray casting): imagine a line from the point to the right.
// Every time this line crosses an edge of the polygon, we switch between
// "inside" and "outside". An odd number of crossings means the point is inside.

function pointInRing(x, y, ring) {
  let inside = false;
  // i and j are two neighbouring corners, so (i, j) is one edge of the polygon
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    // First part: the edge reaches above and below the point.
    // Second part: the edge is crossed to the right of the point
    // (x position of the edge at the height y, calculated from the two corners).
    const crosses = ((yi > y) !== (yj > y)) &&
      (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (crosses) inside = !inside;
  }
  return inside;
}

function pointInPolygon(x, y, polygon) {
  // polygon[0] is the outer ring, the others are holes
  if (!pointInRing(x, y, polygon[0])) return false;
  for (let k = 1; k < polygon.length; k++) {
    if (pointInRing(x, y, polygon[k])) return false;
  }
  return true;
}

// A district can be stored as one Polygon or as a MultiPolygon (several parts).
// For a MultiPolygon the point only has to be inside one of the parts.
function pointInFeature(lng, lat, feature) {
  const geometry = feature.geometry;
  if (!geometry) return false;
  if (geometry.type === "Polygon") {
    return pointInPolygon(lng, lat, geometry.coordinates);
  }
  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.some(function (polygon) {
      return pointInPolygon(lng, lat, polygon);
    });
  }
  return false;
}


// The map

if (typeof L === "undefined") {
  status.textContent = "Leaflet did not load. Check your connection and script links, then reload.";
} else {

  // scrollWheelZoom is off, so scrolling the page does not zoom the map
  const map = L.map("story-map", { scrollWheelZoom: false })
    .setView([47.0707, 15.4395], 12);

  L.control.scale({
    position: "bottomleft",
    metric: true,
    imperial: false,
    maxWidth: 150
  }).addTo(map);

  // OpenStreetMap basemap (same as in the original version)
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);

  // Stations and suggestions are drawn above the district polygons.
  // Leaflet draws layers in "panes"; polygons are in the overlay pane (z-index 400),
  // so a pane with z-index 450 always lies on top of them.
  map.createPane("points");
  map.getPane("points").style.zIndex = 450;

  // All layers of the story. They are filled after the data has loaded.
  // Keeping them in one object lets drawLayers() switch them on and off by name.
  const layers = {
    outline: null,
    density: null,
    savings: null,
    stations: null,
    coverage: null,
    highlight: L.layerGroup(),
    suggestions: L.layerGroup()
  };

  // Names shown in the legend
  const layerNames = {
    density: "Population density",
    savings: "Unspent district funds",
    stations: "Existing repair stations",
    coverage: "1 km around a station",
    highlight: "Selected district",
    suggestions: "Suggested new stations"
  };

  let stationFeatures = [];
  let gapRows = [];


  // Chapters: which layers and which view each chapter shows.
  // The keys are the ids of the <article class="chapter"> elements in index.html.
  // view: "districts" = whole city, "stations" = zoom to all stations

  const chapters = {
    "ch-intro":    { layers: ["outline"], view: "districts" },
    "ch-stations": { layers: ["outline", "stations"], view: "stations" },
    "ch-density":  { layers: ["density", "stations"], view: "districts" },
    "ch-gaps":     { layers: ["density", "coverage", "stations", "highlight"], view: "districts" },
    "ch-savings":  { layers: ["savings", "stations"], view: "districts" },
    "ch-suggest":  { layers: ["outline", "coverage", "stations", "suggestions"], view: "districts" }
  };

  let activeChapter = null;  // id of the chapter that is on screen
  let visibleLayers = [];    // names of the layers that are currently on the map


  // Legend: shows only the layers that are on the map.
  // Checkboxes let readers switch layers on and off themselves.
  // The legend is rebuilt every time the chapter or a checkbox changes.

  const legend = L.control({ position: "bottomright" });

  legend.onAdd = function () {
    const div = L.DomUtil.create("div", "map-legend story-legend");
    // Clicks and scrolling on the legend should not move or zoom the map
    L.DomEvent.disableClickPropagation(div);
    L.DomEvent.disableScrollPropagation(div);
    return div;
  };

  legend.addTo(map);

  // Builds the colour boxes of a legend from the same class list
  // that colours the map, so legend and map can never disagree.
  function classList(title, classes) {
    let html = "<div class='legend-block'><strong>" + title + "</strong>";
    classes.forEach(function (item) {
      html += "<div><i style='background:" + item.color + "'></i>" + item.label + "</div>";
    });
    return html + "</div>";
  }

  function updateLegend() {
    const div = legend.getContainer();
    let html = "";

    if (visibleLayers.includes("density")) {
      html += classList("Population density<br><small>inhabitants per km²</small>", densityClasses);
    }
    if (visibleLayers.includes("savings")) {
      html += classList("Unspent district funds<br><small>carried over, early 2025</small>", savingsClasses);
    }

    const symbols = {
      stations: "<span class='legend-dot' style='background:#287b54'></span>",
      coverage: "<span class='legend-ring'></span>",
      suggestions: "<span class='legend-dot' style='background:#e58a24'></span>",
      highlight: "<span class='legend-dash'></span>",
      density: "<span class='legend-square' style='background:#756bb1'></span>",
      savings: "<span class='legend-square' style='background:#3182bd'></span>"
    };

    // One checkbox for each layer that this chapter uses
    const config = chapters[activeChapter] || { layers: [] };
    html += "<div class='legend-block'>";
    config.layers.forEach(function (name) {
      if (!layerNames[name]) return;
      const checked = visibleLayers.includes(name) ? "checked" : "";
      html += "<label><input type='checkbox' data-layer='" + name + "' " + checked + "> " +
        symbols[name] + " " + layerNames[name] + "</label>";
    });
    html += "</div>";

    // innerHTML is fine here: the text comes from our own code, not from the data files
    div.innerHTML = html;

    // The checkboxes are new after every rebuild, so their events are added again here.
    // data-layer holds the layer name, e.g. "coverage".
    div.querySelectorAll("input[data-layer]").forEach(function (input) {
      input.addEventListener("change", function () {
        const name = input.dataset.layer;
        if (input.checked) {
          if (!visibleLayers.includes(name)) visibleLayers.push(name);
        } else {
          visibleLayers = visibleLayers.filter(function (n) { return n !== name; });
        }
        drawLayers();
        updateLegend();
      });
    });
  }

  // Add the visible layers, remove all others
  function drawLayers() {
    Object.keys(layers).forEach(function (name) {
      const layer = layers[name];
      if (!layer) return;
      if (visibleLayers.includes(name)) {
        if (!map.hasLayer(layer)) layer.addTo(map);
      } else if (map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    });
  }


  // Show a chapter: switch the layers, update the legend and move the map

  function showChapter(id) {
    const config = chapters[id];
    if (!config || id === activeChapter) return;

    activeChapter = id;
    // slice() makes a copy, so checkboxes change this list and not the chapter settings
    visibleLayers = config.layers.slice();

    // Highlight the active chapter text
    document.querySelectorAll(".chapter").forEach(function (el) {
      el.classList.toggle("is-active", el.id === id);
    });

    // Data not loaded yet: loadData() calls showChapter() again when it is done
    if (!layers.outline) return;

    drawLayers();
    updateLegend();

    let bounds = layers.outline.getBounds();
    if (config.view === "stations" && layers.stations && stationFeatures.length > 0) {
      bounds = layers.stations.getBounds();
    }

    // flyToBounds zooms and pans in one smooth movement to the given area
    map.flyToBounds(bounds, { padding: [30, 30], maxZoom: 15, duration: 1.2 });
  }


  // District layers

  function districtTooltip(feature) {
    const nr = feature.properties.BEZIRKS_NR;
    const name = feature.properties.BEZIRKS_NAME;
    const density = getDensity(nr);
    const population = districtPopulations[nr];
    const area = districtAreas[nr];
    const savings = districtBudgets[nr];

    return "<strong>" + nr + ". " + name + "</strong>" +
      "<br>Population density: " + (density == null ? "no data" : numberFormat.format(density) + " inhabitants/km²") +
      "<br>Population: " + (population == null ? "no data" : numberFormat.format(population) + " (January 2026)") +
      "<br>Area: " + (area == null ? "no data" : area.toFixed(2) + " km²") +
      "<br>Unspent funds: " + (savings == null ? "no data" : euroFormat.format(savings) + " (early 2025)");
  }

  // Density and savings maps use the same district polygons and only differ in colour.
  // fillFunction decides the colour of each district, so one function builds both layers.
  function makeDistrictLayer(data, fillFunction) {
    let layer;
    layer = L.geoJSON(data, {
      style: function (feature) {
        return {
          fillColor: fillFunction(feature),
          color: "#455a64",
          weight: 1.5,
          opacity: 1,
          fillOpacity: 0.65
        };
      },
      onEachFeature: function (feature, districtLayer) {
        districtLayer.bindTooltip(districtTooltip(feature), { sticky: true, direction: "top" });
        districtLayer.on("mouseover", function () {
          districtLayer.setStyle({ weight: 3, color: "#174b39", fillOpacity: 0.85 });
        });
        // resetStyle restores the style from the "style" function above
        districtLayer.on("mouseout", function () {
          layer.resetStyle(districtLayer);
        });
        // In the "gaps" chapter a click selects the district in the table
        districtLayer.on("click", function () {
          if (activeChapter !== "ch-gaps") return;
          const row = gapRows.find(function (r) {
            return String(r.feature.properties.BEZIRKS_NR) === String(feature.properties.BEZIRKS_NR);
          });
          if (row) selectGapRow(row);
        });
      }
    });
    return layer;
  }


  // Gap analysis: stations per 10,000 inhabitants in each district.
  // Per 10,000 inhabitants (and not the plain count) makes small and large districts comparable.

  function analyseGaps(districtData) {

    // One row per district: count the stations that lie inside its boundary
    const rows = districtData.features.map(function (feature) {
      const nr = feature.properties.BEZIRKS_NR;
      const count = stationFeatures.filter(function (station) {
        const [lng, lat] = station.geometry.coordinates;
        return pointInFeature(lng, lat, feature);
      }).length;
      const population = districtPopulations[nr];
      return {
        feature: feature,
        name: feature.properties.BEZIRKS_NAME,
        density: getDensity(nr),
        stations: count,
        perTenThousand: population ? count / population * 10000 : null
      };
    });

    // Only dense districts, fewest stations per inhabitant first.
    // If two districts have the same value, the denser one comes first
    // (|| only uses the second comparison when the first one is 0).
    const dense = rows
      .filter(function (row) { return row.density != null && row.density > gapDensityThreshold; })
      .sort(function (a, b) {
        return a.perTenThousand - b.perTenThousand || b.density - a.density;
      });

    gapRows = rows;

    const tbody = document.querySelector("#gap-table-body");
    tbody.replaceChildren();
    dense.forEach(function (row) {
      const tr = document.createElement("tr");
      [row.name,
       numberFormat.format(row.density),
       String(row.stations),
       row.perTenThousand.toFixed(1)
      ].forEach(function (text) {
        const td = document.createElement("td");
        td.textContent = text;
        tr.append(td);
      });

      // Click (or Enter key) on a row selects the district on the map
      tr.tabIndex = 0;
      tr.title = "Show " + row.name + " on the map";
      tr.addEventListener("click", function () { selectGapRow(row); });
      tr.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectGapRow(row);
        }
      });

      row.tableRow = tr;
      tbody.append(tr);
    });

    if (dense.length === 0) return;

    const worst = dense[0];
    document.querySelector("#gap-summary").textContent =
      "Among the districts with more than " + numberFormat.format(gapDensityThreshold) +
      " inhabitants per km², " + worst.name + " has the fewest stations per inhabitant: " +
      worst.stations + (worst.stations === 1 ? " station" : " stations") + " for " +
      numberFormat.format(districtPopulations[worst.feature.properties.BEZIRKS_NR]) +
      " inhabitants. It is outlined in red. Click a row in the table or a district on the map to compare.";

    selectGapRow(worst);
  }

  // Outline one district in red and mark its row in the table
  function selectGapRow(row) {
    layers.highlight.clearLayers();
    L.geoJSON(row.feature, {
      style: { color: "#c0392b", weight: 4, fill: false, dashArray: "6 4" },
      interactive: false
    }).addTo(layers.highlight);

    gapRows.forEach(function (r) {
      if (r.tableRow) r.tableRow.classList.toggle("is-selected", r === row);
    });

    // If the reader switched the outline off, a new click switches it on again
    if (activeChapter === "ch-gaps" && !visibleLayers.includes("highlight")) {
      visibleLayers.push("highlight");
      drawLayers();
      updateLegend();
    }
  }


  // Load all data

  async function loadData() {
    try {
      // Promise.all loads both files at the same time and waits until both are there
      const [stationResponse, districtResponse] = await Promise.all([
        fetch(dataUrl),
        fetch(districtsUrl)
      ]);
      if (!stationResponse.ok) throw new Error("Stations: HTTP " + stationResponse.status);
      if (!districtResponse.ok) throw new Error("Districts: HTTP " + districtResponse.status);

      const stationData = await stationResponse.json();
      const districtData = await districtResponse.json();

      checkData(stationData);
      if (districtData.type !== "FeatureCollection") {
        throw new Error("Invalid district GeoJSON file.");
      }

      stationFeatures = stationData.features;

      // District layers
      layers.outline = L.geoJSON(districtData, {
        style: { color: "#455a64", weight: 1.5, fillColor: "#ffffff", fillOpacity: 0.1 },
        onEachFeature: function (feature, layer) {
          layer.bindTooltip(districtTooltip(feature), { sticky: true, direction: "top" });
        }
      });

      layers.density = makeDistrictLayer(districtData, function (feature) {
        return getClassColor(getDensity(feature.properties.BEZIRKS_NR), densityClasses);
      });

      layers.savings = makeDistrictLayer(districtData, function (feature) {
        return getClassColor(districtBudgets[feature.properties.BEZIRKS_NR], savingsClasses);
      });

      // Station layer
      layers.stations = L.geoJSON(stationData, {
        pointToLayer: function (feature, latlng) {
          return L.circleMarker(latlng, {
            pane: "points",
            radius: 6,
            color: "#174b39",
            fillColor: "#287b54",
            fillOpacity: 1,
            weight: 2
          });
        },
        onEachFeature: addPopup
      });

      // Coverage circles. L.circle uses a radius in metres on the ground,
      // unlike L.circleMarker (the station dots), whose radius is in screen pixels.
      layers.coverage = L.layerGroup();
      stationFeatures.forEach(function (feature) {
        const [lng, lat] = feature.geometry.coordinates;
        L.circle([lat, lng], {
          radius: coverageRadius,
          color: "#287b54",
          weight: 1,
          fillColor: "#287b54",
          fillOpacity: 0.12,
          interactive: false
        }).addTo(layers.coverage);
      });

      // List of all stations below the story
      observations.replaceChildren();
      stationFeatures.forEach(function (feature) {
        const item = document.createElement("li");
        item.textContent = describeFeature(feature);
        observations.append(item);
      });

      analyseGaps(districtData);

      status.textContent = districtData.features.length + " districts and " +
        stationFeatures.length + " bike service stations loaded.";

      // Show the chapter that is currently on screen.
      // activeChapter is reset first, because showChapter() ignores the chapter it already shows.
      const current = activeChapter || "ch-intro";
      activeChapter = null;
      showChapter(current);

    } catch (error) {
      status.textContent = "Could not load the map data: " + error.message;
      console.error(error);
    }
  }


  // Watch which chapter is on screen.
  // A chapter counts as active when it crosses the middle of the screen.
  // The IntersectionObserver is built into the browser and reports when an element
  // enters or leaves an area. rootMargin "-45% 0px -45% 0px" shrinks that area to
  // a thin strip (10 %) in the middle of the window, so only one chapter is in it at a time.

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) showChapter(entry.target.id);
    });
  }, { rootMargin: "-45% 0px -45% 0px" });

  document.querySelectorAll(".chapter").forEach(function (el) {
    observer.observe(el);
  });


  // User suggestions - new repair stations

  // Suggestions are kept in localStorage: a small storage in the browser that survives
  // reloading the page. It is only on this computer and in this browser,
  // so other visitors do not see each other's suggestions.
  const suggestionStorageKey = "grazRepairSuggestions";
  let suggestions = [];

  try {
    const saved = JSON.parse(localStorage.getItem(suggestionStorageKey) || "[]");
    // Only keep entries that have all fields, in case the storage contains old or broken data
    if (Array.isArray(saved)) {
      suggestions = saved.filter(function (item) {
        return item &&
          typeof item.name === "string" &&
          typeof item.description === "string" &&
          Number.isFinite(item.lat) &&
          Number.isFinite(item.lng);
      });
    }
  } catch (error) {
    console.error("Could not load suggestions:", error);
  }

  let selectedSuggestion = null;

  function drawSuggestions() {
    layers.suggestions.clearLayers();
    suggestions.forEach(function (suggestion) {
      const marker = L.circleMarker([suggestion.lat, suggestion.lng], {
        pane: "points",
        radius: 9,
        color: "#9b4d00",
        fillColor: "#e58a24",
        fillOpacity: 0.9,
        weight: 2
      });
      const popup = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = "Suggested New Repair Station";
      const place = document.createElement("p");
      place.textContent = "Place: " + suggestion.name;
      const description = document.createElement("p");
      description.textContent = "Reason: " + suggestion.description;
      popup.append(title, place, description);
      marker.bindPopup(popup);
      marker.addTo(layers.suggestions);
    });
  }

  drawSuggestions();

  // Returns the closest station and its distance in metres.
  // map.distance calculates the distance on the earth's surface (not on the flat map),
  // so the result is in real metres.
  function findNearestStation(lat, lng) {
    let nearest = null;
    stationFeatures.forEach(function (feature) {
      const [stationLng, stationLat] = feature.geometry.coordinates;
      const distance = map.distance([lat, lng], [stationLat, stationLng]);
      if (!nearest || distance < nearest.distance) {
        nearest = { place: feature.properties.place, distance: distance };
      }
    });
    return nearest;
  }

  const suggestForm = document.querySelector("#suggest-form");
  const placeInput = document.querySelector("#suggest-place");
  const searchResults = document.querySelector("#search-results");
  const searchStatus = document.querySelector("#search-status");
  const suggestDetails = document.querySelector("#suggest-details");
  const selectedPlaceName = document.querySelector("#selected-place-name");
  const addSuggestionButton = document.querySelector("#add-suggestion");
  const suggestStatus = document.querySelector("#suggest-status");
  const descriptionInput = document.querySelector("#suggest-description");
  const gapInfo = document.querySelector("#gap-info");

  // If the typed name changes, a new search is needed
  placeInput.addEventListener("input", function () {
    selectedSuggestion = null;
    suggestDetails.hidden = true;
    searchResults.replaceChildren();
  });

  // Search for a location (Photon geocoding API, based on OpenStreetMap data)
  suggestForm.addEventListener("submit", async function (event) {
    // Stops the browser from reloading the page, which is what a form does by default
    event.preventDefault();

    const query = placeInput.value.trim();
    if (!query) return;

    selectedSuggestion = null;
    suggestDetails.hidden = true;
    searchResults.replaceChildren();
    searchStatus.textContent = "Searching for location...";

    const searchButton = document.querySelector("#search-place");
    searchButton.disabled = true;

    // lat/lon tell Photon to prefer results near Graz
    const params = new URLSearchParams({
      q: query,
      lat: "47.0707",
      lon: "15.4395",
      limit: "10"
    });

    try {
      const response = await fetch("https://photon.komoot.io/api/?" + params.toString());
      if (!response.ok) throw new Error("Location search failed.");
      const data = await response.json();

      // Keep results within greater Graz (a rectangle around the city).
      // ?. returns undefined instead of an error if a result has no geometry.
      const results = (data.features || []).filter(function (feature) {
        const coordinates = feature.geometry?.coordinates;
        if (!Array.isArray(coordinates)) return false;
        const lng = coordinates[0];
        const lat = coordinates[1];
        return Number.isFinite(lat) && Number.isFinite(lng) &&
          lat >= 46.98 && lat <= 47.16 && lng >= 15.28 && lng <= 15.62;
      });

      if (results.length === 0) {
        searchStatus.textContent = "No results found near Graz. Try another name.";
        return;
      }

      searchStatus.textContent = "Select the correct location from the results:";

      results.forEach(function (feature) {
        const [lng, lat] = feature.geometry.coordinates;
        const properties = feature.properties || {};
        // Join the parts of the address that exist; filter(Boolean) drops empty ones.
        // If there is no address at all, the coordinates are used as the name.
        const name = [
          properties.name,
          properties.street,
          properties.housenumber,
          properties.postcode,
          properties.city || properties.locality
        ].filter(Boolean).join(", ") || lat.toFixed(5) + ", " + lng.toFixed(5);

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = name;

        button.addEventListener("click", function () {
          selectedSuggestion = { name: name, lat: lat, lng: lng };
          map.flyTo([lat, lng], 16);
          selectedPlaceName.textContent = "Selected: " + name;
          suggestDetails.hidden = false;
          searchResults.replaceChildren();
          searchStatus.textContent = "Location selected. Add your explanation below.";

          // Show how far the nearest existing station is
          const nearest = findNearestStation(lat, lng);
          if (!nearest) {
            gapInfo.textContent = "The stations are still loading. Please select the location again in a moment.";
          } else {
            const km = (nearest.distance / 1000).toFixed(2);
            const verdict = nearest.distance > coverageRadius
              ? " This location would fill a gap."
              : " This area is already covered.";
            gapInfo.textContent = "Nearest existing station: " + nearest.place +
              ", " + km + " km away." + verdict;
          }
        });

        searchResults.appendChild(button);
      });

    } catch (error) {
      searchStatus.textContent = "Could not search for the location. Please try again.";
      console.error(error);
    } finally {
      searchButton.disabled = false;
    }
  });

  // Add suggested repair station
  addSuggestionButton.addEventListener("click", function () {
    if (!selectedSuggestion) {
      suggestStatus.textContent = "Please select a location first.";
      return;
    }
    const description = descriptionInput.value.trim();
    if (!description) {
      suggestStatus.textContent = "Please explain why a repair station is needed.";
      return;
    }

    const newSuggestion = {
      name: selectedSuggestion.name,
      lat: selectedSuggestion.lat,
      lng: selectedSuggestion.lng,
      description: description
    };

    suggestions.push(newSuggestion);

    // localStorage can only store text, so the list is converted to JSON text
    try {
      localStorage.setItem(suggestionStorageKey, JSON.stringify(suggestions));
    } catch (error) {
      console.warn("Could not save suggestion:", error);
    }

    drawSuggestions();
    if (!visibleLayers.includes("suggestions")) {
      visibleLayers.push("suggestions");
      drawLayers();
      updateLegend();
    }
    map.setView([newSuggestion.lat, newSuggestion.lng], 16);

    suggestStatus.textContent = "Your suggested repair station has been added!";

    suggestForm.reset();
    descriptionInput.value = "";
    suggestDetails.hidden = true;
    selectedSuggestion = null;
    searchStatus.textContent = "";
  });

  // Delete all suggested repair stations
  document.querySelector("#delete-suggestions").addEventListener("click", function () {
    const confirmed = confirm("Are you sure you want to delete all suggested repair stations?");
    if (!confirmed) return;

    // Setting length to 0 empties the list of suggestions
    suggestions.length = 0;
    localStorage.removeItem(suggestionStorageKey);
    drawSuggestions();
    suggestStatus.textContent = "All suggested repair stations have been deleted.";
  });


  // Start: load the data. Everything above only prepares functions and layers.
  loadData();
}
