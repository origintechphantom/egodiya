# Egodiya Enterprise E-Commerce Website

This project is an e-commerce website for Egodiya Enterprise. It includes a frontend shopping experience and a backend API for receiving orders and initializing online payments in Naira via Paystack.

## Features
- Product catalog for shoes, hand bags, travelling boxes, school shoes, fashion slippers
- Shopping cart and checkout form
- Portfolio section showcasing product collections
- Paystack payment integration for NGN orders
- Order API and verification endpoint

## Setup
1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file in the project root with:

```env
PAYSTACK_SECRET=your_paystack_secret_key
ADMIN_PASSWORD=your_admin_password
FRONTEND_URL=http://localhost:4000
PORT=4000
```

3. Start the app:

```bash
npm start
```

4. Open the website in your browser:

```text
http://localhost:4000
```

5. Visit the admin login page to manage products and orders:

```text
http://localhost:4000/admin-login.html
```

## Database
- The app uses SQLite for real database storage.
- The file is created automatically at `data/store.db`.

## Notes
- If `PAYSTACK_SECRET` is not configured, the backend will still accept orders but online payment will be disabled.
- Replace the Paystack secret key with your live or test key to enable payment processing.
