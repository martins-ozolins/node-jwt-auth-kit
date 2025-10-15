# Node JWT Auth Starter Kit

A lightweight starter kit for building **JWT-based authentication** in **Node.js + TypeScript** using **Express**, **Prisma**, and **PostgreSQL (or SQLite)**.  
It includes email/password login, Google sign-in, secure refresh tokens, and email-based verification and password reset flows.

---

## Features

- JWT access & refresh token authentication
- Secure cookie-based session handling
- Email verification and password reset
- Google sign-in integration (One Tap / ID token)
- Modular service and repository architecture
- Prisma ORM with TypeScript
- Resend integration for transactional emails

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/node-jwt-auth-starter-kit.git
cd node-jwt-auth-starter-kit
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up environment variables

#### Copy the example file and fill in your values:

```bash
cp .env.example .env
```

### 4. Set up the database

#### Generate Prisma client and sync schema:

```bash
npx prisma generate
npx prisma db push
```

### 5. Run the server

#### For development:

```bash
npm run dev
```

#### For production:

```bash
npm run build
npm start
```

#### Tech Stack

1. Node.js + TypeScript
2. Express
3. Prisma ORM
4. Zod (validation)
5. Resend (email delivery)
6. JWT + Cookies (authentication)
7. Google One Tap / OAuth (social login)
