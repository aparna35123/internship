const products = [
  { id: 1, name: "Farm Tomatoes", emoji: "🍅", price: 68, category: "Daily", badge: "Bestseller", color: "#f9d7c5" },
  { id: 2, name: "Green Broccoli", emoji: "🥦", price: 178, category: "Daily", badge: "Fresh pick", color: "#dce8c8" },
  { id: 3, name: "Crunchy Carrots", emoji: "🥕", price: 55, category: "Root", badge: "Local", color: "#f5dfc8" },
  { id: 4, name: "Baby Spinach", emoji: "🥬", price: 168, category: "Leafy", badge: "Organic", color: "#dcebd5" },
  { id: 5, name: "Purple Eggplant", emoji: "🍆", price: 72, category: "Daily", badge: "Seasonal", color: "#e5d9ec" },
  { id: 6, name: "Golden Potato", emoji: "🥔", price: 48, category: "Root", badge: "Value pick", color: "#f1e3c5" },
  { id: 7, name: "Green Capsicum", emoji: "🫑", price: 156, category: "Daily", badge: "Crisp", color: "#dcebd3" },
  { id: 8, name: "Red Onion", emoji: "🧅", price: 45, category: "Root", badge: "Daily essential", color: "#ead7dc" },
  { id: 9, name: "Fresh Cabbage", emoji: "🥬", price: 39, category: "Leafy", badge: "Farm fresh", color: "#d8e8c9" }
];

const cart = new Map();
const deliveryConfig = window.FRESHBASKET_DELIVERY_CONFIG || {};
const configuredRadius = Number(deliveryConfig.radiusKm);
const configuredLatitude = Number(deliveryConfig.centerLatitude);
const configuredLongitude = Number(deliveryConfig.centerLongitude);
const DELIVERY_RADIUS_KM = Number.isFinite(configuredRadius) && configuredRadius > 0
  ? configuredRadius
  : 50;
const CENTRAL_HUB = {
  latitude: Number.isFinite(configuredLatitude) ? configuredLatitude : 12.9716,
  longitude: Number.isFinite(configuredLongitude) ? configuredLongitude : 77.5946
};
let deliveryEligible = false;

function currency(value) {
  return "₹" + value.toFixed(0);
}

function haversineDistance(latitude, longitude) {
  const toRadians = degrees => degrees * Math.PI / 180;
  const earthRadiusKm = 6371;
  const latitudeDifference = toRadians(latitude - CENTRAL_HUB.latitude);
  const longitudeDifference = toRadians(longitude - CENTRAL_HUB.longitude);
  const a = Math.sin(latitudeDifference / 2) ** 2
    + Math.cos(toRadians(CENTRAL_HUB.latitude))
    * Math.cos(toRadians(latitude))
    * Math.sin(longitudeDifference / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function setDeliveryResult(distance, source = "distance", statusElement = null, coordinates = null) {
  const status = statusElement
    || document.getElementById("radiusStatus")
    || document.getElementById("checkoutDeliveryStatus");
  if (!status) return;

  const roundedDistance = Math.round(distance * 10) / 10;
  deliveryEligible = roundedDistance <= DELIVERY_RADIUS_KM;
  status.className = "radius-status " + (deliveryEligible ? "success" : "error");
  status.textContent = deliveryEligible
    ? `Delivery available — ${roundedDistance} km from the central hub (${source}).`
    : `Outside delivery area — ${roundedDistance} km exceeds the ${DELIVERY_RADIUS_KM} km radius.`;

  sessionStorage.setItem("freshbasketDelivery", JSON.stringify({
    eligible: deliveryEligible,
    distance: roundedDistance,
    source
  }));

  if (coordinates) {
    sessionStorage.setItem("freshbasketLatitude", coordinates.latitude);
    sessionStorage.setItem("freshbasketLongitude", coordinates.longitude);
  }

  const checkoutLatitude = document.getElementById("deliveryLatitude");
  const checkoutLongitude = document.getElementById("deliveryLongitude");
  if (checkoutLatitude && checkoutLongitude && source === "current location") {
    checkoutLatitude.value = sessionStorage.getItem("freshbasketLatitude") || "";
    checkoutLongitude.value = sessionStorage.getItem("freshbasketLongitude") || "";
  }
  updatePlaceOrderButton();
}

function updatePlaceOrderButton() {
  const button = document.getElementById("placeOrder");
  if (button) button.disabled = cart.size === 0 || !deliveryEligible;
}

function productImage(product) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 220"><rect width="300" height="220" rx="24" fill="${product.color}"/><circle cx="150" cy="112" r="78" fill="#fff" opacity=".55"/><text x="150" y="145" text-anchor="middle" font-size="112">${product.emoji}</text></svg>`;
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2200);
}

