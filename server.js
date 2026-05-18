require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const crypto = require('crypto');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'egodiya123';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:4000';
const PORT = process.env.PORT || 4000;
const adminTokens = new Set();

function requireAdmin(req, res, next) {
  const token = req.headers['x-admin-token'];
  if (!token || !adminTokens.has(token)) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }
  next();
}

app.post('/api/admin/login', (req, res) => {
  const { password } = req.body;
  if (password !== ADMIN_PASSWORD) {
    return res.status(401).json({ success: false, message: 'Invalid password.' });
  }

  const token = crypto.randomBytes(24).toString('hex');
  adminTokens.add(token);
  res.json({ success: true, token });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  adminTokens.delete(req.headers['x-admin-token']);
  res.json({ success: true });
});

app.get('/api/products', async (req, res) => {
  try {
    const products = await db.getProducts();
    res.json(products);
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ success: false, message: 'Unable to retrieve products.' });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await db.getProductById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    res.json(product);
  } catch (error) {
    console.error('Get product by ID error:', error);
    res.status(500).json({ success: false, message: 'Unable to retrieve product.' });
  }
});

app.post('/api/products', requireAdmin, async (req, res) => {
  const { name, category, price, image, description } = req.body;
  if (!name || !category || !price || !image || !description) {
    return res.status(400).json({ success: false, message: 'Please provide all product fields.' });
  }

  try {
    const product = await db.createProduct({
      name,
      category,
      price: Number(price),
      currency: 'NGN',
      image,
      description
    });
    res.json({ success: true, product });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ success: false, message: 'Unable to create product.' });
  }
});

app.put('/api/products/:id', requireAdmin, async (req, res) => {
  const { name, category, price, image, description } = req.body;
  const id = req.params.id;
  if (!name || !category || !price || !image || !description) {
    return res.status(400).json({ success: false, message: 'Please provide all product fields.' });
  }

  try {
    const existing = await db.getProductById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const product = await db.updateProduct(id, {
      name,
      category,
      price: Number(price),
      image,
      description
    });
    res.json({ success: true, product });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ success: false, message: 'Unable to update product.' });
  }
});

app.delete('/api/products/:id', requireAdmin, async (req, res) => {
  try {
    const existing = await db.getProductById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    await db.deleteProduct(req.params.id);
    res.json({ success: true });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ success: false, message: 'Unable to delete product.' });
  }
});

app.get('/api/orders', requireAdmin, async (req, res) => {
  try {
    const orders = await db.getOrders();
    res.json(orders);
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ success: false, message: 'Unable to retrieve orders.' });
  }
});

app.put('/api/orders/:id/status', requireAdmin, async (req, res) => {
  const status = req.body.status;
  const validStatuses = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status value.' });
  }

  try {
    const existing = await db.getOrderById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const order = await db.updateOrderStatus(req.params.id, status);
    res.json({ success: true, order });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ success: false, message: 'Unable to update order status.' });
  }
});

app.post('/api/orders', async (req, res) => {
  const { name, email, phone, address, cart, amount, paymentMethod } = req.body;
  if (!name || !email || !phone || !address || !Array.isArray(cart) || cart.length === 0 || !amount) {
    return res.status(400).json({ success: false, message: 'Please provide customer details and cart items.' });
  }

  const orderId = `order_${Date.now()}`;
  const order = {
    id: orderId,
    name,
    email,
    phone,
    address,
    cart,
    amount: Number(amount),
    currency: 'NGN',
    paymentMethod,
    status: 'pending',
    createdAt: new Date().toISOString()
  };

  try {
    await db.createOrder(order);
  } catch (error) {
    console.error('Create order error:', error);
    return res.status(500).json({ success: false, message: 'Unable to place order.' });
  }

  if (paymentMethod === 'paystack') {
    if (!PAYSTACK_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Paystack integration is not configured. Set PAYSTACK_SECRET in .env to enable online payment.'
      });
    }

    try {
      const response = await axios.post(
        'https://api.paystack.co/transaction/initialize',
        {
          email,
          amount: order.amount * 100,
          currency: 'NGN',
          reference: orderId,
          callback_url: `${FRONTEND_URL}/success.html?reference=${orderId}`
        },
        {
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const authorizationUrl = response.data.data.authorization_url;
      return res.json({ success: true, paymentUrl: authorizationUrl, orderId });
    } catch (error) {
      console.error('Paystack error:', error.message || error.toString());
      return res.status(500).json({ success: false, message: 'Failed to initialize payment. Please try again.' });
    }
  }

  return res.json({ success: true, message: 'Order placed successfully. You will receive a confirmation email soon.', orderId });
});

app.get('/api/verify', async (req, res) => {
  const { reference } = req.query;
  if (!reference) {
    return res.status(400).json({ success: false, message: 'Payment reference is required.' });
  }

  try {
    const order = await db.getOrderById(reference);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (!PAYSTACK_SECRET) {
      return res.json({ success: true, verified: false, message: 'Paystack is not configured. Order is pending payment.' });
    }

    const response = await axios.get(`https://api.paystack.co/transaction/verify/${reference}`, {
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET}`
      }
    });

    if (response.data.data.status === 'success') {
      await db.updateOrderStatus(reference, 'paid');
      return res.json({ success: true, verified: true, order: { ...order, status: 'paid' } });
    }

    return res.json({ success: false, verified: false, order, status: response.data.data.status });
  } catch (error) {
    console.error('Paystack verify error:', error.message || error.toString());
    return res.status(500).json({ success: false, message: 'Failed to verify payment.' });
  }
});

app.listen(PORT, () => {
  console.log(`Egodiya Enterprise backend is running on http://localhost:${PORT}`);
});
