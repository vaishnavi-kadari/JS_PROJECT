const CART_STORAGE_KEY = "comfy-cart";
const PRODUCTS_URL = "https://www.course-api.com/javascript-store-products";

// CART STORAGE
function readCart() {
    try {
        const savedCart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
        if (!Array.isArray(savedCart)) {
            throw new Error("Saved cart data is invalid.");
        }

        return savedCart.filter(item =>
            item &&
            typeof item.name === "string" &&
            typeof item.image === "string" &&
            Number.isFinite(item.price) &&
            Number.isFinite(item.quantity) &&
            item.quantity > 0
        );
    } catch (error) {
        console.error("The saved cart could not be loaded.", error);
        return [];
    }
}

const cartItems = readCart();
let productsPromise;
let products = [];

function saveCart() {
    try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch (error) {
        console.error("The cart could not be saved.", error);
    }
}

// CART DISPLAY AND ITEM MANAGEMENT
function renderCart() {
    const cartHolder = document.querySelector(".card-holder");
    const totalLabel = document.getElementById("cart-total") || document.querySelector(".total h5");
    const cartCount = document.querySelector(".add-to-cart");

    if (cartHolder) {
        cartHolder.innerHTML = cartItems.map((item, index) => `
            <div class="cart-item">
                <div class="image-cart">
                    <img src="${item.image}" alt="${item.name}">
                </div>
                <div class="cards-details">
                    <h4>${item.name}</h4>
                    <p>$${item.price.toFixed(2)}</p>
                    <button type="button" data-cart-action="remove" data-index="${index}">Remove</button>
                </div>
                <div class="value">
                    <button type="button" data-cart-action="increase" data-index="${index}" aria-label="Increase ${item.name} quantity">
                        <i class="fa-solid fa-chevron-up"></i>
                    </button>
                    <p>${item.quantity}</p>
                    <button type="button" data-cart-action="decrease" data-index="${index}" aria-label="Decrease ${item.name} quantity">
                        <i class="fa-solid fa-chevron-down"></i>
                    </button>
                </div>
            </div>
        `).join("");
    }

    const total = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

    if (totalLabel) {
        totalLabel.textContent = `Total: $${total.toFixed(2)}`;
    }
    if (cartCount) {
        cartCount.textContent = itemCount;
        cartCount.style.visibility = itemCount > 0 ? "visible" : "hidden";
    }
}

function addCartItem(item) {
    const existingItem = cartItems.find(cartItem => cartItem.id === item.id);
    if (existingItem) {
        existingItem.quantity++;
    } else {
        cartItems.push({ ...item, quantity: 1 });
    }

    saveCart();
    renderCart();
    openCart();
}

// CART DRAWER CONTROLS
function openCart() {
    const cartDrawer = document.getElementById("your-cart");
    if (!cartDrawer) return;

    cartDrawer.classList.add("active");
    document.getElementById("cart-overlay")?.classList.add("active");
    document.body.classList.add("cart-open");
    document.getElementById("icon")?.setAttribute("aria-expanded", "true");
}

function closeCart() {
    const cartDrawer = document.getElementById("your-cart");
    if (!cartDrawer) return;

    cartDrawer.classList.remove("active");
    document.getElementById("cart-overlay")?.classList.remove("active");
    document.body.classList.remove("cart-open");
    document.getElementById("icon")?.setAttribute("aria-expanded", "false");
}

// CART EVENT LISTENERS
function initializeCart() {
    renderCart();

    const cartIcon = document.getElementById("icon");
    const cartClose = document.getElementById("close-cart");
    const cartOverlay = document.getElementById("cart-overlay");
    const cartHolder = document.querySelector(".card-holder");

    cartIcon?.addEventListener("click", openCart);
    cartClose?.addEventListener("click", closeCart);
    cartOverlay?.addEventListener("click", closeCart);

    cartHolder?.addEventListener("click", event => {
        const button = event.target.closest("button[data-cart-action]");
        if (!button) return;

        const index = Number(button.dataset.index);
        const item = cartItems[index];
        if (!item) return;

        if (button.dataset.cartAction === "remove") {
            cartItems.splice(index, 1);
        } else if (button.dataset.cartAction === "increase") {
            item.quantity++;
        } else if (button.dataset.cartAction === "decrease") {
            item.quantity--;
            if (item.quantity === 0) cartItems.splice(index, 1);
        }

        saveCart();
        renderCart();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeCart();
    });

    document.addEventListener("click", event => {
        const button = event.target.closest("button[data-product-id]");
        if (!button) return;

        const product = products.find(item => item.id === button.dataset.productId);
        if (product) {
            const fields = product.fields;
            addCartItem({
                id: product.id,
                name: fields.name,
                image: fields.image[0].url,
                price: fields.price / 100
            });
            return;
        }

        const card = button.closest(".box");
        if (!card) return;

        const name = card.querySelector("p").textContent.trim();
        addCartItem({
            id: button.dataset.productId,
            name,
            image: card.querySelector("img").getAttribute("src"),
            price: Number(card.querySelector("h4").textContent.replace(/[^\d.]/g, ""))
        });
    });
}

