document.addEventListener('DOMContentLoaded', () => {
    const searchForm = document.getElementById('searchForm');
    const documentsContainer = document.getElementById('documentsContainer');
    const documentsHeader = document.getElementById('documentsHeader');
    const downloadModal = document.getElementById('downloadModal');
    const downloadForm = document.getElementById('downloadForm');
    const closeModal = document.querySelector('.modal-close');

    const fetchDocuments = async (params = {}) => {
        const query = new URLSearchParams(params).toString();
        try {
            const response = await fetch(`/documents?${query}`);
            if (response.ok) {
                const { data } = await response.json();
                renderDocuments(data);
            } else {
                console.error('Failed to fetch documents');
            }
        } catch (err) {
            console.error('An error occurred:', err);
        }
    };

    const renderDocuments = (docs) => {
        documentsContainer.innerHTML = '';
        if (docs.length === 0) {
            documentsContainer.innerHTML = '<p>No documents found.</p>';
            return;
        }

        docs.forEach(doc => {
            const card = document.createElement('div');
            card.className = 'bg-gray-200 p-4 rounded-lg shadow';
            card.innerHTML = `
                <h3 class="font-bold text-lg">${doc.title}</h3>
                <p><strong>Country:</strong> ${doc.country || 'N/A'}</p>
                <p><strong>Topic:</strong> ${doc.topic || 'N/A'}</p>
                <p><strong>Type:</strong> ${doc.type || 'N/A'}</p>
                <p><strong>Published:</strong> ${doc.date_published || 'N/A'}</p>
                <div class="mt-4">
                    ${doc.pdf_path ? `<button class="bg-blue-500 text-white px-4 py-2 rounded download-btn" data-id="${doc.id}" data-path="${doc.pdf_path}">Download PDF</button>` : ''}
                    ${doc.external_url ? `<a href="${doc.external_url}" target="_blank" class="text-blue-500 hover:underline ml-2">External Link</a>` : ''}
                </div>
            `;
            documentsContainer.appendChild(card);
        });
    };

    searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const params = {
            query: document.getElementById('searchQuery').value,
            topic: document.getElementById('searchTopic').value,
            type: document.getElementById('searchType').value,
            country: document.getElementById('searchCountry').value,
        };
        documentsHeader.textContent = 'Search Results';
        fetchDocuments(params);
    });

    documentsContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('download-btn')) {
            const docId = e.target.dataset.id;
            const docPath = e.target.dataset.path;
            document.getElementById('downloadDocId').value = docId;
            document.getElementById('downloadDocPath').value = docPath;
            downloadModal.classList.add('show');
        }
    });

    closeModal.addEventListener('click', () => {
        downloadModal.classList.remove('show');
    });

    downloadForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const downloadData = {
            document_id: document.getElementById('downloadDocId').value,
            name: document.getElementById('downloadName').value,
            organization: document.getElementById('downloadOrg').value,
            reason: document.getElementById('downloadReason').value,
        };

        try {
            const response = await fetch('/record-download', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(downloadData)
            });

            if (response.ok) {
                const docPath = document.getElementById('downloadDocPath').value;
                window.location.href = docPath;
                downloadModal.classList.remove('show');
                downloadForm.reset();
            } else {
                alert('Failed to record download.');
            }
        } catch (err) {
            console.error('An error occurred:', err);
        }
    });

    // Fetch recent documents on initial load
    fetchDocuments({ recent: 'true' });
});
