# KBZ Foods — B2B Namkeen Ordering & Distribution Platform (MVP)

**A Signature Bite...!**  
Minimal Luxury B2B Ordering & Distribution application built with **React Native (Expo)**, **Node.js (Express)**, and **Firebase (Firestore + Auth)**.

---

## Project Structure

- `backend/` — Node.js + Express REST API, Firebase Admin SDK adapter (with instant local Firestore-compatible JSON fallback for zero-setup MVP testing), Excel (`.xlsx`) & CSV report generator.
- `mobile/` — React Native (Expo) cross-platform app (iOS, Android, and Web) with animated luxury Royal Maroon + Metallic Gold + Alabaster UI.

---

## Features Implemented

### 1. Retailer Panel
- **Auth & Business Onboarding**: Login or register with Shop Name, Owner Name, Phone, GSTIN, and Shipping Address 1.
- **SKU Catalog**: Browse KBZ namkeen SKUs priced at **₹5, ₹10, ₹20, and ₹50** packs, filter by MRP tier, category, or search SKU/name.
- **Strips & Cartons Ordering**: Add independent quantities of **Strips** and **Cartons** directly from SKU cards or product detail modal with real-time margin & packet count calculations.
- **Saved Business Details & Multiple Addresses**: Save GSTIN, Phone, Shop Name, and multiple shipping addresses (`Address 1`, `Address 2`, etc.) and select any saved address directly at checkout.
- **Live Order Tracking & Management**: Animated 5-step delivery stepper (`Order Placed` → `Accepted` → `Packed & Billed` → `Out for Delivery` → `Delivered`), cancel pending orders, view itemized GST invoices, and 1-tap **Reorder** from past orders.

### 2. Distributor Panel
- **Incoming Order Queue & Accept/Reject**: Review new retailer orders with GSTIN, saved shipping address, strip/carton volumes, and **Accept** or **Reject** (with reason).
- **Delivery Status Progression**: Move accepted orders through `Packed & Billed` → `Out for Delivery` (with vehicle/driver tagging) → `Delivered`.
- **Assigned Retailers Directory**: View assigned retailers, their credit limits, saved addresses, order counts, and jump directly to their orders.
- **Sales & Order Reports + Excel/CSV Export**: Date-range KPIs, top-moving SKU velocity chart, MRP tier breakdown, and 1-click download in **Excel (`.xlsx`)** or **CSV (`.csv`)**.
- **Real-time Notifications**: Notification center & unread alert banners for new retailer orders and retailer order cancellations/changes.

---

## Quick Start (Instant MVP Mode)

### 1. Start the Node.js Backend
```bash
cd backend
npm install
npm start
```
The API server starts on `http://localhost:4000`.

### 2. Start the React Native (Expo) Frontend
```bash
cd mobile
npm install
npx expo start --web   # Or scan QR code with Expo Go for Android / iOS
```

### Demo Credentials (Also available as 1-tap Demo buttons on Login screen)
- **Retailer**: `retailer@kbzfoods.com` / `kbz123`
- **Distributor**: `distributor@kbzfoods.com` / `kbz123`

---

## Connecting Live Firebase Firestore & Auth

1. Create a Firebase project in the Firebase Console and enable **Cloud Firestore** and **Firebase Authentication (Email/Password)**.
2. Download your Firebase Service Account JSON to `backend/serviceAccountKey.json`.
3. Update `backend/.env`:
   ```env
   USE_FIREBASE=true
   FIREBASE_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json
   ```
4. Seed initial KBZ SKUs and sample accounts into Firestore:
   ```bash
   cd backend
   npm run seed
   ```
5. Deploy Firestore security rules & indexes from `backend/firebase/firestore.rules` and `backend/firebase/firestore.indexes.json`.
6. Optionally add your Firebase Web App keys to `mobile/.env` with `EXPO_PUBLIC_FIREBASE_*` variables.