function addToCart(id, quantity = 1) {
  const safeQuantity = Math.round(Math.max(0.5, Number(quantity) || 1) * 2) / 2;
  cart.set(id, (cart.get(id) || 0) + safeQuantity);
  updateCart();
  renderCart();
  showToast("Added to your basket");
}

function updateCart() {
  const count = [...cart.values()].reduce((sum, quantity) => sum + quantity, 0);
  document.querySelectorAll(".cart-count").forEach(element => {
    element.textContent = count % 1 ? count.toFixed(1) : count;
  });
}

function renderCart() {
  const cartItems = document.getElementById("cartItems");
  if (!cartItems) return;

  const entries = [...cart.entries()];
  const subtotal = entries.reduce((sum, [id, quantity]) => {
    const product = products.find(item => item.id === id);
    return sum + product.price * quantity;
  }, 0);
  const delivery = subtotal === 0 || subtotal >= 499 ? 0 : 40;
  const total = subtotal + delivery;

  document.getElementById("cartSubtotal").textContent = currency(subtotal);
  document.getElementById("cartDelivery").textContent = delivery ? currency(delivery) : "FREE";
  document.getElementById("cartTotal").textContent = currency(total);
  updatePlaceOrderButton();

  if (!entries.length) {
    cartItems.innerHTML = '<div class="cart-empty">Your basket is empty.<br>Add vegetables to begin your order.</div>';
    return;
  }

  cartItems.innerHTML = entries.map(([id, quantity]) => {
    const product = products.find(item => item.id === id);
    return `
      <div class="cart-row">
        <img src="${productImage(product)}" alt="${product.name}">
        <div class="cart-row-info">
          <strong>${product.name}</strong>
          <span>${currency(product.price)} / kg</span>
          <div class="cart-quantity">
            <button type="button" data-cart-change="${id}" data-delta="-0.5" aria-label="Decrease ${product.name} quantity">−</button>
            <b>${quantity} kg</b>
            <button type="button" data-cart-change="${id}" data-delta="0.5" aria-label="Increase ${product.name} quantity">+</button>
          </div>
        </div>
        <div class="cart-row-side">
          <strong>${currency(product.price * quantity)}</strong>
          <button type="button" data-cart-remove="${id}" aria-label="Remove ${product.name}">Remove</button>
        </div>
      </div>
    `;
  }).join("");
}

function renderProducts(container, items) {
  if (!container) return;
  container.innerHTML = items.map(product => `
    <article class="product-card" data-name="${product.name.toLowerCase()}">
      <div class="product-image">
        <span class="badge">${product.badge}</span>
        <img class="product-photo" src="${productImage(product)}" alt="${product.name}">
      </div>
      <div class="product-details">
        <div class="product-name-row">
          <h3>${product.name}</h3>
          <span class="price">${currency(product.price)} / kg</span>
        </div>
        <p>Sold by kilogram · locally sourced</p>
        <div class="quantity-picker">
          <label for="quantity-${product.id}">Quantity (kg)</label>
          <input id="quantity-${product.id}" type="number" min="0.5" step="0.5" value="1" data-quantity="${product.id}">
        </div>
        <button class="add-button" type="button" data-add="${product.id}">Add to basket</button>
      </div>
    </article>
  `).join("");
}

document.addEventListener("click", event => {
  const addButton = event.target.closest("[data-add]");
  if (addButton) {
    const id = Number(addButton.dataset.add);
    const quantityInput = addButton.closest(".product-card").querySelector("[data-quantity]");
    addToCart(id, quantityInput.value);
  }

  const cartChange = event.target.closest("[data-cart-change]");
  if (cartChange) {
    const id = Number(cartChange.dataset.cartChange);
    const next = (cart.get(id) || 0) + Number(cartChange.dataset.delta);
    if (next < 0.5) cart.delete(id);
    else cart.set(id, Math.round(next * 2) / 2);
    updateCart();
    renderCart();
  }

  const cartRemove = event.target.closest("[data-cart-remove]");
  if (cartRemove) {
    cart.delete(Number(cartRemove.dataset.cartRemove));
    updateCart();
    renderCart();
  }
});

