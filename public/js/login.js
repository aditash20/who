document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    try {
        const response = await fetch('/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });

        if (response.ok) {
            const { accessToken } = await response.json();
            localStorage.setItem('token', accessToken);
            window.location.href = '/admin';
        } else {
            const error = await response.json();
            alert(`Login failed: ${error.error}`);
        }
    } catch (err) {
        console.error('An error occurred:', err);
        alert('An error occurred during login.');
    }
});
