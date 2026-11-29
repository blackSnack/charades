# Third-party notices

Actual upstream source files (MIT). Import aliases adapted to this project. Styling customized via design tokens.

- src/components/ui/button.tsx: https://github.com/ekmas/neobrutalism-components/blob/main/src/components/ui/button.tsx (blob b136624283efd3f5febcb1963f94bffffcf3fb32)
- src/components/ui/card.tsx: https://github.com/ekmas/neobrutalism-components/blob/main/src/components/ui/card.tsx (blob a1af67fc0f1d112b4abe1f815a37c2862d62e0bf)
- src/components/ui/input.tsx: https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/input.tsx (blob ddb9b315e34245addded54b1848bb32c80c418cc)
- src/components/ui/checkbox.tsx: https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/checkbox.tsx (blob 9aaa1baace43e42aba6ee7c3b04adb8ff7e99ea2)
- licenses/neobrutalism.txt: https://github.com/ekmas/neobrutalism-components/blob/main/LICENSE (blob e50d388fc3742ded1fe1cb611a843216c7ca060d)
- licenses/shadcn.txt: https://github.com/shadcn-ui/ui/blob/main/LICENSE.md (blob fad4d887a681dd49233e5ed01ee2c7a1513089a0)

Question bank migrated from the previously reviewed prototype. Some words were previously attributed to THUOCL (MIT); original per-entry provenance not available. See https://github.com/thunlp/THUOCL. No wholesale external database import in this commit.

## Experimental card effects
- Magic UI Border Beam, MIT: https://github.com/magicuidesign/magicui/blob/85f97fd27b053339af74ba9dd4ca428ee25989fb/apps/www/registry/magicui/border-beam.tsx (blob f35bb34ccbeb836013f4b3b4b4bebe1084a8482d); license in licenses/magicui.txt.


- @kongyo2/cards-css 0.5.0, MIT, https://github.com/kongyo2/cards-css; license in licenses/cards-css.txt. Warm collector deck uses upstream foil presets and one-shot showcase with procedural textures, with custom warm palette and HTML text overlay.

- metal-fx 1.0.4, MIT, https://github.com/Jakubantalik/metal-fx; license in licenses/metal-fx.txt. Actual MetalFx ring component, following MengTo liquid-metal-border skill (https://github.com/MengTo/Skills/blob/main/agent-skills/web-design/liquid-metal-border/SKILL.md). No Agent Aura or confetti runtime.

- Magic UI Shine Border, MIT: https://github.com/magicuidesign/magicui/blob/a54d9edd7bd01dfb4fa72641df2b84da449a5e35/apps/www/registry/magicui/shine-border.tsx (blob 1a55bfc86be5e80c7e2ee7820469946bcb5bc45c). Original source and shine keyframes; local class name, duration and colors adapted. Existing licenses/magicui.txt applies.


## Audio samples (v3.2.1)

Meta Piano and Meta Nylon Guitar, Meta Open Sound, CC0 1.0 Universal. Source: https://github.com/facebookincubator/Meta-open-sound/tree/514c926efecdb3c7812bf00eedf8e5c8d61dd681/systems/instruments. The eleven unmodified Ogg sample files are stored under `public/audio-samples/v2/`; mapping and upstream Git blob IDs are in that directory's `SOURCES.md`. Original score and synthetic percussion are project-authored.

Kenney Casino Audio card slide/place (CC0), https://kenney.nl/assets/casino-audio; edited assets from https://github.com/tegnike/aozora-islands/tree/6dc06266c3263e93d8b8efd3d7e9a31b7db141f8/src/assets/audio, verified Git blob SHA and attribution in `public/audio-samples/v2/SOURCES.md`.

- BorderBeam iOS (MIT), https://github.com/ismnoiet/border-beam-ios/blob/a817441f885af515fad49398b2a7be1077fb110b/Sources/BorderBeam/Shaders/BorderBeam.metal (blob 9235cc7a4e02c8a2e31068dd27c62a82c1a249ac). Full orbit shader and upstream large defaults/palettes ported to GLSL in `src/components/effects/BorderBeam.tsx`; license in `licenses/border-beam-ios.txt`.
