document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = '/login.html';
        return;
    }
    
    // All the code below will only run if the user is authenticated
    const uploadForm = document.getElementById('uploadForm');
    const searchForm = document.getElementById('searchForm');
    const documentsTableBody = document.getElementById('documentsTableBody');
    const editModal = document.getElementById('editModal');
    const editForm = document.getElementById('editForm');
    const closeModal = document.querySelector('.modal-close');
    const changePasswordForm = document.getElementById('changePasswordForm');
    const logoutBtn = document.getElementById('logoutBtn');

    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('token');
            window.location.href = '/login.html';
        });
    }

    const fetchDocuments = async (params = {}) => {
        const query = new URLSearchParams(params).toString();
        try {
            const response = await fetch(`/documents?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                const { data } = await response.json();
                renderDocuments(data);
            } else if (response.status === 401 || response.status === 403) {
                window.location.href = '/login.html';
            } else {
                console.error('Failed to fetch documents');
            }
        } catch (err) {
            console.error('An error occurred:', err);
        }
    };

    const renderDocuments = (docs) => {
        documentsTableBody.innerHTML = '';
        if (docs.length === 0) {
            documentsTableBody.innerHTML = '<tr><td colspan="6" class="text-center py-4">No documents found.</td></tr>';
            return;
        }

        docs.forEach(doc => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="border px-4 py-2">${doc.title}</td>
                <td class="border px-4 py-2">${doc.country || ''}</td>
                <td class="border px-4 py-2">${doc.date_published || ''}</td>
                <td class="border px-4 py-2">${doc.topic || ''}</td>
                <td class="border px-4 py-2">${doc.type || ''}</td>
                <td class="border px-4 py-2">
                    <button class="bg-yellow-500 hover:bg-yellow-700 text-white font-bold py-1 px-2 rounded edit-btn" data-id="${doc.id}">Edit</button>
                    <button class="bg-red-500 hover:bg-red-700 text-white font-bold py-1 px-2 rounded delete-btn" data-id="${doc.id}">Delete</button>
                </td>
            `;
            documentsTableBody.appendChild(row);
        });
    };

    uploadForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(uploadForm);
        try {
            const response = await fetch('/upload', { 
                method: 'POST', 
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData 
            });
            if (response.ok) {
                alert('Document uploaded successfully!');
                uploadForm.reset();
                fetchDocuments();
            } else {
                alert('Upload failed.');
            }
        } catch (err) {
            console.error('An error occurred:', err);
        }
    });

    searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const params = {
            query: document.getElementById('searchQuery').value,
            topic: document.getElementById('searchTopic').value,
            type: document.getElementById('searchType').value,
            country: document.getElementById('searchCountry').value,
        };
        fetchDocuments(params);
    });

    documentsTableBody.addEventListener('click', async (e) => {
        const docId = e.target.dataset.id;
        if (e.target.classList.contains('delete-btn')) {
            if (confirm('Are you sure you want to delete this document?')) {
                try {
                    const response = await fetch(`/documents/${docId}`, { 
                        method: 'DELETE',
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    if (response.ok) {
                        alert('Document deleted successfully.');
                        fetchDocuments();
                    } else {
                        alert('Failed to delete document.');
                    }
                } catch (err) {
                    console.error('An error occurred:', err);
                }
            }
        }

        if (e.target.classList.contains('edit-btn')) {
            try {
                const response = await fetch(`/document/${docId}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                const { data: doc } = await response.json();
                
                document.getElementById('editDocId').value = doc.id;
                document.getElementById('editTitle').value = doc.title;
                document.getElementById('editCountry').value = doc.country || '';
                document.getElementById('editDatePublished').value = doc.date_published || '';
                document.getElementById('editTopic').value = doc.topic || '';
                document.getElementById('editType').value = doc.type || '';
                document.getElementById('editLanguage').value = doc.language || '';
                document.getElementById('editPublishingAuthority').value = doc.publishing_authority || '';
                document.getElementById('editExternalUrl').value = doc.external_url || '';
                
                editModal.classList.add('show');
            } catch (err) {
                console.error('Error fetching document details:', err);
            }
        }
    });

    closeModal.addEventListener('click', () => {
        editModal.classList.remove('show');
    });

    editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const docId = document.getElementById('editDocId').value;
        const updatedData = {
            title: document.getElementById('editTitle').value,
            country: document.getElementById('editCountry').value,
            date_published: document.getElementById('editDatePublished').value,
            topic: document.getElementById('editTopic').value,
            type: document.getElementById('editType').value,
            language: document.getElementById('editLanguage').value,
            publishing_authority: document.getElementById('editPublishingAuthority').value,
            external_url: document.getElementById('editExternalUrl').value,
        };

        try {
            const response = await fetch(`/documents/${docId}`, {
                method: 'PUT',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}` 
                },
                body: JSON.stringify(updatedData)
            });

            if (response.ok) {
                alert('Document updated successfully.');
                editModal.classList.remove('show');
                fetchDocuments();
            } else {
                alert('Failed to update document.');
            }
        } catch (err) {
            console.error('An error occurred:', err);
        }
    });

    changePasswordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const oldPassword = document.getElementById('oldPassword').value;
        const newPassword = document.getElementById('newPassword').value;

        try {
            const response = await fetch('/change-password', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ oldPassword, newPassword })
            });

            if (response.ok) {
                alert('Password changed successfully!');
                changePasswordForm.reset();
            } else {
                const error = await response.json();
                alert(`Failed to change password: ${error.error}`);
            }
        } catch (err) {
            console.error('An error occurred:', err);
        }
    });

    // Initial fetch of documents
    fetchDocuments();
});
