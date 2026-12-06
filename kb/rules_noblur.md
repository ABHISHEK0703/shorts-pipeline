# Rule: characters are never blurred (user, 2026-12-06)
Lens blur may only soften the set/background. Every frame computes a sharp zone [nearest character depth - 0.5 m,
farthest character depth + 0.6 m] from all visible actors (feet, waist, head points) via LensBlurPair.setSharp().
Nothing inside it gets any CoC. QA: crop each character in stills and check Laplacian sharpness vs. the unblurred pass.
