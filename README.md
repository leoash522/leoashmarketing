# ashir ejaz — portfolio

Portfolio site of Muhammad Ashir Ejaz, brand, mascot and UI/UX designer in Faisalabad.
Behance: https://www.behance.net/minimalogo

Plain HTML, CSS and JavaScript. There is no build step.

## Put it online with GitHub Pages
1. Upload every file in this folder to the repository (keep the folders as they are).
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, branch **main**, folder **/ (root)**, and save.
4. After a minute the site is live at `https://<your-username>.github.io/<repository-name>/`.

## Open it on your own computer
Opening `index.html` by double-clicking does not work, because the 3D model needs a web server.
In a terminal inside this folder run:

```
python3 -m http.server 8000
```

Then open http://localhost:8000

## Credits
- 3D rendering: [three.js](https://threejs.org) (MIT licence, in `assets/vendor/three`)
- Line drawings: Hairline (licence in `assets/vendor/hairline`)
- Font: Instrument Sans from Google Fonts
