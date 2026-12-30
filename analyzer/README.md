# Worksurface File Analyzer

Reads your files on your own computer with Qwen 3.5, summarises them, and suggests form entries to the worksurface. Original files are never changed.

## Set up (Mac)

1. Install Ollama from ollama.com and open it.
2. Install Python 3 from python.org if `python3 --version` shows nothing or a version below 3.9.
3. Put the two `.py` files in one folder, open Terminal there and run:

```bash
ollama pull qwen3.5:4b
ollama pull nomic-embed-text
pip3 install pypdf openpyxl      # optional: PDF and Excel support
python3 test_worksurface.py      # should end with OK (uses a stand-in, no model needed)
```

## First run

Start with a folder of 5 to 10 files.

```bash
python3 worksurface_analyzer.py add-project "Buffalo Hotel" "Hotel in Hoima: rooms, guests, staff, suppliers"
python3 worksurface_analyzer.py scan ~/Documents/ws-test
python3 worksurface_analyzer.py orbit "Buffalo Hotel"
python3 worksurface_analyzer.py confirm 3 "Buffalo Hotel"     # 3 = file_id from the list
python3 worksurface_analyzer.py reject 4 "Buffalo Hotel"
python3 worksurface_analyzer.py suggest "Buffalo Hotel" "client"
```

For tasks, add `--kind task` to `add-project`. A clear, specific description gives better matching.

## How files are sorted

| Orbit | Meaning | Used for suggestions |
|---|---|---|
| candidate | A candidate file: matches the project at or above the threshold | Yes |
| confirmed | You approved it | Yes, ranked higher |
| rejected | You refused it; later scans keep it that way | No |
| outside | Below the threshold | No |

**Tune the threshold.** 0.60 is a starting guess. Look at the scores from `orbit`, pick a value between the related and unrelated files, then run:

```bash
export WS_THRESHOLD=0.68
python3 worksurface_analyzer.py relink
```

## Automatic analysis

While `serve` runs, files are read and summarised as soon as they arrive. Nobody has to press anything:

- **Uploaded files.** A file added in the File guide panel, the app's Library ("Add local files") or Studio page 11 is copied to `~/.worksurface/inbox` and analysed at once. Uploads never overwrite: a second `notes.md` becomes `notes-1.md`. Only readable types are accepted, files whose names suggest passwords or keys are refused, and the limit is 25 MB.
- **Watched folders.** The folders named after `serve` are checked every 30 seconds. Only new or changed files are read; an unchanged file is not even opened again.
- **Failed files** (for example a scanned PDF without text) are not retried every 30 seconds. They are tried again when the file changes, or when someone presses **Update from folders**.
- **If Ollama is closed**, the panel shows the problem, nothing is marked broken, and the work resumes on the next check once Ollama is open again.

Options: `--every 60` checks folders every 60 seconds, and `--every 0` reads only uploads and **Update** presses. `--inbox <folder>` keeps uploads elsewhere. `--no-upload` refuses uploads and reads only the named folders.

## Sensitive text

Each file is checked on arrival for private keys, password or secret lines (`password: …`, `api_key = …`), access tokens and Ugandan national ID numbers. That text:

- is replaced by `[hidden]` before Qwen reads the file, so the model never sees it;
- is never stored in the database, either as a fact or in the summary;
- marks the file **Sensitive**. Its facts are offered only after a person confirms the file for the project.

This is a pattern check. It catches common forms but not every secret, so still keep private folders out of `serve`.

## Connect the worksurface

The File guide panel is already built into Worksurface. It is on portal page 11 (Tools, files & evidence), in the working app's Library view, and on page 11 of Streamlit Studio when Studio runs on your own computer.

1. Get your token. It is printed on your screen only: never paste it into a chat, an issue or GitHub.

```bash
python3 worksurface_analyzer.py token
```

2. Start the service with the folders it may read, and the web address that may call it:

```bash
python3 worksurface_analyzer.py serve ~/Documents/ws-test --origin https://katahoirekenneth-afk.github.io
```

`--origin` is the scheme and host only, with no path. Add one `--origin` for each address you use, for example `--origin http://localhost:8000` for a local copy of the site. Streamlit Studio run locally needs no `--origin`, because it calls the service from Python.

3. Open https://katahoirekenneth-afk.github.io/worksurface-platform/guide/library/#file-guide, keep the address `http://127.0.0.1:8765`, paste the token and press **Connect**. If the browser asks to let the site reach devices on your local network, allow it. Use Chrome, Edge or Firefox; some browsers and the Claude artifact preview block a public page from calling your computer.

The panel shows each suggestion with its file and quote, and offers **Copy**. It never fills a field by itself. The token stays in that browser tab only.

