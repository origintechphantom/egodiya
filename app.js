const productGrid = document.getElementById('productGrid');
const cartItemsEl = document.getElementById('cartItems');
const cartTotalEl = document.getElementById('cartTotal');
const checkoutForm = document.getElementById('checkoutForm');
const checkoutMessage = document.getElementById('checkoutMessage');

let cart = [];

const formatNaira = (value) => `NGN ${value.toLocaleString('en-NG')}`;

const renderProducts = (products) => {
  productGrid.innerHTML = products
    .map(
      (product) => `
      <article class="product-card">
        <img src="${product.image}" alt="${product.name}" />
        <div class="product-details">
          <h3>${product.name}</h3>
          <p>${product.description}</p>
          <div class="product-meta">
            <span>${formatNaira(product.price)}</span>
            <button class="btn btn-primary btn-add" data-id="${product.id}">Add</button>
          </div>
        </div>
      </article>
    `
    )
    .join('');

  document.querySelectorAll('.btn-add').forEach((button) => {
    button.addEventListener('click', () => {
      addToCart(button.dataset.id);
    });
  });
};

const addToCart = (productId) => {
  const existing = cart.find((item) => item.id === productId);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ id: productId, quantity: 1 });
  }
  renderCart();
};

const removeFromCart = (productId) => {
  cart = cart.filter((item) => item.id !== productId);
  renderCart();
};

const renderCart = async () => {
  const response = await fetch('/api/products');
  const products = await response.json();
  const items = cart.map((cartItem) => {
    const product = products.find((item) => item.id === cartItem.id);
    return { ...product, quantity: cartItem.quantity };
  });

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  cartTotalEl.textContent = formatNaira(total);

  if (items.length === 0) {
    cartItemsEl.innerHTML = '<p>Your cart is empty.</p>';
    return;
  }

  cartItemsEl.innerHTML = items
    .map(
      (item) => `
      <div class="cart-item">
        <strong>${item.name} x${item.quantity}</strong>
        <p>${formatNaira(item.price)} each</p>
        <button class="btn" data-remove="${item.id}">Remove</button>
      </div>
    `
    )
    .join('');

  document.querySelectorAll('[data-remove]').forEach((button) => {
    button.addEventListener('click', () => removeFromCart(button.dataset.remove));
  });
};

const loadProducts = async () => {
  try {
    const response = await fetch('/api/products');
    const products = await response.json();
    renderProducts(products);
  } catch (error) {
    productGrid.innerHTML = '<p>Unable to load products. Please try again later.</p>';
  }
};

checkoutForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  checkoutMessage.textContent = '';

  if (cart.length === 0) {
    checkoutMessage.textContent = 'Please add at least one item to your cart.';
    return;
  }

  const name = document.getElementById('customerName').value.trim();
  const email = document.getElementById('customerEmail').value.trim();
  const phone = document.getElementById('customerPhone').value.trim();
  const address = document.getElementById('customerAddress').value.trim();
  const paymentMethod = document.getElementById('paymentMethod').value;

  if (!name || !email || !phone || !address) {
    checkoutMessage.textContent = 'Please fill in all the required fields.';
    return;
  }

  const response = await fetch('/api/products');
  const products = await response.json();
  const cartItems = cart.map((item) => {
    const product = products.find((product) => product.id === item.id);
    return {
      id: product.id,
      name: product.name,
      price: product.price,
      quantity: item.quantity
    };
  });
  const amount = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  try {
    const result = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, phone, address, cart: cartItems, amount, paymentMethod })
    });
    const data = await result.json();

    if (!data.success) {
      checkoutMessage.textContent = data.message || 'Unable to place order.';
      return;
    }

    if (data.paymentUrl) {
      checkoutMessage.textContent = 'Redirecting to secure payment...';
      window.location.href = data.paymentUrl;
      return;
    }

    checkoutMessage.textContent = data.message || 'Order placed successfully.';
    cart = [];
    renderCart();
    checkoutForm.reset();
  } catch (error) {
    checkoutMessage.textContent = 'There was an issue submitting your order. Please try again.';
  }
});

loadProducts();
renderCart();
