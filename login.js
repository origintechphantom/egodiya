const loginForm = document.getElementById('loginForm');
const adminPassword = document.getElementById('adminPassword');
const loginMessage = document.getElementById('loginMessage');

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  loginMessage.textContent = '';

  const password = adminPassword.value.trim();
  if (!password) {
    loginMessage.textContent = 'Please enter the admin password.';
    return;
  }

  try {
    const response = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });

    const data = await response.json();
    if (!response.ok) {
      loginMessage.textContent = data.message || 'Login failed. Please try again.';
      return;
    }

    localStorage.setItem('adminToken', data.token);
    window.location.href = 'dashboard.html';
  } catch (error) {
    loginMessage.textContent = 'Unable to connect to the server. Please try again.';
  }
});
