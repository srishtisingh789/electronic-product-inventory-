# Electronics Inventory — CRUD App

A simple CRUD (Create, Read, Update, Delete) web app to manage a list of electronic products.

## Features
- View all electronic products on the home page
- Add new products via the "Add Product" tab
- Edit a product's details in a popup (Save / Discard)
- Delete a product with a confirmation popup
- Data persists in the browser (localStorage) — closing and reopening the app keeps your data

## Fields tracked per product
- Product name
- Product ID (unique)
- Quantity
- Expiry date
- Country of origin

## Folder Structure
```
electronics-inventory-app/
├── index.html      # Main HTML structure
├── css/
│   └── style.css   # All styling
├── js/
│   └── app.js       # App logic (CRUD, validation, storage)
└── README.md
```

## How to run
No installation or server needed.

1. Open the folder in VS Code (`File → Open Folder`)
2. Right-click `index.html` → **Open with Live Server** (install the "Live Server" extension if not already installed)
   - Or simply double-click `index.html` to open it directly in your browser

## Tech used
- HTML, CSS, JavaScript (vanilla, no frameworks)
- Browser `localStorage` as the persistence layer
