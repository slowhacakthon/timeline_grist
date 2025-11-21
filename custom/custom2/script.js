/**
 * Grist Timeline Widget Logic
 */

let allRecords = [];
let sortAsc = true;
let activeCategory = 'ALL';

// DOM Elements
const timelineEl = document.getElementById('timeline');
const loadingEl = document.getElementById('loading');
const emptyStateEl = document.getElementById('empty-state');
const noDataEl = document.getElementById('no-data');
const categorySelect = document.getElementById('category-filter');
const sortBtn = document.getElementById('sort-btn');
const sortIcon = document.getElementById('sort-icon');

// Initialize Grist
function initGrist() {
    grist.ready({
        columns: [
            { name: 'date', title: 'Date', type: 'Date' },
            { name: 'description', title: 'Description', type: 'Text' },
            { name: 'title', title: 'Titre', type: 'Text', optional: true },
            { name: 'category', title: 'Catégorie', type: 'Text', optional: true }
        ],
        requiredAccess: 'read table'
    });

    grist.onRecords(updateRecords);
}

// Handle new data from Grist
function updateRecords(records) {
    loadingEl.classList.add('hidden');

    // If records are null or empty (and it's the first load), show empty state
    // But sometimes Grist sends [] if mapped but empty table.
    // We check if we have valid records after parsing.
    
    if (!records) {
        emptyStateEl.classList.remove('hidden');
        return;
    }

    // Parse and format
    allRecords = records.map(record => {
        const dateObj = parseGristDate(record.date);
        return {
            id: record.id,
            dateObj: dateObj,
            dateFormatted: dateObj ? formatDate(dateObj) : '',
            timeFormatted: dateObj ? formatTime(dateObj) : '',
            title: record.title || 'Événement',
            description: record.description || '',
            category: record.category || '',
            isValid: !!dateObj
        };
    }).filter(r => r.isValid);

    // If we have mapped columns but no valid date data found
    if (records.length > 0 && allRecords.length === 0) {
        // This usually means columns are mapped but the date column is empty or invalid
        emptyStateEl.classList.remove('hidden');
        timelineEl.innerHTML = '';
        return;
    } else if (records.length === 0) {
        // Table is actually empty
        emptyStateEl.classList.add('hidden');
    } else {
        emptyStateEl.classList.add('hidden');
    }

    updateCategoryOptions();
    render();
}

// Update the dropdown options based on available categories
function updateCategoryOptions() {
    const categories = new Set(allRecords.map(r => r.category).filter(Boolean));
    const currentVal = categorySelect.value;
    
    // Clear options except first
    while (categorySelect.options.length > 1) {
        categorySelect.remove(1);
    }

    if (categories.size > 0) {
        categorySelect.classList.remove('hidden');
        categories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat;
            option.textContent = cat;
            categorySelect.appendChild(option);
        });
        // Restore selection if it still exists
        categorySelect.value = categories.has(currentVal) ? currentVal : 'ALL';
    } else {
        categorySelect.classList.add('hidden');
    }
}

// Render the timeline
function render() {
    timelineEl.innerHTML = '';

    // Filter
    let displayRecords = allRecords.filter(r => {
        if (activeCategory === 'ALL') return true;
        return r.category === activeCategory;
    });

    // Sort
    displayRecords.sort((a, b) => {
        return sortAsc 
            ? a.dateObj - b.dateObj 
            : b.dateObj - a.dateObj;
    });

    if (displayRecords.length === 0 && allRecords.length > 0) {
        noDataEl.classList.remove('hidden');
        return;
    } else {
        noDataEl.classList.add('hidden');
    }

    if (allRecords.length === 0 && !loadingEl.classList.contains('hidden')) {
        // Still loading or truly empty table state handled above
        return; 
    }

    // Build HTML
    const fragment = document.createDocumentFragment();

    displayRecords.forEach((record) => {
        const row = document.createElement('div');
        row.className = 'event-row';
        
        // Determine color class based on category hash
        const colorClass = record.category 
            ? `cat-color-${hashString(record.category) % 5}` 
            : '';

        row.innerHTML = `
            <div class="date-col">
                <div class="date-day">${record.dateObj.getDate()}</div>
                <div class="date-month">${record.dateObj.toLocaleDateString('fr-FR', { month: 'short' })}</div>
                <div class="date-year">${record.dateObj.getFullYear()}</div>
            </div>
            <div class="line-col">
                <div class="dot ${colorClass}"></div>
                <div class="line"></div>
            </div>
            <div class="content-col">
                <div class="card" onclick="selectRecord(${record.id})">
                    <div class="card-header">
                        <h3 class="card-title">${escapeHtml(record.title)}</h3>
                        ${record.category ? `<span class="card-category ${colorClass}">${escapeHtml(record.category)}</span>` : ''}
                    </div>
                    <div class="card-meta">
                        <span>📅 ${record.dateFormatted}</span>
                        ${record.timeFormatted !== '00:00' ? `<span>⏰ ${record.timeFormatted}</span>` : ''}
                    </div>
                    ${record.description ? `<div class="card-desc">${escapeHtml(record.description)}</div>` : ''}
                </div>
            </div>
        `;
        fragment.appendChild(row);
    });

    timelineEl.appendChild(fragment);
}

// Helper: Select record in Grist
window.selectRecord = function(id) {
    grist.setCursorPos({ rowId: id });
};

// Helper: Parse Grist Date (Seconds or String)
function parseGristDate(value) {
    if (!value) return null;
    // Grist standard Date is seconds since epoch
    if (typeof value === 'number') return new Date(value * 1000);
    // Grist DateTime might be string in some contexts or custom columns
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
}

// Helper: Format Date
function formatDate(date) {
    return new Intl.DateTimeFormat('fr-FR', {
        day: 'numeric', month: 'long', year: 'numeric'
    }).format(date);
}

// Helper: Format Time
function formatTime(date) {
    return new Intl.DateTimeFormat('fr-FR', {
        hour: '2-digit', minute: '2-digit'
    }).format(date);
}

// Helper: Simple string hash for colors
function hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash);
}

// Helper: Escape HTML to prevent XSS
function escapeHtml(text) {
    if (!text) return '';
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// Event Listeners
sortBtn.addEventListener('click', () => {
    sortAsc = !sortAsc;
    sortIcon.textContent = sortAsc ? '↓' : '↑';
    render();
});

categorySelect.addEventListener('change', (e) => {
    activeCategory = e.target.value;
    render();
});

// Start
initGrist();