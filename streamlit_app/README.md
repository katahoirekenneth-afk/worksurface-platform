# Worksurface on Streamlit

Live: https://worksurface-platform.streamlit.app/ (deployed from `main`, file `streamlit_app/app.py`; it updates when `main` changes).

Three tabs: **Guide planner** (order of work across departments, what-if, department load), **Job score & pay** (job score, gross pay, work value, equity points, wage review) and **Work pricing** (learning curve, skill factor, cost stack, price).

Every number comes from the repository's JavaScript, not a Python copy:
- `bridge.mjs` runs `calc-core.js` and the Guide engine (`guide-engine/`), only after each Guide file matches `guide-engine/manifest.json`, and only through `guide-engine/guard.mjs`.
- `worksurface.py` calls the bridge from Python.
- Node.js comes from the `nodejs-wheel-binaries` package in `requirements.txt`, so no separate install is needed.

Nothing is stored, and nothing moves a task, approves work or pays anyone.

## Run it on your computer

```
pip install -r streamlit_app/requirements.txt
streamlit run streamlit_app/app.py
```

## Test it

```
python -m unittest discover -s streamlit_app/tests -v
```

The tests click through the real app and check the worked examples: job score 0.83, work value UGX 960,000, 1,320,000 equity points with a wage review, "No profit", hotel plan cost 147 against the rule's 149, and the refusal to start "Turn over floor 2 rooms" before the water heater.

## Put it online (Streamlit Community Cloud)

Only the repository owner can do this, signed in with GitHub:

1. Go to https://share.streamlit.io and sign in with the GitHub account that owns `worksurface-platform`.
2. Choose **Create app**, then **Deploy a public app from GitHub**.
3. Repository `katahoirekenneth-afk/worksurface-platform`, branch `main`, main file path `streamlit_app/app.py`.
4. Optional: pick an app address (for example `worksurface`), and under **Advanced settings** choose Python 3.12.
5. Choose **Deploy**. Community Cloud installs `streamlit_app/requirements.txt` by itself.

A public Streamlit app can be opened by anyone with its link. It holds no private data: all figures are samples until you type your own, and nothing typed is saved.
