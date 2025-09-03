/*
 * inventory.js
 *
 * This script fetches a list of product objects from a backend API and
 * dynamically injects them into the shop page. It expects the backend
 * endpoint to return an array of objects with the following shape:
 * {
 *   id: string,
 *   name: string,
 *   description?: string,
 *   price: number,
 *   currency: string,
 *   imageUrl?: string,
 *   checkoutUrl: string
 * }
 *
 * To use this script, include it at the bottom of shop.html and ensure
 * that the element with id="inventoryProducts" exists. When the page
 * loads, the script will fetch data from `/api/products` and render
 * a product card for each item returned. If the API request fails or
 * returns an empty list, the fallback hard‑coded products in the HTML
 * will remain visible.
 */

document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('inventoryProducts');
  if (!container) return;

  fetch('/api/products')
    .then((response) => {
      if (!response.ok) {
        throw new Error('Failed to fetch inventory');
      }
      return response.json();
    })
    .then((products) => {
      // Remove any fallback product cards if real products exist
      if (Array.isArray(products) && products.length > 0) {
        container.innerHTML = '';
        products.forEach((prod) => {
          const card = document.createElement('div');
          card.className = 'product-card';

          // Use provided image URL if available, otherwise a placeholder
          const imageSrc = prod.imageUrl || 'images/geometric.png';
          card.innerHTML = `
            <img src="${imageSrc}" alt="${prod.name}">
            <h3>${prod.name}</h3>
            <p class="price">$${Number(prod.price).toFixed(2)}</p>
            <a href="${prod.checkoutUrl}" class="btn btn-primary" target="_blank" rel="noopener">Buy Now</a>
          `;
          container.appendChild(card);
        });
      }
    })
    .catch((err) => {
      // If the request fails, leave the fallback products in place
      console.error(err);
    });
});