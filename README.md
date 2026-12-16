# Bike Service Stations in Graz – Where They Are and Where They Are Not

**402.407 Mid-Term Project**  
**Authors:** Judith Kirschen, Valentin Wunsch and Jakob Höhl

## Project overview

This project is an interactive story map about public bicycle repair stations in Graz, Austria. It shows where existing stations are located and compares their distribution with the population density of Graz's 17 districts. It also examines potential gaps in the network and displays unspent district funds that could be relevant to discussions about new infrastructure. Users also have the option to suggest places where an additional repair station might be useful and add comments as to why they wnat a station built in that location.

The goal is to make the spatial distribution of bicycle repair infrastructure easier to understand and encourage users to think about where additional stations may be needed.

## Features

- **Interactive story map:** The map of Graz remains visible while users scroll through chapters. The map automatically changes its layers and view to match each chapter.
- **Existing repair stations:** 31 mapped stations appear as green markers. Clicking on a marker displays its location, description and a fictional rating from 1 to 5.
- **Population density:** A choropleth map shows inhabitants per square kilometre in all 17 Graz districts. District tooltips provide population, area, density and unspent funds.
- **Further analysis:** On this map you can see the districts colored differnetly depending on their population density and also in connection with a 300 meter buffer around each repair station. On the Table on tge left side, each district ist compared in regards to their inhabitants per square kilometer, their total number of repair stations and their repair station number per 10.000 inhabitants.
- **District funds:** Another choropleth map displays unspent district funds carried over as of early 2025.
- **User suggestions:** As a last feature, visitors can search for a place in Graz, select a result and explain why a new station could be useful there. Suggested locations appear as orange markers and can be deleted.
- **Interactive legend and scale:** Users can show or hide relevant map layers using checkboxes. The map also includes a metric scale bar.
- **Station list:** All mapped repair stations are listed below the story.

## Data and sources

Bicycle repair stations: `places.geojson` contains 31 point features with a place name, description and fictional rating. Compiled project dataset; the website credits Stadt Graz, OpenStreetMap, nachhaltig-in-graz.at and Google Maps.
District boundaries: `graz-districts.geojson` contains the boundaries and names of all 17 Graz districts. Stadt Graz 
District population: Population by district, January 2026; stored in `app.js`. City of Graz – Population (https://www.graz.at/cms/beitrag/10034466/7772565/Bevoelkerung.html)
District area: Area of each district in km²; stored in `app.js`. Stadt Graz / Stadtvermessung
Unspent district funds: Funds carried over by district in early 2025; stored in `app.js`. MeinBezirk Graz, 19 February 2025 (https://www.meinbezirk.at/graz/c-politik/so-viel-geld-haben-die-grazer-bezirke-auf-dem-konto_a7153185)
Basemap Map: tiles and attribution. OpenStreetMap (https://www.openstreetmap.org/copyright)
Location search: Geocoding of suggested places. Photon (https://photon.komoot.io/) (based on OpenStreetMap data)

Population density is calculated as **population ÷ district area**. Stations per 10,000 inhabitants are calculated as **number of stations in a district ÷ district population × 10,000**.

**Important limitations:** The 300 m circles and the nearest-station distances represent geographic distance, not walking or cycling routes. Ratings are fictional and should not be interpreted as real user reviews. District-wide density does not show how residents are distributed within a district. The budget layer does not establish whether funds may legally or practically be used to build repair stations.

## Project structure

```text
project-folder/
├── README.md
├── index.html
├── scripts/
│   └── app.js
├── styles/
│   ├── style.css
│   └── story.css
└── data/
    ├── places.geojson
    └── graz-districts.geojson
```

- **`index.html`** defines the page, story chapters, suggestion form and station list.
- **`scripts/app.js`** loads the GeoJSON datasets, creates the Leaflet map, manages layers and chapters, runs the gap analysis and handles user suggestions.
- **`styles/style.css`** contains the main website styling, map legend and form styles.
- **`styles/story.css`** contains the sticky-map story layout, chapter styling, table and responsive layout.
- **`data/places.geojson`** stores the repair station point features.
- **`data/graz-districts.geojson`** stores the district polygons.

## How to run the project

No package installation is required. You need a modern web browser, an internet connection and a local web server.

1. Download or clone the GitHub repository.
2. Open the project folder in VSCode.
3. Check that the files and folders match the structure shown above.
4. Install the Live Server extension in Visual Studio Code if it is not already installed.
5. Right-click `index.html` and select Open with Live Server.
6. The website opens in your browser. Scroll through the story to explore the map and try the suggestion form.


## How suggestions work

Visitors can search for a location and add a short explanation. The website uses the Photon geocoding API to identify possible places and checks how far the selected point is from the nearest mapped repair station.

Suggestions are saved in the browser's **localStorage**, so they normally remain after reloading the page.

Suggestions are **not uploaded to a database or shared with other visitors**. Deleting all suggestions removes the saved suggestions in that browser.

## Technologies used

- HTML5 and CSS3
- JavaScript (without a frontend framework)
- [Leaflet 1.9.4](https://leafletjs.com/) for the interactive map
- [OpenStreetMap](https://www.openstreetmap.org/) for map tiles
- GeoJSON for spatial datasets
- [Photon Geocoding API](https://photon.komoot.io/) for location search
- Browser `localStorage` for saving local suggestions
