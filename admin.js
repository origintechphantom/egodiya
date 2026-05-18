const productForm = document.getElementById('productForm');
const productsTable = document.getElementById('productsTable');
const ordersTable = document.getElementById('ordersTable');
const productMessage = document.getElementById('productMessage');
const resetFormButton = document.getElementById('resetForm');
const logoutButton = document.getElementById('logoutButton');

const fields = {
  id: document.getElementById('productId'),
  name: document.getElementById('productName'),
  category: document.getElementById('productCategory'),
  price: document.getElementById('productPrice'),
  image: document.getElementById('productImage'),
  description: document.getElementById('productDescription')
};

const token = localStorage.getItem('adminToken');
if (!token) {
  window.location.href = 'admin-login.html';
}

const adminFetch = async (url, options = {}) => {
  options.headers = {
    'Content-Type': 'application/json',
    'x-admin-token': token,
    ...(options.headers || {})
  };

  const response = await fetch(url, options);
  if (response.status === 401) {
    localStorage.removeItem('adminToken');
    window.location.href = 'admin-login.html';
    throw new Error('Unauthorized');
  }
  return response;
};

const renderProducts = (products) => {
  if (!products.length) {
    productsTable.innerHTML = '<p>No products available.</p>';
    return;
  }

  productsTable.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr><th>Name</th><th>Category</th><th>Price</th><th>Image</th><th>Actions</th></tr>
      </thead>
      <tbody>
        ${products
          .map(
            (product) => `
            <tr>
              <td>${product.name}</td>
              <td>${product.category}</td>
              <td>NGN ${product.price.toLocaleString('en-NG')}</td>
              <td><img class="admin-thumb" src="${product.image}" alt="${product.name}" /></td>
              <td>
                <button class="btn btn-secondary" data-edit="${product.id}">Edit</button>
                <button class="btn btn-danger" data-delete="${product.id}">Delete</button>
              </td>
            </tr>
          `
          )
          .join('')}
      </tbody>
    </table>
  `;

  productsTable.querySelectorAll('[data-edit]').forEach((button) => {
    button.addEventListener('click', () => editProduct(button.dataset.edit));
  });

  productsTable.querySelectorAll('[data-delete]').forEach((button) => {
    button.addEventListener('click', () => deleteProduct(button.dataset.delete));
  });
};

const renderOrders = (orders) => {
  if (!orders.length) {
    ordersTable.innerHTML = '<p>No orders yet.</p>';
    return;
  }

  ordersTable.innerHTML = `
    <table class="admin-table admin-table-orders">
      <thead>
        <tr><th>Order ID</th><th>Customer</th><th>Total</th><th>Status</th><th>Payment</th><th>Items</th><th>Update</th></tr>
      </thead>
      <tbody>
        ${orders
          .map(
            (order) => `
            <tr>
              <td>${order.id}</td>
              <td>${order.name}</td>
              <td>NGN ${order.amount.toLocaleString('en-NG')}</td>
              <td>
                <select class="status-select" data-id="${order.id}">
                  ${['pending', 'paid', 'shipped', 'delivered', 'cancelled']
                    .map(
                      (status) => `
                        <option value="${status}" ${status === order.status ? 'selected' : ''}>
                          ${status}
                        </option>
                      `
                    )
                    .join('')}
                </select>
              </td>
              <td>${order.paymentMethod}</td>
              <td>${order.cart.map((item) => `${item.name} x${item.quantity}`).join(', ')}</td>
              <td>
                <button class="btn btn-secondary" data-update="${order.id}">Save</button>
              </td>
            </tr>
          `
          )
          .join('')}
      </tbody>
    </table>
  `;

  ordersTable.querySelectorAll('[data-update]').forEach((button) => {
    button.addEventListener('click', () => {
      const orderId = button.dataset.update;
      const select = document.querySelector(`select[data-id="${orderId}"]`);
      if (select) {
        updateOrderStatus(orderId, select.value);
      }
    });
  });
};

const fetchProducts = async () => {
  const response = await fetch('/api/products');
  return response.json();
};

const fetchOrders = async () => {
  const response = await adminFetch('/api/orders');
  return response.json();
};

const loadDashboard = async () => {
  try {
    const [products, orders] = await Promise.all([fetchProducts(), fetchOrders()]);
    renderProducts(products);
    renderOrders(orders);
  } catch (error) {
    productMessage.textContent = 'Unable to load dashboard data. Please refresh.';
  }
};

const editProduct = async (productId) => {
  const response = await fetch(`/api/products/${productId}`);
  if (!response.ok) return;
  const product = await response.json();
  fields.id.value = product.id;
  fields.name.value = product.name;
  fields.category.value = product.category;
  fields.price.value = product.price;
  fields.image.value = product.image;
  fields.description.value = product.description;
  productMessage.textContent = 'Editing product. Save to update.';
};

const deleteProduct = async (productId) => {
  if (!confirm('Delete this product?')) return;
  const response = await adminFetch(`/api/products/${productId}`, { method: 'DELETE' });
  if (response.ok) {
    productMessage.textContent = 'Product deleted successfully.';
    loadDashboard();
  } else {
    productMessage.textContent = 'Failed to delete product.';
  }
};

const updateOrderStatus = async (orderId, status) => {
  const response = await adminFetch(`/api/orders/${orderId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status })
  });

  if (response.ok) {
    productMessage.textContent = 'Order status updated.';
    loadDashboard();
  } else {
    productMessage.textContent = 'Failed to update order.';
  }
};

const resetForm = () => {
  fields.id.value = '';
  fields.name.value = '';
  fields.category.value = '';
  fields.price.value = '';
  fields.image.value = '/assets/shoe-1.svg';
  fields.description.value = '';
  productMessage.textContent = '';
};

productForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  productMessage.textContent = '';

  const productData = {
    name: fields.name.value.trim(),
    category: fields.category.value.trim(),
    price: Number(fields.price.value),
    image: fields.image.value.trim(),
    description: fields.description.value.trim()
  };

  if (!productData.name || !productData.category || !productData.price || !productData.image || !productData.description) {
    productMessage.textContent = 'Please fill in all product fields.';
    return;
  }

  const requestOptions = {
    method: fields.id.value ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-token': token },
    body: JSON.stringify(productData)
  };

  const endpoint = fields.id.value ? `/api/products/${fields.id.value}` : '/api/products';
  const response = await fetch(endpoint, requestOptions);

  if (response.status === 401) {
    localStorage.removeItem('adminToken');
    window.location.href = 'admin-login.html';
    return;
  }

  if (response.ok) {
    productMessage.textContent = fields.id.value ? 'Product updated successfully.' : 'Product added successfully.';
    resetForm();
    loadDashboard();
  } else {
    productMessage.textContent = 'Unable to save product. Please try again.';
  }
});

resetFormButton.addEventListener('click', resetForm);
logoutButton.addEventListener('click', async () => {
  await adminFetch('/api/admin/logout', { method: 'POST' });
  localStorage.removeItem('adminToken');
  window.location.href = 'admin-login.html';
});

resetForm();
loadDashboard();