document.querySelectorAll(".cart-button").forEach(button => {
  button.addEventListener("click", () => {
    const cartPanel = document.getElementById("cartPanel");
    if (cartPanel) {
      cartPanel.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const count = [...cart.values()].reduce((sum, quantity) => sum + quantity, 0);
    showToast(count ? `${count} item${count === 1 ? "" : "s"} in your basket` : "Your basket is empty");
  });
});

document.querySelectorAll("[data-product-grid]").forEach(grid => {
  renderProducts(grid, products.slice(0, Number(grid.dataset.limit || products.length)));
});

const searchForm = document.querySelector(".search-form");
if (searchForm) {
  searchForm.addEventListener("submit", event => {
    event.preventDefault();
    const query = searchForm.querySelector("input").value.trim();
    window.location.href = "shop.html" + (query ? "?search=" + encodeURIComponent(query) : "");
  });
}

const radiusForm = document.getElementById("radiusForm");
if (radiusForm) {
  radiusForm.addEventListener("submit", event => {
    event.preventDefault();
    const latitudeInput = document.getElementById("latitude");
    const longitudeInput = document.getElementById("longitude");
    const status = document.getElementById("radiusStatus");
    const latitude = Number(latitudeInput.value);
    const longitude = Number(longitudeInput.value);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      status.className = "radius-status error";
      status.textContent = "Please enter valid latitude and longitude coordinates.";
      return;
    }
    setDeliveryResult(
      haversineDistance(latitude, longitude),
      "entered coordinates",
      status,
      { latitude, longitude }
    );
  });
}

