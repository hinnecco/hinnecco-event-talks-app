import os
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

app = Flask(__name__)

# Cache variables to avoid hammering Google Cloud feeds too often
feed_cache = None

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def parse_feed_content(entry_title, entry_link, html_content, entry_index):
    """
    Parses the HTML content of an entry to extract individual updates.
    Each update is demarcated by an <h3> tag.
    """
    soup = BeautifulSoup(html_content, 'html.parser')
    updates = []
    
    # Find all h3 headers
    headers = soup.find_all('h3')
    
    if not headers:
        # Fallback if no h3 headers found, treat the whole entry as one update
        text_content = soup.get_text().strip()
        updates.append({
            'id': f"entry-{entry_index}-0",
            'date': entry_title,
            'type': 'Update',
            'content_html': str(soup),
            'content_text': text_content,
            'link': entry_link
        })
        return updates

    for i, h3 in enumerate(headers):
        update_type = h3.get_text().strip()
        
        # Collect sibling elements until the next h3
        sibling_html = []
        sibling_text = []
        curr = h3.next_sibling
        while curr and curr.name != 'h3':
            if curr.name:
                sibling_html.append(str(curr))
                sibling_text.append(curr.get_text().strip())
            elif isinstance(curr, str) and curr.strip():
                sibling_html.append(curr)
                sibling_text.append(curr.strip())
            curr = curr.next_sibling
            
        content_html = "".join(sibling_html).strip()
        # Clean up double spacing and extra newlines in plain text
        content_text = " ".join([line.strip() for line in " ".join(sibling_text).splitlines() if line.strip()])
        
        # Generate an anchor if the date has a specific format
        # e.g., "June 23, 2026" can form #June_23_2026
        anchor_date = entry_title.replace(' ', '_').replace(',', '')
        update_link = f"{entry_link}#{anchor_date}" if '#' not in entry_link else entry_link
        
        updates.append({
            'id': f"entry-{entry_index}-{i}",
            'date': entry_title,
            'type': update_type,
            'content_html': content_html,
            'content_text': content_text,
            'link': update_link
        })
        
    return updates

def fetch_and_parse_feed():
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        # Parse XML
        # Atom feed namespace is http://www.w3.org/2005/Atom
        root = ET.fromstring(response.content)
        
        # Atom namespace dictionary
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        all_updates = []
        entries = root.findall('atom:entry', ns)
        
        for idx, entry in enumerate(entries):
            title_node = entry.find('atom:title', ns)
            title = title_node.text if title_node is not None else "Unknown Date"
            
            link_node = entry.find("atom:link[@rel='alternate']", ns)
            if link_node is None:
                link_node = entry.find("atom:link", ns)
            link = link_node.attrib.get('href', '') if link_node is not None else ""
            
            content_node = entry.find('atom:content', ns)
            content_html = content_node.text if content_node is not None else ""
            
            # Parse individual updates from this entry
            entry_updates = parse_feed_content(title, link, content_html, idx)
            all_updates.extend(entry_updates)
            
        updated_node = root.find('atom:updated', ns)
        updated_at = updated_node.text if updated_node is not None else ""
        
        return {
            'success': True,
            'updates': all_updates,
            'updated_at': updated_at
        }
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    global feed_cache
    
    if feed_cache is None or force_refresh:
        data = fetch_and_parse_feed()
        if data['success']:
            feed_cache = data
        else:
            # If fetch fails and we have cached data, fallback to cache instead of showing error
            if feed_cache is not None:
                return jsonify({
                    'success': True,
                    'updates': feed_cache['updates'],
                    'updated_at': feed_cache['updated_at'],
                    'warning': f"Failed to refresh feed ({data['error']}). Showing cached version."
                })
            return jsonify(data), 500
            
    return jsonify(feed_cache)

if __name__ == '__main__':
    app.run(debug=True, port=5000)
