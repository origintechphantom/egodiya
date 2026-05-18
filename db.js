const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'store.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Failed to open database:', err);
    process.exit(1);
  }
});

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT,
      price INTEGER NOT NULL,
      currency TEXT NOT NULL,
      image TEXT,
      description TEXT,
      createdAt TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      name TEXT,
      email TEXT,
      phone TEXT,
      address TEXT,
      cart TEXT,
      amount INTEGER,
      currency TEXT,
      paymentMethod TEXT,
      status TEXT,
      createdAt TEXT
    )
  `);

  db.get('SELECT COUNT(*) AS count FROM products', (err, row) => {
    if (err) {
      console.error('Database seed error:', err);
      return;
    }
    if (row.count === 0) {
      const defaultProducts = [
        {
          id: 'shoe-1',
          name: 'Classic School Shoe',
          category: 'School Shoes',
          price: 11500,
          currency: 'NGN',
          image: '/assets/shoe-1.svg',
          description: 'Durable school shoe built for comfort and long school days.'
        },
        {
          id: 'shoe-2',
          name: 'Fashion Slippers',
          category: 'Slippers',
          price: 4500,
          currency: 'NGN',
          image: '/assets/shoe-2.svg',
          description: 'Trendy and comfortable slippers for everyday style.'
        },
        {
          id: 'bag-1',
          name: 'Leather Hand Bag',
          category: 'Hand Bags',
          price: 24500,
          currency: 'NGN',
          image: '/assets/bag-1.svg',
          description: 'Premium leather handbag with elegant styling.'
        },
        {
          id: 'travel-1',
          name: 'Travelling Box Set',
          category: 'Travelling Boxes',
          price: 36000,
          currency: 'NGN',
          image: '/assets/travel-1.svg',
          description: 'Strong travel case set for secure, stylish trips.'
        },
        {
          id: 'bag-2',
          name: 'City Tote Bag',
          category: 'Hand Bags',
          price: 17000,
          currency: 'NGN',
          image: '/assets/bag-2.svg',
          description: 'Everyday tote bag that balances polish and practicality.'
        },
        {
          id: 'slipper-2',
          name: 'Comfort Slide',
          category: 'Slippers',
          price: 5200,
          currency: 'NGN',
          image: '/assets/slipper-2.svg',
          description: 'Perfect slide for fashion and ease while moving around.'
        }
      ];

      const insert = db.prepare(`
        INSERT INTO products (id, name, category, price, currency, image, description, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      defaultProducts.forEach((product) => {
        insert.run(
          product.id,
          product.name,
          product.category,
          product.price,
          product.currency,
          product.image,
          product.description,
          new Date().toISOString()
        );
      });

      insert.finalize();
    }
  });
});

function all(query, params = []) {
  return new Promise((resolve, reject) => {
    db.all(query, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

function get(query, params = []) {
  return new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function run(query, params = []) {
  return new Promise((resolve, reject) => {
    db.run(query, params, function (err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

module.exports = {
  async getProducts() {
    return all('SELECT * FROM products ORDER BY createdAt DESC');
  },

  async getProductById(id) {
    return get('SELECT * FROM products WHERE id = ?', [id]);
  },

  async createProduct(product) {
    const id = product.id || `product_${Date.now()}`;
    await run(
      `INSERT INTO products (id, name, category, price, currency, image, description, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        product.name,
        product.category,
        product.price,
        product.currency || 'NGN',
        product.image,
        product.description,
        new Date().toISOString()
      ]
    );
    return this.getProductById(id);
  },

  async updateProduct(id, product) {
    await run(
      `UPDATE products SET name = ?, category = ?, price = ?, image = ?, description = ? WHERE id = ?`,
      [product.name, product.category, product.price, product.image, product.description, id]
    );
    return this.getProductById(id);
  },

  async deleteProduct(id) {
    return run('DELETE FROM products WHERE id = ?', [id]);
  },

  async getOrders() {
    const orders = await all('SELECT * FROM orders ORDER BY createdAt DESC');
    return orders.map((order) => ({ ...order, cart: JSON.parse(order.cart) }));
  },

  async getOrderById(id) {
    const order = await get('SELECT * FROM orders WHERE id = ?', [id]);
    if (!order) return null;
    return { ...order, cart: JSON.parse(order.cart) };
  },

  async createOrder(order) {
    await run(
      `INSERT INTO orders (id, name, email, phone, address, cart, amount, currency, paymentMethod, status, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        order.id,
        order.name,
        order.email,
        order.phone,
        order.address,
        JSON.stringify(order.cart),
        order.amount,
        order.currency,
        order.paymentMethod,
        order.status,
        order.createdAt
      ]
    );
    return this.getOrderById(order.id);
  },

  async updateOrderStatus(id, status) {
    await run('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    return this.getOrderById(id);
  }
};
