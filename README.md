# BigQuery Release Notes Hub 🚀

A modern, responsive, and aesthetically polished dark-themed dashboard built to aggregate, search, filter, and share Google Cloud BigQuery release notes. 

This application fetches updates from Google's official BigQuery Atom release feed, processes complex entry bodies into discrete release cards, provides instant type/keyword filters, and implements a custom X/Twitter post composer complete with a pixel-perfect post preview and character length computation.

---

## ✨ Features

- **Automated RSS/Atom Ingest**: Automatically pulls latest releases from Google Cloud Docs Feed.
- **Granular Updates Segmentation**: Parses composite XML entries and splits them by `<h3>` tags into unique, clean release cards.
- **Caching & Resilience**: Implements an in-memory cache to bypass Google server rate limits, falling back automatically to cached notes if fetch timeouts or errors occur.
- **Dynamic Search & Badges**: Instantly filter updates by text keywords or specific update categories (Features, Changes, Issues, Breaking, Announcements).
- **Post Composer Modal**: Creates pre-formatted social post drafts to X/Twitter, including:
  - Precise character counter calculations conforming to Twitter's URL-weight definitions (each URL is exactly 23 characters).
  - Clean HTML-to-text text conversions.
  - "Copy to Clipboard" utility and a target Web Intent redirect.
- **Skeletal Loaders & Glassmorphism Design**: Sleek typography, fluid glows, micro-interaction buttons, and skeletal layouts during loading cycles.

---

## 🛠️ Tech Stack

- **Backend**: Python, Flask, `requests`, `BeautifulSoup4` (HTML Parser), `xml.etree` (XML Parser).
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (Custom Dark Mode & Grid Styling), Vanilla JavaScript (State Management), Lucide Icons.

---

## 📂 Project Structure

```text
bq-releases-notes/
├── app.py                  # Flask Application server (Feed Parsing & API routes)
├── requirements.txt        # Backend dependencies
├── README.md               # Project documentation
├── templates/
│   └── index.html          # Main application Single Page Application template
└── static/
    ├── css/
    │   └── style.css       # Custom layout, glows, scrollbars, and modal styling
    └── js/
        └── main.js         # Frontend state management, filters, and Tweet logic
```

---

## 🚀 Getting Started

### Prerequisites
- Python 3.8 or higher.
- `pip` package manager.

### Installation

1. **Clone the Repository** (or navigate to the workspace directory):
   ```bash
   cd bq-releases-notes
   ```

2. **Set up a Virtual Environment**:
   ```bash
   # Create a virtual environment
   python -m venv venv
   
   # Activate on Windows:
   venv\Scripts\activate
   
   # Activate on macOS/Linux:
   source venv/bin/activate
   ```

3. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

### Running the Application

1. Start the Flask development server:
   ```bash
   python app.py
   ```

2. Open your web browser and navigate to:
   ```text
   http://127.0.0.1:5000/
   ```

---

## 📝 Usage

- **Refresh Feed**: Click the **Refresh** button in the header to bypass the cache and fetch updates directly from Google.
- **Keyword Search**: Type terms (e.g., `UDF`, `Gemini`, `pricing`) into the search bar to filter release card contents live.
- **Category Filter**: Click on badge categories (e.g., `Features`, `Breaking`) to isolate only updates matching that metadata.
- **Draft Post**: Click **Tweet** on any card or select an update to trigger the bottom action bar. This opens the X Post Composer preview to modify the text draft, copy it, or redirect to Twitter.