| Call | Purpose |
|---|---|
| `GET /status` | Counts, errors, whether a scan is running |
| `GET /projects`, `POST /projects` `{name, description, kind}` | List or add |
| `POST /scan` | Check the folders named in `serve` now (also retries failed files) |
| `POST /upload` (raw file bytes; name in the `X-Filename` header, URL-encoded) | Keep a copy in the inbox and analyse it at once |
| `GET /orbit?project=1` | Files linked to a project |
| `POST /orbit` `{file_id, project_id, orbit}` | Confirm, reject or reset to candidate (`beta` is still accepted from older clients) |
| `GET /suggest?project=1&field=client&typed=Buf` | Options for a form field |

## Lite custom model

```bash
ollama pull qwen3.5:2b-q4_K_M
ollama create worksurface-lite -f Modelfile
ollama run worksurface-lite                       # chat with your assistant
```

To try the lite size for file analysis, without touching your main database:

```bash
WS_HOME=~/.worksurface-lite WS_MODEL=qwen3.5:2b-q4_K_M python3 worksurface_analyzer.py add-project "Buffalo Hotel" "Hotel in Hoima: rooms, guests, staff, suppliers"
WS_HOME=~/.worksurface-lite WS_MODEL=qwen3.5:2b-q4_K_M python3 worksurface_analyzer.py scan ~/Documents/ws-test
WS_HOME=~/.worksurface-lite WS_MODEL=qwen3.5:2b-q4_K_M python3 worksurface_analyzer.py orbit "Buffalo Hotel"
```

Compare with the 4B results on the same files. The analyzer sends its own instructions, so the Modelfile changes chat only.

## Words used here

A **candidate file** matches a project closely enough for its facts to be offered. Until 29/12/2026 this was called the "beta orbit"; it was renamed so it no longer clashes with β (process, earned value) in `calc-core.js` and the Modelfile.

The first time the new version opens an older database, it saves a copy as `backup-before-candidate-rename-<date>.db` in `~/.worksurface`, then changes every `beta` link to `candidate`. Confirmed, rejected and outside links are unchanged, and the history keeps its old entries as they were written. The API still accepts `beta` from older clients and stores it as `candidate`.

## Tests

- `python3 test_worksurface.py`: the analyzer itself, with a stand-in for Ollama.
- `analyzer/demo_fixture.py`: a stand-in service with three sample files, used by `tests/browser-file-guide.cjs` and `streamlit_app/tests/test_file_guide.py`. One sample holds HTML, to prove the panels show file content as text.

## Database

Everything is in `~/.worksurface/worksurface.db` (SQLite): `projects`, `files`, `facts`, `links`, `history`. Only new or changed files are re-read. Run `backup` before big changes. The database holds summaries and facts from your files, so protect it as you would the files.

## Limits

- Long files: only about the first 34,000 characters are read. `coverage` shows the share read; raise `WS_MAX_CHUNKS` for more.
- Scanned PDFs need OCR first. Images are not read.
- Each fact must have a quote found in the file, but its label or the summary can still be wrong.
- Files whose names suggest passwords, tokens or keys are skipped, and common secrets inside files are hidden (see Sensitive text). Neither check is complete, so keep private folders out of the scan.
- `--host 0.0.0.0` lets other devices connect, but traffic is unencrypted and everyone with the token has full access. It is not a multi-user system.
- With 16 GB of memory you can try `export WS_MODEL=qwen3.5:9b`.

## Team server (built, not yet deployed)

`team_server.py` runs the same analysis for every signed-in member of REI's organizations on one machine. Sign-in, organizations and roles come from Supabase, and each organization has its own folder and database. See `docs/QWEN_HOSTING_PLAN.md` for the plan, set-up and open questions, and run its tests with `python3 test_team_server.py`.

## If a file is not summarised

The File guide panel's **Recently read files** list shows every file Qwen has read with its summary, or the reason it could not be read, whether or not it matches a project. Check in this order:

1. **Is the page connected?** Files added in the Library before you connect are kept in the browser only. The app now says "Added to the library only, not summarised" when that happens. Connect with the address and token from `python3 worksurface_analyzer.py token`, then add the file again.
2. **Are you on a page that can reach your computer?** The Claude artifact preview and the public Streamlit app cannot. Use the live site (`https://katahoirekenneth-afk.github.io/worksurface-platform/guide/library/#file-guide`) or the app opened from your own computer.
3. **Is the analyzer running?** `python3 worksurface_analyzer.py serve --origin https://katahoirekenneth-afk.github.io` must stay open in a terminal.
4. **Is Ollama running, with the model installed?** If not, the panel's status line says so in red: "The model qwen3.5:4b is not installed … run: ollama pull qwen3.5:4b". Files wait and are read as soon as the model is there.
5. **Too slow?** A file that takes longer than `WS_TIMEOUT` seconds (900 by default) is listed as "Could not be summarised: Qwen did not finish within …". Use a smaller model (`WS_MODEL=qwen3.5:2b-q4_K_M`) or a longer limit, then press **Try again**.
6. **Analysed but not linked?** A summarised file that matches no project shows "Not linked to a project yet". Add a project or task whose description uses the file's words.

