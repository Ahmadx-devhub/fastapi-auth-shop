const state = {
  token: localStorage.getItem("ecom_token") || null,
  user: null,
  products: [],
};

const elements = {
  statusBar: document.getElementById("status-bar"),
  authSection: document.getElementById("auth-section"),
  productPanel: document.getElementById("product-panel"),
  orderSection: document.getElementById("order-section"),
  sessionStatus: document.getElementById("session-status"),
  logoutButton: document.getElementById("logout-button"),
  productsTable: document.getElementById("products-table"),
  orderProductSelect: document.getElementById("order-product"),
  ordersList: document.getElementById("orders-list"),
};

function showStatus(message, type = "info") {
  elements.statusBar.textContent = message;
  elements.statusBar.classList.remove("hidden");
  elements.statusBar.style.borderColor = type === "error" ? "#f5a3a3" : "#cfe2f3";
  elements.statusBar.style.background = type === "error" ? "#fff1f1" : "#f0f8ff";
  elements.statusBar.style.color = type === "error" ? "#9f1d20" : "#0f5c8c";
}

function clearStatus() {
  elements.statusBar.classList.add("hidden");
}

async function apiRequest(path, options = {}) {
  const headers = options.headers || {};
  headers["Accept"] = "application/json";
  if (state.token) {
    headers["Authorization"] = `Bearer ${state.token}`;
  }
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !(options.body instanceof URLSearchParams)
  ) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(path, { ...options, headers });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const message = payload?.detail || payload?.message || response.statusText;
    throw new Error(message || "Request failed");
  }

  return response.status === 204 ? null : response.json();
}

function updateAuthUI() {
  const signedIn = Boolean(state.token);
  elements.authSection.classList.toggle("hidden", signedIn);
  document.getElementById("product-form-panel").classList.toggle("hidden", !signedIn);
  elements.orderSection.classList.toggle("hidden", !signedIn);
  elements.logoutButton.classList.toggle("hidden", !signedIn);
  elements.sessionStatus.textContent = signedIn
    ? `Signed in as ${state.user?.username || "user"}`
    : "Not signed in";
}

function renderProducts() {
  elements.productsTable.innerHTML = "";
  elements.orderProductSelect.innerHTML = "";

  state.products.forEach((product) => {
    const row = document.createElement("tr");
    for (const value of [product.id, product.name, "$" + product.price.toFixed(2), product.stock]) {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.appendChild(cell);
    }
    elements.productsTable.appendChild(row);

    const option = document.createElement("option");
    option.value = product.id;
    option.textContent = `${product.name} ($${product.price.toFixed(2)})`;
    elements.orderProductSelect.appendChild(option);
  });
}

async function loadProducts() {
  try {
    const products = await apiRequest("/products/");
    state.products = products;
    renderProducts();
  } catch (error) {
    showStatus(error.message, "error");
  }
}

async function loadCurrentUser() {
  if (!state.token) return;
  try {
    state.user = await apiRequest("/auth/me");
  } catch (error) {
    console.warn("Unable to refresh user", error);
    logout();
  }
}

async function loadOrders() {
  if (!state.token) return;
  try {
    const orders = await apiRequest("/orders/");
    elements.ordersList.innerHTML = "";

    if (orders.length === 0) {
      elements.ordersList.textContent = "No orders yet. Place your first order!";
      return;
    }

    orders.forEach((order) => {
      const card = document.createElement("div");
      card.className = "order-card";
      card.innerHTML = `
        <h4>Order #${order.id}</h4>
        <p><strong>Total:</strong> $${order.total.toFixed(2)}</p>
        <p><strong>Created:</strong> ${new Date(order.created_at).toLocaleString()}</p>
        <ul>${order.items
          .map(
            (item) =>
              `<li>${item.quantity}× product ${item.product_id} at $${item.price_at_purchase.toFixed(2)}</li>`
          )
          .join("")}</ul>
      `;
      elements.ordersList.appendChild(card);
    });
  } catch (error) {
    elements.ordersList.textContent = "Unable to load orders.";
    console.error(error);
  }
}

function saveToken(token) {
  state.token = token;
  localStorage.setItem("ecom_token", token);
}

function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem("ecom_token");
  updateAuthUI();
  showStatus("Logged out successfully.");
}

async function init() {
  document.getElementById("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    clearStatus();
    const form = event.target;
    const data = new URLSearchParams();
    data.append("username", form.username.value.trim());
    data.append("password", form.password.value.trim());

    try {
      const result = await fetch("/auth/login", {
        method: "POST",
        body: data,
      });
      const payload = await result.json();
      if (!result.ok) {
        throw new Error(payload.detail || payload.message || "Login failed");
      }
      saveToken(payload.access_token);
      await loadCurrentUser();
      updateAuthUI();
      await Promise.all([loadProducts(), loadOrders()]);
      showStatus("Signed in successfully.");
      form.reset();
    } catch (error) {
      showStatus(error.message, "error");
    }
  });

  document.getElementById("register-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    clearStatus();
    const form = event.target;
    const body = {
      username: form.username.value.trim(),
      email: form.email.value.trim(),
      password: form.password.value.trim(),
    };

    try {
      await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      });
      showStatus("Account created. Please sign in.");
      form.reset();
    } catch (error) {
      showStatus(error.message, "error");
    }
  });

  document.getElementById("product-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    clearStatus();
    const form = event.target;
    const payload = {
      name: form.name.value.trim(),
      description: form.description.value.trim(),
      price: parseFloat(form.price.value),
      stock: parseInt(form.stock.value, 10),
    };

    try {
      await apiRequest("/products/", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await loadProducts();
      showStatus("Product added successfully.");
      form.reset();
    } catch (error) {
      showStatus(error.message, "error");
    }
  });

  document.getElementById("order-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    clearStatus();
    const form = event.target;
    const payload = {
      items: [
        {
          product_id: parseInt(form.product_id.value, 10),
          quantity: parseInt(form.quantity.value, 10),
        },
      ],
    };

    try {
      await apiRequest("/orders/", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await Promise.all([loadProducts(), loadOrders()]);
      showStatus("Order placed successfully.");
      form.reset();
    } catch (error) {
      showStatus(error.message, "error");
    }
  });

  elements.logoutButton.addEventListener("click", () => {
    logout();
  });

  if (state.token) {
    await loadCurrentUser();
  }
  updateAuthUI();
  await loadProducts();
  if (state.token) {
    await loadOrders();
  }
}

window.addEventListener("DOMContentLoaded", init);
