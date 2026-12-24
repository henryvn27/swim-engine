# Druid Hills public-facing architecture: first exterior measurements

The next neighborhood is the existing Druid Hills public-road environment.
The [Paideia school public campus page](https://www.paideiaschool.org/our-school/campus)
identifies the historically significant Tudor building; the
[public exterior photograph](https://commons.wikimedia.org/wiki/File:Image_paideia_1509.png),
[neighborhood architectural exterior photographs](https://atlantahb.wordpress.com/2012/05/25/paideia-schools/),
and 2025 county aerial are visual references. Original buildings are
stylized exterior-only meshes, not a survey, and no school interiors,
private household addresses, security installations, or individual data
are recorded. The public surrounding tree placement is approximate.

The public [2018-19 USGS statewide classified LiDAR](https://www.fisheries.noaa.gov/inport/item/67264/full-list)
B3 data contains 124,309 sampled points in a small bounded crop, including
22,755 bare-earth and 87,779 classified building returns. The B2 data
does not cover this crop; B3 returned 10 intersecting nodes, about 4.7 MB.
Only aggregate summaries for three mapped public building footprints
are kept in the accompanying metric fixture, not raw point data.

The old Tudor roof was modeled too shallow. The coherent main ridge
has height approximately 304.1–304.4 m NAVD88 across its length in
independent 2 m cells, including interior points more than 3 m from the
mapped edge. The model's coarse base is near 291.7 m absolute, and nearby
bare-earth points range 290.97–293.69 m. The main ridge is therefore
modeled 12.68 m above the game base, rather than roughly 10 m. The highest
returns near the northern edge (up to 311.19 m) are not identified as part
of the historic ridge, so are not used to inflate the overall building;
chimney tops remain visually estimated. Entry grade and roof intersection
need integrated photo-angle validation.

Two other mapped public building records were measured without assuming
an identity or interior use: 51305117 has a coherent main roof around
309.3 m and sparse higher returns; r7192095:0 is a composite outline with
a broad roof around 304.75–307.9 m and distinct higher-edge returns.
These are geometry evidence, not completed facade models. Compare
current exterior images before subdividing the composite or attributing
the current building arrangement; the 2018–19 scan predates newer construction.

## Surrounding untagged residential roof form

For the general neighborhood, not any identified private household, the
existing source-footprint roof renderer previously left most irregular
small houses as flat blocks. A bounded estimated hip surface now
triangulates the exact concave outer footprint, uses shared subdivided
edges and inward distance to the source boundary to give a plausible
pitch, preserves the existing overall height estimate and never crosses
a footprint notch. Explicit mapped roof forms, holes, large footprints,
and uncertain outlines are not reinterpreted. Far roofs use a simpler
three-subdivision mesh; near roofs use five. These are architectural
approximations, not measured roof designs. The visual/physical city
ground remains unchanged.

The integrated Druid Hills overhead render revealed pale wedges along some
estimated hip roofs. Those were coplanar top-cap triangles from the extruded
wall volume; a closed pitched roof now supplies the only rendered top,
while retaining the wall and underside geometry. This is a mesh correction,
not a claim of surveyed roof shapes.
