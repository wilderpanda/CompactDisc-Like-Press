# DiscPress

[简体中文](README.md) · [Open web studio](https://wilderpanda.github.io/CompactDisc-Like-Press/)

DiscPress turns one image into a compact-disc-style acrylic charm proof. The default template uses a 70 × 60 mm rectangular base and a separate 54 mm circular disc. It assumes UV printing on both outside faces of the base, one printed face on the disc, and fixed assembly. Confirm those choices with your fabricator before ordering a sample.

![DiscPress desktop preview](docs/preview.png)

## Design and export

1. **Front cover:** upload one PNG, JPEG or WebP (up to 30 MiB). Adjust framing and the optional title. Use source art without mock-up shadows, chains or product edges.
2. **Back cover:** use the automatic coordinating layout or provide independent art. Verify readable type and the top-right hanging hole after the sheet is turned left to right.
3. **CD disc:** it follows the front by default. Open the disc tab to supply its own art, framing or title. Choose the 42 mm no-center-hole preset when appropriate; it does not change the base or hanging hole.
4. **Proof:** verify the front layout, back and disc separately. Download the single handoff ZIP after confirming. The standard two-sided ZIP has 14 files; the single-sided package has eight. Have the fabricator read `07_ORDER.txt` first.

The production package has matching RGB artwork, white-ink PNG plates, layered PSD alternatives and a 1:1 SVG cut-path reference. Use either the PNG plates **or** the layered PSD, not both. Proofs, mock-ups and flat showcase images are not production artwork. Check material thickness, bleed, white-ink order, registration, cutting and bonding with the factory. CMYK conversion, named spot channels, mirrored reverse printing and moving assemblies are out of scope.

Without an independent disc source, the shortcut still works with only one image. Framing, crop and type are reviewed locally. A 600 PPI export does not invent fine detail. Review the [three-part workflow](docs/disc-design.md) and the [production specifications](docs/production.md).

## Optional AI artwork

The regular studio keeps the artwork in the browser. To use another AI service, copy the suggested prompt, generate an image and paste or upload it. The optional local OpenAI service uses a separate API key and billing, with explicit consent before sending a prompt or reference image. It is unavailable on the static GitHub Pages site. See the [AI guide](docs/ai.md).

## Run or deploy

- Run a local static server: `python3 -m http.server 8080 --bind 127.0.0.1`, then open <http://127.0.0.1:8080/>.
- Build the offline HTML: run `node build-offline.cjs` with Node.js 18 or later.
- In this repository, GitHub Pages uses [the existing GitHub Actions workflow](.github/workflows/static.yml). Under **Settings → Pages → Source**, choose **GitHub Actions**. Push to `main` or trigger **Deploy static content to Pages** manually. Use the URL reported by the successful Pages deployment. Do not commit API keys, private art or output packages.

The implementation is independent and does not distribute the reference project's game artwork, fonts, templates or program bundles. See [engineering notes](docs/engineering.md) and the [Lucide license](assets/LUCIDE-LICENSE.txt).
