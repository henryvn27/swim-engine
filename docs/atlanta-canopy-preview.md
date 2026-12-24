# Local tree canopy reference

Georgia Tech and the City of Atlanta published a 2023 urban tree canopy assessment using 1-metre classified satellite imagery. Source: https://geospatial.gatech.edu/AtlantaUTC/ and the linked https://cura.design.gatech.edu/UTC/UTCMosaic2023.zip download.

The optional local preview tool converts canopy into 8-metre coverage fractions in the shared 512-metre tile projection. It samples only strong positive canopy cells, not individual tree trunks or measured tree heights. Placement is filtered at actual mapped road and building geometry and against already mapped tree nodes; tree sizes and shapes are illustrative. Existing mapped woodland still has a deterministic fallback outside study coverage. Zero means either no classified tree canopy or an unknown area outside the Atlanta city-limits study.

The source and derived tiles are **local reference only** until exact redistribution terms are established. Never put the source imagery, local generated tiles, or public-directory symlink into a production build or public commit. A missing local dataset falls back to open mapped scenery; no remote dataset download occurs at runtime.
