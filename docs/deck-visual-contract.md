# Deck visual acceptance

References inspected: MengTo liquid-metal-border (SKILL.md blob a8b6c95092172b3fcfdad0cf68107ddb08bfd097), MiniMax shader-dev (SKILL.md blob 5b579b2eaa15e2748edb40f86c0329ef2904a43a), MetalFx 1.0.4 source. Only MetalFx is used for the new rim. No host environment installation.

- Main content is the actual Chinese question, not rarity badges or an emblem. Use the same QuestionWord sizing in the default game and candidate renderer. Four-character words target at least 80% of available width; longer phrases wrap to fit.
- Effects derive geometry from the card, not stage/window. Keep the center transparent; no fire canvas, smoke, ambient background, reflected glow or confetti. Static border is always usable.
- One active ring, reduced-motion/off/background removes GPU work; after reveal freeze the ring. No permission prompts. Existing game rules and saved games unchanged.
- Test real canvas edge alpha and zero center alpha, text size, four viewports, offline reopen, and retired theme migration. Screenshot evidence is not a human visual approval. iPhone acceptance remains manual.

## BorderBeam deck

Source: https://github.com/ismnoiet/border-beam-ios/blob/a817441f885af515fad49398b2a7be1077fb110b/Sources/BorderBeam/Shaders/BorderBeam.metal (MIT, blob 9235cc7a4e02c8a2e31068dd27c62a82c1a249ac). Full orbit path, including the 24 Gaussian blobs, original crisp/halo profiles, palette interpolation and premultiplied output, ported to GLSL ES 1.00. The unused line-sweep mode is not included. The upstream large style keeps 0.36 arc, 20pt glow, 2.4s continuous orbit, clockwise and radius 26. The four upstream palettes aurora, spectrum, neon, sunset map to game difficulties. Unlike the earlier experimental freeze policy, this deck continues moving while revealed and visible. Reduced motion uses a still beam; off/hidden stop rendering. Only pixel density/frame sampling, WebGL interface and lifecycle differ. Real device Safari visual/performance remains manual.
