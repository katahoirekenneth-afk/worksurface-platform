# File Analyzer review and integration (29/12/2026)

Reviewed: `worksurface_analyzer.py` (two versions; the newer one, with `num_predict` 3000, is kept), `test_worksurface.py`, `Modelfile`, and two READMEs (the newer one, with the lite model section, is kept). These files were supplied by the owner and treated as data. They are now in `analyzer/`.

## What it does well
- Files stay on the owner's computer. The service listens on 127.0.0.1 by default, needs a random bearer token (stored with mode 600), compares it in constant time, and allows browser calls only from origins named with `--origin`.
- Facts are grounded: a fact is kept only if its quote is really in the file and contains the value. Invented values are dropped (the test proves it).
- The model is told that file content is data, and its answer is validated in Python, with one retry.
- Your own Confirm and Reject decisions survive every rescan and threshold change.
- If Ollama is off, a scan stops without marking files broken, and suggestions fall back to keyword matching.
- Original files are never written. Symlinks, hidden folders and files whose names suggest secrets are skipped.
- The Qwen tags in the files (`qwen3.5:4b`, `qwen3.5:2b-q4_K_M`, `qwen3.5:9b`) and `nomic-embed-text` exist in the Ollama library (checked 29/12/2026).

## Changes made
1. Public-site preflight: when the portal on github.io calls `127.0.0.1`, Chrome asks first (`Access-Control-Request-Private-Network`). The service now answers that preflight for allowed origins only, and lets browsers cache it for 10 minutes. Test added.
2. A negative `Content-Length` made the server wait for ever on that request. It now answers 400. Test added.
3. The README's connection steps now point at the real portal origin, explain the token, and describe the built-in panels instead of a code snippet to copy.

## Integration
- `portal/file-guide-panel.mjs`: one panel, used on portal page 11 (`#file-guide`) and in the working app's Library view. Connect, status, update from folders, projects and tasks, linked files with Confirm / Reject / Undo, and suggestions with file, quote and a Copy button. It never fills a field. The token is kept in that browser tab only and sent only to the address typed. All file content is set as text, never HTML.
- Pages 09, 12 and 16 (and 07) link to it from their Input → process → output section.
- `streamlit_app/file_guide.py`: Studio page 11, calling the service from Python on loopback only (any other host is refused, so the public Streamlit server cannot be turned into a fetcher). File content is shown with `st.text` / `st.code`, never Markdown.
- Tests: `analyzer/test_worksurface.py` in CI on Python 3.9 and 3.12; `tests/browser-file-guide.cjs` (portal page and app, 1280 and 400 px, wrong token, decisions, suggestions, copy, unreachable help, an HTML sample that must stay text); `streamlit_app/tests/test_file_guide.py`. All use `analyzer/demo_fixture.py`, a stand-in with no model and no real files.

## Open points for the owner
- **Naming (done 29/12/2026).** "Beta orbit" is renamed **candidate file** throughout the analyzer, so β keeps one meaning (process / earned value). Older databases convert on first open, after a backup copy is saved; `beta` is still accepted from older clients.
- **Automatic analysis (added 30/12/2026).** Uploads from the panel, the app's Library and Studio go to an inbox on the owner's computer and are analysed at once; watched folders are checked every 30 seconds. Files containing passwords, keys, tokens or national ID numbers are flagged Sensitive: that text is hidden from the model and never stored, and their facts wait for a person's confirmation. Database version 2 adds `files.mtime` and `files.sensitive` (added in place on first open).
- **Secret filter (now also by content, 30/12/2026).** The content check is pattern-based: common passwords, keys, tokens and national ID numbers are hidden, but an unusual format can still slip through. Keep private folders out of `serve`.
- **Long files.** Only about the first 34,500 characters are read (`coverage` shows it). Facts after that are missed.
- **The Claude artifact cannot reach your computer.** Its preview blocks calls to 127.0.0.1, so in the artifact the panel only shows the set-up help. Use the GitHub Pages site or Studio run locally.
- **Modelfile.** It is for chatting with the assistant (`ollama run worksurface-lite`). The analyzer sends its own instructions, so the Modelfile does not change file analysis.
- **Accuracy.** The quote check proves a value is in the file, not that its label is right (a "budget" could be a quote's total). Suggestions stay advice; the person filling the form decides.
