# 485 Edgewood public commercial exterior

Mapped OSM 665458583 is the narrow former Space2 commercial envelope on the south side of Edgewood, immediately east of 483 and west of 487. Its vintage two-storey public retail/office character and current availability are verified by [Ackerman's public property listing](https://ackermanco.com/properties/485-edgewood-avenue/). [2025 Ackerman brochure](https://www.ackermanco.com/wp-content/uploads/2024/02/485Edgewood_Flyer.pdf#page=1) p.1 explicitly outlines the exact white-fronted building, and p.2 contains two public exterior oblique/aerial photographs confirming its narrow rectangular flat roof and contiguous block alignment. The newer source frontage supersedes the different historical color treatment visible in older marketing photographs. No current tenant is named; the original OSM historical name is retained only in metadata.

Reference-supported facade: white painted masonry, three upper dark paired sash groups, continuous dark cornice and dark storefront frame with large glazed transoms. Side/rear finishes are simplified opaque muted masonry; no copied imagery, logos, text, interiors, operational entrance features or private details. Adjacent public commercial buildings are unchanged. The previously collapsed/rebuilt 483 building was deferred due lack of adequate current broad frontage reference, rather than relying on older photos.

Bounded 2018–19 USGS GA_Statewide_B2_2018 classified sample: 2,437 points in 3 EPT nodes, 1.36MB downloaded, class6 roof 382 samples >0.4m inset, median321.1m and robust maximum321.37m. Near-ground class2 p10 312.531m and median313.555m; new 17 × 12m public approach-only crop (403 returns, 191 class2, 3 nodes, 1.361MB) records center closest grid median312.76m at projected (1494,-617), supported by 5 points with p10–p90 spread .05m. The new modeled threshold is that bounded approximate ground datum, 312.76m, giving roof height 8.61m relative while retaining absolute321.37m. Class2 is not a surveyed door sill; the actual precise threshold remains unknown. Absolute orthometric elevations NAVD88/GEOID12B, horizontal EPSG:26916. Derived aggregate roof values saved in atlanta-485-edgewood-roof-metrics.json; no raw point cloud or reference imagery retained in code. Geometry is an approximate reconstruction, not a surveyed CAD model.

The initial held model used the depressed current rendered north frontage proxy
near 312.1–312.18m, which allowed the adjacent walkway/verge to obscure
the lowest storefront trim. Current exact district mesh samples at the public
frontage show terrain 311.994–312.223m and outer verge 312.393–312.585m
at the façade. At 0.4m in front, verge ranges 312.587–312.781m. A bounded
source-supported 312.76m datum clears the façade and exposed glazing; the
foundation closes down to the actual emitted land at the mapped outline.
No sidewalk, road, terrain or collision layout is changed, and the original
measured absolute parapet height remains 321.37m. The lower floor retains
its original dimensions while the upper masonry height is adjusted.
The rear and side grades remain approximate and can be higher than the front.

The first held browser run confirmed the three paired upper sash groups
and dark lower storefront but was rejected for clipping. The corrected model passed actual streamed-city review in three 1280×800
frames: across-road street center and west/east oblique approaches. The
center street image shows the lower painted storefront frame and glazing
clear of the sidewalk, and both oblique images show the continuous flat
roof, attached frontage and no visible support gap. The camera differs
slightly from the initial held street frame; the oblique coordinates match
the preceding generic-storefront style review. Zero console page errors. Both near/far profiles preserve the source absolute roof and
the tests raycast visible lower glass in the actual assembled geometry
while verifying adjoining footprint clearance. Historic/adjacent generic
buildings remain approximate; this is an honest stylized exterior, not
a photographic or surveyed reconstruction.

Exact public-district geometry QA (no browser): 36 frontage samples at
0.25m in front of the facade, across its middle 90% width, compare against
the maximum emitted pavement/land surfaces. The 10m physical grid yields
threshold clearance +0.057 to +0.247m, 46 foundation triangles extending
to 311.956m; the 12m standalone visual grid yields +0.060 to +0.264m,
46 foundation triangles extending to 312.051m. Both foundation tops are
312.76m and actual roof is 321.37m in near and far LOD. The difference
between the grids is why the source datum is fixed independently of the
coarse interpolated terrain, with foundations closing to each emitted
ground surface. This is numerical consistency, not centimetre survey
accuracy. The nearest 2m aggregate source cell is retained in
atlanta-485-edgewood-frontage-ground.json; no raw lidar or photo asset
is shipped.
