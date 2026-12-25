# Fictional roadside fire engine exterior

The original compact red-and-white model is inspired by the broad visual language of Atlanta municipal fire apparatus, not a replica of any particular vehicle. It uses tall split dark glass, a silver grille and heavy front bumper, two recessed axle silhouettes, a contrasting white upper cab, and high-visibility rear graphics. It has no department logos, actual unit numbers, station details, operational equipment simulation or copied photographic assets.

Public exterior references:
- [Atlanta City Council public report (2017), p. 17](https://citycouncil.atlantaga.gov/home/showpublisheddocument/346/636287324276030000#page=17) and [2020 report front cover](https://citycouncil.atlantaga.gov/home/showpublisheddocument/4214/637338629100700000#page=1): front and three-quarter visual context.
- [Pierce Atlanta pumper public delivery page](https://www.piercemfg.com/customers/new-deliveries/atlanta-fire-department-pumper-38293): public vehicle exterior, cab/side proportions and livery. These are broad references only; real apparatus is larger than the existing SWIM incident actor.

For gameplay compatibility the original actor's 2.60m width, 2.85m height and 7.30m length are unchanged. All new mesh bounds stay within this envelope. Static materials are batched; the four separately emissive lamps retain the existing animation and reduced-motion behavior. The new model does not change actual incident scheduling, collision geometry, sensor inputs, traffic or physics.

Run the focused geometry assertions with `node --test tests/fire-engine-exterior.test.js`. The candidate was additionally inspected in a fixed-camera old/new Three.js render from three angles (front three-quarter, broadside, rear three-quarter). Rendered triangle counts including a two-triangle ground plane were 2,174 before and 2,870 after. The actual existing `tests/fire-incident-browser.mjs` passed day/night and approach visibility with physical lane actors, excluded modes hidden, and zero captured page errors. The model remains intentionally stylized, without exact make-specific panel curvature or material textures.