// PRODUCT DATA
function loadProducts() {
    if (!productsPromise) {
        productsPromise = fetch(PRODUCTS_URL).then(response => {
            if (!response.ok) {
                throw new Error(`Products request failed: ${response.status}`);
            }
            return response.json();
        }).then(result => {
            if (!Array.isArray(result)) {
                throw new Error("Products response was invalid.");
            }
            products = result;
            return products;
        });
    }

    return productsPromise;
}

// PRODUCT LISTING, SEARCH, AND FILTERS
function initializeProductListing() {
    const container = document.querySelector(".product-cards");
    if (!container) return;

    const searchInput = document.getElementById("search-input");
    const range = document.getElementById("price-range");
    const priceValue = document.getElementById("price-value");
    const filters = {
        search: "",
        company: "all",
        maxPrice: range ? Number(range.value) : Infinity
    };

    function displayProducts(items) {
        container.style.display = "grid";
        const details = document.getElementById("product-details");
        if (details) details.style.display = "none";

        if (items.length === 0) {
            container.innerHTML = "<h3>No products found!</h3>";
            return;
        }

        container.innerHTML = items.map(item => {
            const product = item.fields;
            return `
                <div class="card">
                    <div class="card-image">
                        <img src="${product.image[0].url}" alt="${product.name}">
                        <button type="button" data-product-id="${item.id}" aria-label="Add ${product.name} to cart">
                            <i class="fa-solid fa-cart-shopping"></i>
                        </button>
                        <a class="search-product" href="./details.html?id=${encodeURIComponent(item.id)}" aria-label="View ${product.name} details">
                            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                        </a>
                    </div>
                    <h2>${product.name}</h2>
                    <h4>$${(product.price / 100).toFixed(2)}</h4>
                </div>
            `;
        }).join("");
    }

    function applyFilters() {
        const filteredProducts = products.filter(item => {
            const product = item.fields;
            return product.name.toLowerCase().includes(filters.search) &&
                (filters.company === "all" || product.company.toLowerCase() === filters.company) &&
                product.price / 100 <= filters.maxPrice;
        });
        displayProducts(filteredProducts);
    }

    searchInput?.addEventListener("input", () => {
        filters.search = searchInput.value.toLowerCase().trim();
        applyFilters();
    });

    range?.addEventListener("input", () => {
        filters.maxPrice = Number(range.value);
        if (priceValue) priceValue.textContent = range.value;
        applyFilters();
    });

    document.querySelectorAll(".company-btn").forEach(button => {
        button.addEventListener("click", () => {
            filters.company = button.textContent.trim().toLowerCase();
            applyFilters();
        });
    });

    loadProducts().then(applyFilters).catch(error => {
        container.textContent = "Products could not load.";
        console.error(error);
    });
}

// PRODUCT DETAILS PAGE
function initializeProductDetails() {
    const details = document.getElementById("product-details");
    const status = document.getElementById("details-status");
    if (!details || !status) return;

    const productId = new URLSearchParams(window.location.search).get("id");
    if (!productId) {
        status.textContent = "No product was selected.";
        return;
    }

    loadProducts().then(items => {
        const product = items.find(item => item.id === productId);
        if (!product) {
            status.textContent = "Product not found.";
            return;
        }

        const fields = product.fields;
        const image = document.createElement("img");
        image.src = fields.image[0].url;
        image.alt = fields.name;

        const info = document.createElement("div");
        const name = document.createElement("h1");
        name.textContent = fields.name;

        const company = document.createElement("p");
        company.className = "product-company";
        company.textContent = `by ${fields.company}`;

        const price = document.createElement("p");
        price.className = "product-price";
        price.textContent = `$${(fields.price / 100).toFixed(2)}`;

        const description = document.createElement("p");
        description.className = "product-description";
        description.textContent = "Cloud bread VHS hell of banjo bicycle rights jianbing umami mumblecore etsy 8-bit pok pok +1 wolf. Vexillologist yr dreamcatcher waistcoat, authentic chillwave trust fund. Viral typewriter fingerstache pinterest pork belly narwhal. Schlitz venmo everyday carry kitsch pitchfork chillwave iPhone taiyaki trust fund hashtag kinfolk microdosing gochujang live-edge.";

        const addButton = document.createElement("button");
        addButton.type = "button";
        addButton.className = "add-to-cart-button";
        addButton.textContent = "ADD TO CART";
        addButton.addEventListener("click", () => {
            addCartItem({
                id: product.id,
                name: fields.name,
                image: fields.image[0].url,
                price: fields.price / 100
            });
            status.hidden = false;
            status.textContent = `${fields.name} added to your cart.`;
        });

        info.append(name, company, price, description, addButton);
        details.append(image, info);

        const breadcrumb = document.getElementById("breadcrumb-product-name");
        if (breadcrumb) breadcrumb.textContent = fields.name;
        document.title = `${fields.name} | Comfy`;
        status.hidden = true;
    }).catch(error => {
        status.textContent = "Product details could not load.";
        console.error(error);
    });
}

// INITIALIZE PAGE FEATURES
initializeCart();
initializeProductListing();
initializeProductDetails();
