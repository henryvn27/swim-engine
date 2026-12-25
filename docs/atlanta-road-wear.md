# Atlanta street-surface finish

Public reference photographs consulted (appearance only, not copied textures):

- [Atlanta Department of City Planning, Peachtree Shared Space, December 2021](https://citydesign.atlantaga.gov/blog/2021/12/15/creating-a-vibrant-welcoming-downtown-on-peachtree): grey aggregate, a narrow longitudinal crack, scuffed yellow centreline and still-readable wide white crosswalk bars.
- [Midtown Alliance, Fadó / 8th and Peachtree](https://www.midtownatl.com/post/love-local-fado-midtown-embraces-shamrocks-and-soccer): subtle coarse asphalt under worn but distinct white crosswalk markings.
- [1170 Peachtree / 14th Street, street-level photo](https://www.loopnet.com/Listing/1170-Peachtree-St-Atlanta-GA/4023960/): relatively clean, dark asphalt and brick crosswalk; defects are not uniform throughout Midtown.

The simulation uses original, deterministic estimates rather than surveyed exact asphalt patches. Existing high-frequency asphalt color/normal/roughness maps remain; a single shared 512² mipmapped 32m macro wear map adds modest tone variation, infrequent darker irregular repair patches and thin repaired seams. A separate opaque grayscale paint map adds slight weathering but never erases white/yellow paint. The same world-space UV convention is preserved across district handoffs and both Atlanta driving and neighborhood previews. No extra geometry, draw calls, collision, pothole height, grip change, or controller input is added. Markings and public road geometry remain exactly as mapped and generated. Paint brightness is bounded to at least 70% of its base linear light; this is an aesthetic/simulated camera appearance, not permission to drive a real vehicle.
