/**
 * BigQuery Release Notes Hub - Frontend Logic
 * Implements modern UI controls, caching, search/filtering, selection mechanics,
 * and custom X/Twitter post composer with simulated preview.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Application State
    const state = {
        updates: [],
        filteredUpdates: [],
        selectedUpdateId: null,
        activeTypeFilter: 'all',
        searchQuery: '',
        lastUpdatedStr: ''
    };

    // DOM Elements
    const elements = {
        btnRefresh: document.getElementById('btn-refresh'),
        btnExportCsv: document.getElementById('btn-export-csv'),
        themeToggleBtn: document.getElementById('theme-toggle'),
        lastUpdated: document.getElementById('last-updated'),
        searchInput: document.getElementById('search-input'),
        searchClear: document.getElementById('search-clear'),
        filtersContainer: document.getElementById('filters-container'),
        loadingSkeletons: document.getElementById('loading-skeletons'),
        errorState: document.getElementById('error-state'),
        errorMessage: document.getElementById('error-message'),
        btnRetry: document.getElementById('btn-retry'),
        emptyState: document.getElementById('empty-state'),
        btnResetFilters: document.getElementById('btn-reset-filters'),
        notesGrid: document.getElementById('notes-grid'),
        resultsCount: document.getElementById('results-count'),
        mainHeading: document.getElementById('main-heading'),
        
        // Floating Action Bar
        floatingBar: document.getElementById('floating-action-bar'),
        selectionCount: document.getElementById('selection-count'),
        btnDeselect: document.getElementById('btn-deselect'),
        btnTweetSelected: document.getElementById('btn-tweet-selected'),
        
        // Tweet Modal
        tweetModal: document.getElementById('tweet-modal'),
        modalClose: document.getElementById('modal-close'),
        btnModalCancel: document.getElementById('btn-modal-cancel'),
        tweetTextarea: document.getElementById('tweet-textarea'),
        tweetPreviewText: document.getElementById('tweet-preview-text'),
        charCounter: document.getElementById('char-counter'),
        btnCopyTweet: document.getElementById('btn-copy-tweet'),
        btnPublishTweet: document.getElementById('btn-publish-tweet'),
        
        // Info Banner
        infoBanner: document.getElementById('info-banner'),
        infoBannerText: document.getElementById('info-banner-text'),
        
        // Toast Container
        toastContainer: document.getElementById('toast-container')
    };

    // Initialize UI
    init();

    function init() {
        const savedTheme = localStorage.getItem('theme') || 'dark';
        document.documentElement.setAttribute('data-theme', savedTheme);
        renderSkeletons();
        fetchReleases(false);
        setupEventListeners();
    }

    // ==========================================================================
    // Event Listeners Setup
    // ==========================================================================
    function setupEventListeners() {
        // Theme Toggle
        elements.themeToggleBtn.addEventListener('click', toggleTheme);

        // Refresh & Retry
        elements.btnRefresh.addEventListener('click', () => fetchReleases(true));
        elements.btnRetry.addEventListener('click', () => fetchReleases(true));

        // Export CSV
        elements.btnExportCsv.addEventListener('click', exportFilteredToCSV);

        // Search Input
        elements.searchInput.addEventListener('input', (e) => {
            state.searchQuery = e.target.value.toLowerCase().trim();
            elements.searchClear.style.display = state.searchQuery ? 'flex' : 'none';
            applyFilters();
        });

        elements.searchClear.addEventListener('click', () => {
            elements.searchInput.value = '';
            state.searchQuery = '';
            elements.searchClear.style.display = 'none';
            applyFilters();
            elements.searchInput.focus();
        });

        // Category Filter Buttons
        elements.filtersContainer.addEventListener('click', (e) => {
            const btn = e.target.closest('.filter-badge');
            if (!btn) return;

            // Remove active class from all badges
            elements.filtersContainer.querySelectorAll('.filter-badge').forEach(b => b.classList.remove('active'));
            // Add active class to clicked badge
            btn.classList.add('active');

            state.activeTypeFilter = btn.dataset.type;
            applyFilters();
        });

        // Clear All Filters
        elements.btnResetFilters.addEventListener('click', resetFilters);

        // Banner Close Button
        elements.infoBanner.querySelector('.banner-close').addEventListener('click', () => {
            elements.infoBanner.style.display = 'none';
        });

        // Floating Bar Deselect
        elements.btnDeselect.addEventListener('click', clearSelection);

        // Tweet Selected from Bar
        elements.btnTweetSelected.addEventListener('click', () => {
            if (state.selectedUpdateId) {
                const update = state.updates.find(u => u.id === state.selectedUpdateId);
                if (update) openTweetModal(update);
            }
        });

        // Modal Close Events
        elements.modalClose.addEventListener('click', closeTweetModal);
        elements.btnModalCancel.addEventListener('click', closeTweetModal);
        elements.tweetModal.addEventListener('click', (e) => {
            if (e.target === elements.tweetModal) closeTweetModal();
        });

        // Textarea Input for Character Count & Live Preview
        elements.tweetTextarea.addEventListener('input', (e) => {
            updateTweetPreview(e.target.value);
        });

        // Copy Tweet Text
        elements.btnCopyTweet.addEventListener('click', copyTweetToClipboard);

        // Publish to Twitter/X
        elements.btnPublishTweet.addEventListener('click', publishTweet);
    }

    // ==========================================================================
    // Fetch Data from Server
    // ==========================================================================
    async function fetchReleases(forceRefresh = false) {
        setLoadingState(true);
        clearSelection();
        
        try {
            const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
            const response = await fetch(url);
            
            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.error || 'Network response was not ok');
            }
            
            const data = await response.json();
            state.updates = data.updates;
            
            // Format Last Updated Text
            if (data.updated_at) {
                const updatedDate = new Date(data.updated_at);
                // Human readable formatted date
                state.lastUpdatedStr = `Feed updated: ${updatedDate.toLocaleDateString()} ${updatedDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
            } else {
                state.lastUpdatedStr = 'Feed updated recently';
            }
            elements.lastUpdated.textContent = state.lastUpdatedStr;

            // Handle Warnings (e.g. backend fell back to cache)
            if (data.warning) {
                showInfoBanner(data.warning);
                showToast(data.warning, 'warning');
            } else {
                elements.infoBanner.style.display = 'none';
                if (forceRefresh) {
                    showToast('Release notes successfully refreshed!', 'success');
                }
            }

            // Normal rendering
            elements.errorState.style.display = 'none';
            applyFilters();
            
        } catch (error) {
            console.error('Error fetching release notes:', error);
            elements.notesGrid.style.display = 'none';
            elements.emptyState.style.display = 'none';
            elements.errorState.style.display = 'flex';
            elements.errorMessage.textContent = error.message || 'Could not fetch feed. Please try again.';
            showToast('Failed to load release notes.', 'error');
        } finally {
            setLoadingState(false);
        }
    }

    function setLoadingState(isLoading) {
        if (isLoading) {
            elements.btnRefresh.classList.add('loading');
            elements.btnRefresh.disabled = true;
            elements.loadingSkeletons.style.display = 'grid';
            elements.notesGrid.style.display = 'none';
            elements.emptyState.style.display = 'none';
            elements.errorState.style.display = 'none';
        } else {
            elements.btnRefresh.classList.remove('loading');
            elements.btnRefresh.disabled = false;
            elements.loadingSkeletons.style.display = 'none';
        }
    }

    // ==========================================================================
    // Filter and Search Logic
    // ==========================================================================
    function applyFilters() {
        state.filteredUpdates = state.updates.filter(update => {
            // Filter by Type
            const matchesType = state.activeTypeFilter === 'all' || 
                               update.type.toLowerCase() === state.activeTypeFilter.toLowerCase();
            
            // Filter by Search Query
            const matchesSearch = !state.searchQuery || 
                                 update.content_text.toLowerCase().includes(state.searchQuery) ||
                                 update.type.toLowerCase().includes(state.searchQuery) ||
                                 update.date.toLowerCase().includes(state.searchQuery);
            
            return matchesType && matchesSearch;
        });

        renderUpdates();
    }

    function resetFilters() {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.searchClear.style.display = 'none';
        
        elements.filtersContainer.querySelectorAll('.filter-badge').forEach(b => {
            if (b.dataset.type === 'all') b.classList.add('active');
            else b.classList.remove('active');
        });
        state.activeTypeFilter = 'all';
        
        applyFilters();
        showToast('Filters cleared', 'success');
    }

    // ==========================================================================
    // Render Functions
    // ==========================================================================
    function renderSkeletons() {
        let html = '';
        for (let i = 0; i < 6; i++) {
            html += `
                <div class="skeleton-card">
                    <div class="card-header">
                        <div class="skeleton-badge"></div>
                        <div class="skeleton-circle"></div>
                    </div>
                    <div class="skeleton-body">
                        <div class="skeleton-text short"></div>
                        <br/>
                        <div class="skeleton-text full"></div>
                        <div class="skeleton-text long"></div>
                        <div class="skeleton-text medium"></div>
                    </div>
                </div>
            `;
        }
        elements.loadingSkeletons.innerHTML = html;
    }

    function renderUpdates() {
        const count = state.filteredUpdates.length;
        elements.resultsCount.textContent = `${count} ${count === 1 ? 'update' : 'updates'}`;
        
        if (state.activeTypeFilter !== 'all') {
            elements.mainHeading.textContent = `${state.activeTypeFilter} Updates`;
        } else {
            elements.mainHeading.textContent = 'Latest Updates';
        }

        if (count === 0) {
            elements.notesGrid.style.display = 'none';
            elements.emptyState.style.display = 'flex';
            return;
        }

        elements.emptyState.style.display = 'none';
        elements.notesGrid.style.display = 'grid';

        const cardsHTML = state.filteredUpdates.map(update => {
            const isSelected = state.selectedUpdateId === update.id;
            const badgeClass = getBadgeClass(update.type);
            
            return `
                <div class="update-card ${isSelected ? 'selected' : ''}" data-id="${update.id}" data-type="${update.type}">
                    <div class="card-header">
                        <div class="card-metadata">
                            <span class="badge ${badgeClass}">${update.type}</span>
                            <span class="card-date">${update.date}</span>
                        </div>
                        <button class="card-selector" aria-label="Select update" data-id="${update.id}">
                            <i data-lucide="check"></i>
                        </button>
                    </div>
                    <div class="card-body">
                        ${update.content_html}
                    </div>
                    <div class="card-footer">
                        <button class="btn-card-action btn-copy-trigger" data-id="${update.id}" title="Copy update content to clipboard">
                            <i data-lucide="copy" style="width:14px; height:14px;"></i>
                            <span>Copy</span>
                        </button>
                        <button class="btn-card-action btn-tweet-trigger" data-id="${update.id}">
                            <i data-lucide="twitter" style="width:14px; height:14px;"></i>
                            <span>Tweet</span>
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        elements.notesGrid.innerHTML = cardsHTML;
        
        // Re-initialize Lucide Icons on newly created HTML elements
        lucide.createIcons();

        // Add Card Click Listeners for Selection and Quick Actions
        elements.notesGrid.querySelectorAll('.update-card').forEach(card => {
            card.addEventListener('click', (e) => {
                // If user clicked an anchor link, don't trigger select card
                if (e.target.tagName === 'A' || e.target.closest('a')) {
                    return;
                }
                
                // If user clicked the copy button inside card
                if (e.target.closest('.btn-copy-trigger')) {
                    e.stopPropagation();
                    const updateId = card.dataset.id;
                    const update = state.updates.find(u => u.id === updateId);
                    if (update) {
                        navigator.clipboard.writeText(update.content_text)
                            .then(() => {
                                showToast('Update text copied to clipboard!', 'success');
                            })
                            .catch(err => {
                                console.error('Failed to copy text: ', err);
                                showToast('Failed to copy to clipboard', 'error');
                            });
                    }
                    return;
                }
                
                // If user clicked the tweet button inside card
                if (e.target.closest('.btn-tweet-trigger')) {
                    e.stopPropagation();
                    const updateId = card.dataset.id;
                    const update = state.updates.find(u => u.id === updateId);
                    if (update) openTweetModal(update);
                    return;
                }

                // Normal selection toggle
                const updateId = card.dataset.id;
                toggleSelectCard(updateId);
            });
        });
    }

    function getBadgeClass(type) {
        const t = type.toLowerCase();
        if (t === 'feature') return 'badge-feature';
        if (t === 'announcement') return 'badge-announcement';
        if (t === 'breaking') return 'badge-breaking';
        if (t === 'issue') return 'badge-issue';
        if (t === 'change') return 'badge-change';
        return 'badge-default';
    }

    // ==========================================================================
    // Selection Mechanics
    // ==========================================================================
    function toggleSelectCard(updateId) {
        if (state.selectedUpdateId === updateId) {
            // Deselect
            state.selectedUpdateId = null;
        } else {
            // Select (Single Selection mode)
            state.selectedUpdateId = updateId;
        }
        
        // Redraw to show changes (active class, active check icon)
        renderUpdates();
        updateFloatingBar();
    }

    function clearSelection() {
        state.selectedUpdateId = null;
        renderUpdates();
        updateFloatingBar();
    }

    function updateFloatingBar() {
        if (state.selectedUpdateId) {
            const update = state.updates.find(u => u.id === state.selectedUpdateId);
            elements.selectionCount.textContent = `Selected: Update from ${update.date} (${update.type})`;
            elements.floatingBar.classList.add('visible');
        } else {
            elements.floatingBar.classList.remove('visible');
        }
    }

    // ==========================================================================
    // Tweet Generator and Character Counter
    // ==========================================================================
    function generateDefaultTweet(update) {
        const header = `BigQuery Release (${update.date}) • ${update.type}:\n\n`;
        const footer = `\n\nRead details: ${update.link} #BigQuery #GoogleCloud`;
        
        // Standard Twitter URL counts as 23 characters
        const linkChars = 23;
        // Remaining content structure
        const structureLength = header.length + linkChars + footer.replace(update.link, '').length;
        const maxDescLength = 280 - structureLength - 4; // 4 for padding & "..."
        
        let descText = update.content_text;
        
        // Remove markdown or code blocks look if any, make it cleaner
        descText = descText.replace(/`([^`]+)`/g, '$1'); 
        
        if (descText.length > maxDescLength) {
            descText = descText.substring(0, maxDescLength).trim() + '...';
        }
        
        return `${header}${descText}${footer}`;
    }

    function calculateTweetLength(text) {
        // Twitter counts URLs starting with http or https as exactly 23 characters
        const urlRegex = /https?:\/\/[^\s]+/g;
        let length = text.length;
        
        const urls = text.match(urlRegex) || [];
        urls.forEach(url => {
            length = length - url.length + 23;
        });
        
        return length;
    }

    function openTweetModal(update) {
        const draft = generateDefaultTweet(update);
        elements.tweetTextarea.value = draft;
        updateTweetPreview(draft);
        
        elements.tweetModal.style.display = 'flex';
        document.body.style.overflow = 'hidden'; // Disable page scrolling
        elements.tweetTextarea.focus();
    }

    function closeTweetModal() {
        elements.tweetModal.style.display = 'none';
        document.body.style.overflow = ''; // Enable page scrolling
    }

    function updateTweetPreview(text) {
        // Format URLs in preview to look clickable
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        const formattedText = text.replace(urlRegex, '<a href="$1" target="_blank">$1</a>');
        elements.tweetPreviewText.innerHTML = formattedText;
        
        // Calculate characters left
        const currentLength = calculateTweetLength(text);
        elements.charCounter.textContent = `${currentLength} / 280`;
        
        if (currentLength > 280) {
            elements.charCounter.classList.add('warning');
            elements.btnPublishTweet.disabled = true;
        } else {
            elements.charCounter.classList.remove('warning');
            elements.btnPublishTweet.disabled = false;
        }
    }

    function copyTweetToClipboard() {
        const text = elements.tweetTextarea.value;
        navigator.clipboard.writeText(text)
            .then(() => {
                showToast('Draft copied to clipboard!', 'success');
            })
            .catch(err => {
                console.error('Failed to copy text: ', err);
                showToast('Failed to copy to clipboard', 'error');
            });
    }

    function publishTweet() {
        const text = elements.tweetTextarea.value;
        const tweetLength = calculateTweetLength(text);
        
        if (tweetLength > 280) {
            showToast('Post content exceeds the 280-character limit.', 'error');
            return;
        }
        
        const encodedText = encodeURIComponent(text);
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
        
        window.open(twitterIntentUrl, '_blank', 'width=550,height=420,toolbar=0,status=0');
        closeTweetModal();
        showToast('X Intent opened in new window!', 'success');
    }

    // ==========================================================================
    // UI Helpers (Banner & Toast)
    // ==========================================================================
    function showInfoBanner(message) {
        elements.infoBannerText.textContent = message;
        elements.infoBanner.style.display = 'flex';
    }

    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let icon = 'info';
        if (type === 'success') icon = 'check-circle';
        if (type === 'error') icon = 'x-circle';
        if (type === 'warning') icon = 'alert-triangle';
        
        toast.innerHTML = `
            <i data-lucide="${icon}"></i>
            <span>${message}</span>
        `;
        
        elements.toastContainer.appendChild(toast);
        lucide.createIcons(); // Compile icons
        
        // Trigger show slide animation
        setTimeout(() => toast.classList.add('visible'), 50);
        
        // Remove toast after duration
        setTimeout(() => {
            toast.classList.remove('visible');
            setTimeout(() => toast.remove(), 300); // Wait for transition out
        }, 3500);
    }

    // ==========================================================================
    // Export to CSV Function
    // ==========================================================================
    function exportFilteredToCSV() {
        if (!state.filteredUpdates || state.filteredUpdates.length === 0) {
            showToast('No updates to export', 'warning');
            return;
        }

        const headers = ['ID', 'Date', 'Type', 'Content', 'Link'];
        const csvRows = [headers.join(',')];

        state.filteredUpdates.forEach(update => {
            const values = [
                update.id,
                update.date,
                update.type,
                update.content_text,
                update.link
            ];

            const escapedValues = values.map(val => {
                const cleanText = (val || '').replace(/"/g, '""');
                return `"${cleanText}"`;
            });

            csvRows.push(escapedValues.join(','));
        });

        const csvContent = csvRows.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        
        const timestamp = new Date().toISOString().split('T')[0];
        link.setAttribute('href', url);
        link.setAttribute('download', `bigquery_release_notes_${timestamp}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        showToast(`Exported ${state.filteredUpdates.length} updates to CSV!`, 'success');
    }

    // ==========================================================================
    // Theme Toggle Function
    // ==========================================================================
    function toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        showToast(`Switched to ${newTheme === 'dark' ? 'Dark' : 'Light'} Mode!`, 'success');
    }
});
