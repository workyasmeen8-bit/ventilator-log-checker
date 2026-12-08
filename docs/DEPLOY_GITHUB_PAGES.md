# Deploying to GitHub Pages

The app is plain static files. No build step, no server, no external requests (ExcelJS and JSZip are bundled in `libs/`).

1. Create a GitHub repository (public, or private if your plan supports Pages on private repos).
2. Upload the **contents** of this folder to the repository root so `index.html` sits at the top level next to `css/`, `js/` and `libs/`. (`docs/` and `tests/` are optional; they are not needed to run the site.)
   - Web upload: *Add file → Upload files*, drag the files and folders in, commit.
   - Or with git: `git init && git add . && git commit -m "Ventilator Log Checker" && git branch -M main && git remote add origin <repo-url> && git push -u origin main`
3. In the repository open **Settings → Pages**. Under *Build and deployment* choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
4. After a minute the site is live at `https://<your-user>.github.io/<repo-name>/`. The first deployment can take a few minutes.
5. To update, commit the changed files; Pages redeploys automatically.

Notes
- All paths are relative, so the site works under the `/<repo-name>/` sub-path.
- Data is stored in each user's own browser (IndexedDB) and never leaves it. Different browsers, profiles and devices do not share data, so use **Export JSON backup** and **Restore**.
- Works in current Chrome and Edge. Open the site over `https://` (GitHub Pages does) or `http://localhost`.
- To test locally: `python3 -m http.server` in this folder, then open `http://localhost:8000`.