document.querySelectorAll("[data-use-location]").forEach(button => {
  button.addEventListener("click", () => {
    const status = button.closest(".delivery-check")
      ? document.getElementById("checkoutDeliveryStatus")
      : document.getElementById("radiusStatus");
    if (!navigator.geolocation) {
      status.className = "radius-status error";
      status.textContent = "Location access is not supported by this browser.";
      return;
    }

    status.className = "radius-status";
    status.textContent = "Finding your location...";
    navigator.geolocation.getCurrentPosition(
      position => {
        const distance = haversineDistance(
          position.coords.latitude,
          position.coords.longitude
        );
        sessionStorage.setItem("freshbasketLatitude", position.coords.latitude);
        sessionStorage.setItem("freshbasketLongitude", position.coords.longitude);
        setDeliveryResult(
          distance,
          "current location",
          status,
          { latitude: position.coords.latitude, longitude: position.coords.longitude }
        );
      },
      () => {
        status.className = "radius-status error";
        status.textContent = "Location access was denied. Enter your distance manually.";
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
});

const shopGrid = document.getElementById("shopGrid");
if (shopGrid) {
  const searchInput = document.getElementById("shopSearch");
  const filterButtons = document.querySelectorAll("[data-filter]");
  let activeFilter = "All";

  function applyShopFilters() {
    const query = searchInput.value.trim().toLowerCase();
    const filtered = products.filter(product => {
      const categoryMatch = activeFilter === "All" || product.category === activeFilter;
      const searchMatch = product.name.toLowerCase().includes(query);
      return categoryMatch && searchMatch;
    });
    renderProducts(shopGrid, filtered);
    if (!filtered.length) {
      shopGrid.innerHTML = '<p class="shop-note">No vegetables match your search. Try another name or category.</p>';
    }
  }

  filterButtons.forEach(button => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      filterButtons.forEach(item => item.classList.remove("active"));
      button.classList.add("active");
      applyShopFilters();
    });
  });

  searchInput.addEventListener("input", applyShopFilters);
  const initialSearch = new URLSearchParams(window.location.search).get("search");
  const initialCategory = new URLSearchParams(window.location.search).get("category");
  if (initialSearch) searchInput.value = initialSearch;
  if (initialCategory && ["Daily", "Leafy", "Root"].includes(initialCategory)) {
    activeFilter = initialCategory;
    filterButtons.forEach(button => {
      button.classList.toggle("active", button.dataset.filter === initialCategory);
    });
  }
  applyShopFilters();
}

const checkoutForm = document.getElementById("checkoutForm");
if (checkoutForm) {
  const paymentInputs = checkoutForm.querySelectorAll('[name="payment"]');
  const onlineDetails = document.getElementById("onlineDetails");
  const onlineInputs = onlineDetails.querySelectorAll("input");
  const deliveryLatitude = document.getElementById("deliveryLatitude");
  const deliveryLongitude = document.getElementById("deliveryLongitude");
  const checkDeliveryButton = document.getElementById("checkDelivery");

  if (checkDeliveryButton) {
    checkDeliveryButton.addEventListener("click", () => {
      const latitude = Number(deliveryLatitude.value);
      const longitude = Number(deliveryLongitude.value);
      const status = document.getElementById("checkoutDeliveryStatus");
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
        || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        status.className = "radius-status error";
        status.textContent = "Enter valid latitude and longitude coordinates.";
        deliveryEligible = false;
        updatePlaceOrderButton();
        return;
      }
      setDeliveryResult(
        haversineDistance(latitude, longitude),
        "entered coordinates",
        status,
        { latitude, longitude }
      );
    });
  }

  paymentInputs.forEach(input => {
    input.addEventListener("change", () => {
      const online = input.value === "online" && input.checked;
      onlineDetails.hidden = !online;
      onlineInputs.forEach(field => {
        field.required = online;
        if (!online) field.value = "";
      });
    });
  });

  checkoutForm.addEventListener("submit", event => {
    event.preventDefault();
    if (!cart.size) {
      showToast("Add vegetables before checkout");
      return;
    }
    if (!deliveryEligible) {
      document.getElementById("checkoutDeliveryStatus").className = "radius-status error";
      document.getElementById("checkoutDeliveryStatus").textContent =
        "Check your 50 km delivery coverage before placing the order.";
      deliveryLatitude.focus();
      return;
    }
    const payment = checkoutForm.querySelector('[name="payment"]:checked').value;
    const status = document.getElementById("checkoutStatus");
    status.textContent = payment === "online"
      ? "Demo online payment complete. Your FreshBasket order has been placed!"
      : "Order placed! Pay cash when your vegetables arrive.";
    status.classList.add("success");
    cart.clear();
    updateCart();
    renderCart();

    checkoutForm.reset();
    deliveryEligible = false;
    sessionStorage.removeItem("freshbasketDelivery");
    sessionStorage.removeItem("freshbasketLatitude");
    sessionStorage.removeItem("freshbasketLongitude");
    const checkoutStatus = document.getElementById("checkoutDeliveryStatus");
    if (checkoutStatus) {
      checkoutStatus.className = "radius-status";
      checkoutStatus.textContent = "";
    }
    updatePlaceOrderButton();
    onlineDetails.hidden = true;
    onlineInputs.forEach(field => { field.required = false; });
  });
}

updateCart();
renderCart();

const savedDelivery = sessionStorage.getItem("freshbasketDelivery");
if (savedDelivery) {
  try {
    const saved = JSON.parse(savedDelivery);
    deliveryEligible = saved.eligible === true;
    if (saved.distance !== undefined) {
      const status = document.getElementById("checkoutDeliveryStatus")
        || document.getElementById("radiusStatus");
      if (status) {
        status.className = "radius-status " + (deliveryEligible ? "success" : "error");
        status.textContent = deliveryEligible
          ? `Delivery available — ${saved.distance} km from the central hub.`
          : `Outside delivery area — ${saved.distance} km exceeds the ${DELIVERY_RADIUS_KM} km radius.`;
      }
      const savedLatitude = sessionStorage.getItem("freshbasketLatitude");
      const savedLongitude = sessionStorage.getItem("freshbasketLongitude");
      const checkoutLatitude = document.getElementById("deliveryLatitude");
      const checkoutLongitude = document.getElementById("deliveryLongitude");
      if (checkoutLatitude && savedLatitude) checkoutLatitude.value = savedLatitude;
      if (checkoutLongitude && savedLongitude) checkoutLongitude.value = savedLongitude;
    }
  } catch {
    sessionStorage.removeItem("freshbasketDelivery");
  }
}
updatePlaceOrderButton();
