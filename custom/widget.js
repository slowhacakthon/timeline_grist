(function() {
  'use strict';

  class TimelineWidget {
    constructor() {
      this.ready = false;
      this.grist = null;
      this.table = null;
    }

    async init(grist) {
      this.grist = grist;
      
      // Configure what data we want access to
      await grist.ready();
      
      grist.onRecord(function(record, mappings) {
        this.renderTimeline([record]);
      }.bind(this));
      
      grist.onRecords(function(records, mappings) {
        this.renderTimeline(records);
      }.bind(this));
      
      this.ready = true;
    }

    formatDate(dateString) {
      if (!dateString) return 'Date non spécifiée';
      const date = new Date(dateString);
      return date.toLocaleDateString('fr-FR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    }

    renderTimeline(records) {
      const timelineContainer = document.querySelector('.timeline');
      
      if (!records || records.length === 0) {
        timelineContainer.innerHTML = '<div class="no-data">Aucune donnée à afficher</div>';
        return;
      }

      // Trier les records par date
      const sortedRecords = records
        .filter(record => record.date)
        .sort((a, b) => new Date(a.date) - new Date(b.date));

      let timelineHTML = '';

      sortedRecords.forEach((record, index) => {
        const isLeft = index % 2 === 0;
        const positionClass = isLeft ? 'left' : 'right';
        
        timelineHTML += `
          <div class="timeline-item ${positionClass}">
            <div class="timeline-content">
              <div class="timeline-date">${this.formatDate(record.date)}</div>
              <div class="timeline-title">${record.title || 'Sans titre'}</div>
              ${record.description ? `<div class="timeline-description">${record.description}</div>` : ''}
            </div>
          </div>
        `;
      });

      timelineContainer.innerHTML = timelineHTML;
    }
  }

  // Initialize the widget when the page loads
  let widget = new TimelineWidget();

  // Export for Grist
  if (typeof window !== 'undefined') {
    window.getWidget = () => widget;
  }
})();