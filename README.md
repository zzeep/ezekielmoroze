# Personal site

Your content lives in `content/` and `files/`. Edit there, commit to `main`, and the site republishes itself in a minute or two. You can do all of it in the browser on github.com, using the pencil icon to edit and **Add file > Upload files** to upload.

## Updating the site

| To change | Do this |
| --- | --- |
| Bio, email, profile links, headshot | Edit `content/bio.md`. The headshot is cropped to a circle from the top of the image, so center your face in the upper part |
| Publications | Paste a BibTeX entry into `content/publications.bib` |
| CV page | Edit `content/cv.yaml`. Its publication list fills itself |
| CV as a PDF | Upload it as `files/cv.pdf`. A download button appears |
| Research projects | Edit a file in `content/research/`, or copy `_template.md` to a new name |
| Colors and fonts | The block at the top of `src/styles/site.css` |

### Adding a publication

Paste the BibTeX from the journal, Zotero or Google Scholar anywhere in `content/publications.bib`. Entries sort themselves, newest first. These extra lines are optional:

```bibtex
  summary = {One or two plain sentences on what you found.},
  equal   = {Yip, Moroze},
  note    = {In press},
  preprint = {https://doi.org/10.1101/...},
  pdf     = {papers/my-paper.pdf},
  code    = {https://github.com/you/repo},
  data    = {https://...},
  poster  = {papers/my-poster.pdf},
```

Put PDFs in `files/papers/` first. Check that the journal lets you host its PDF. Many allow only the accepted manuscript.

When a preprint or in-press paper is published, edit its entry instead of adding a second one: update `journal`, `year` and `doi`, and delete `note`.

If you work on your own computer, `npm run add-paper -- 10.3389/fpsyg.2026.1768533` fetches an entry by DOI for you.

### If a deployment fails

The live site stays as it was. Open the **Actions** tab, click the red run, and read the last lines of the build step. Content mistakes are explained in plain words, with the file and entry.

## First-time setup

1. On GitHub, create an empty public repository named `YOUR-USERNAME.github.io`.
2. In that repository, open **Settings > Pages** and set **Source** to **GitHub Actions**. Do this before pushing.
3. In a terminal, from this folder:

   ```sh
   git init -b main
   git add .
   git commit -m "First version"
   git remote add origin https://github.com/YOUR-USERNAME/YOUR-USERNAME.github.io.git
   git push -u origin main
   ```

Your site appears at `https://YOUR-USERNAME.github.io`. Use git for this first push, since dragging the folder into the browser can skip the hidden `.github` folder that does the publishing.

## Connecting your domain

1. In the repository, open **Settings > Pages > Custom domain**, enter the domain (for example `yourname.com`), and save. Do this before the next step, so nobody else can claim the domain on GitHub Pages.
2. Where you bought the domain, remove any parking records and add these DNS records:

   | Type | Name | Value |
   | --- | --- | --- |
   | A | @ | 185.199.108.153 |
   | A | @ | 185.199.109.153 |
   | A | @ | 185.199.110.153 |
   | A | @ | 185.199.111.153 |
   | CNAME | www | YOUR-USERNAME.github.io |

3. Wait for the DNS check in **Settings > Pages** to pass, which can take up to a day, then tick **Enforce HTTPS**.
4. In the **Actions** tab, open **Deploy site** and choose **Run workflow**. This rebuilds the site with the new address in its links.

You do not need a `CNAME` file.

## Previewing on your computer

Install [Node.js](https://nodejs.org) 24, then run `npm install` once and `npm run dev`. Open http://localhost:4321.
