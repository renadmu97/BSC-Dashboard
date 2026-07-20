# Tawuniya Balance Score Card Dashboard

Interactive BSC dashboard for Health Division CEO & N-2 leaders.

## Features
- Leader Scorecard with KPI breakdown by category
- All Leaders Comparison view
- Monthly trend chart
- Category achievement cards (Financial, Customer, Internal Process, People)
- Responsive search/filter
- Month slicer (Jan–May)

## Deploy to GitHub Pages

### Step 1: Create GitHub account
Go to https://github.com and sign up (free).

### Step 2: Create new repository
1. Click the **+** icon (top right) → **New repository**
2. Repository name: `bsc-dashboard`
3. Set to **Public**
4. Click **Create repository**

### Step 3: Upload files
1. Click **uploading an existing file** link on the new repo page
2. Drag and drop ALL files from this folder:
   - `index.html`
   - `style.css`
   - `app.js`
   - `data.json`
   - `README.md`
3. Click **Commit changes**

### Step 4: Enable GitHub Pages
1. Go to repository **Settings** tab
2. Click **Pages** in the left sidebar
3. Under **Source**, select **Deploy from a branch**
4. Branch: **main**, folder: **/ (root)**
5. Click **Save**

### Step 5: Access your dashboard
Wait 1–2 minutes, then your dashboard is live at:
```
https://YOUR_GITHUB_USERNAME.github.io/bsc-dashboard
```

## Update data monthly
1. Open `data.json` in GitHub (click the file → edit pencil icon)
2. Replace with new exported JSON data
3. Commit → dashboard updates automatically within seconds

## Data format
Each row in `data.json`:
```json
{
  "month": "Jan",
  "leader": "Health CEO",
  "kpi1": "GWP",
  "kpi2": "GWP - Health",
  "target": 6636,
  "weight": 0.15,
  "actual": 7748,
  "direction": "Higher Better"
}
```
