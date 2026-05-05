
// toggle menu
var MenuItems = document.getElementById("menu-items");

MenuItems.style.maxHeight = "0px";

function menutoggle(){
    if(MenuItems.style.maxHeight == "0"){
        MenuItems.style.maxHeight = "200px";
    } else {
        MenuItems.style.maxHeight = "0px";
    }
}

// --- Shopping Cart Logic ---

// Retrieve Cart from Local Storage
let cart = JSON.parse(localStorage.getItem('styleBayCart')) || [];

// Update Cart Badge on Load
document.addEventListener('DOMContentLoaded', updateCartBadge);

function updateCartBadge() {
    const badge = document.getElementById('cart-badge');
    if (badge) {
        let totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
        if (totalItems > 0) {
            badge.style.display = 'inline-block';
            badge.innerText = totalItems;
        } else {
            badge.style.display = 'none';
        }
    }
}

// Add click listeners to all "Add to Cart" buttons
document.addEventListener('DOMContentLoaded', () => {
    const addToCartBtns = document.querySelectorAll('.content-btn');
    addToCartBtns.forEach(btn => {
        btn.addEventListener('click', function(e) {
            // Find parent container to extract product info
            const container = this.closest('.box-container');
            if(!container) return; // Failsafe
            
            const nameEl = container.querySelector('.product_name');
            const priceEl = container.querySelector('.price_name');
            const imgEl = container.querySelector('img');
            
            if(!nameEl || !priceEl) return;
            
            const name = nameEl.innerText;
            const priceText = priceEl.innerText;
            const imageSrc = imgEl ? imgEl.src : '';
            
            // Clean price (e.g. "Rs499" -> 499)
            const price = parseFloat(priceText.replace('Rs', '').trim()) || 0;

            // Add to Cart Array
            const existingItem = cart.find(item => item.name === name);
            if (existingItem) {
                existingItem.quantity += 1;
            } else {
                cart.push({ name: name, price: price, image: imageSrc, quantity: 1 });
            }

            // Save and visually update
            localStorage.setItem('styleBayCart', JSON.stringify(cart));
            updateCartBadge();
            
            // Visual feedback - swap the cart icon for a checkmark
            const originalHTML = this.innerHTML;
            this.innerHTML = '<i class="fa fa-check" style="color:#00ff88;"></i>';
            this.style.background = "#555";
            setTimeout(() => {
                this.innerHTML = originalHTML;
                this.style.background = "";
            }, 800);
        });
    });
});

// --- Interactive Cart Modal View ---

function ensureCartModalExists() {
    if (!document.getElementById('cart-modal')) {
        const modalHtml = `
            <div id="cart-modal" style="display:none; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.7); z-index:99999; justify-content:center; align-items:center; backdrop-filter:blur(5px);">
                <div style="background:#fff; width:90%; max-width:450px; border-radius:16px; padding:25px; position:relative; max-height:80vh; overflow-y:auto; color:#333; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5);">
                    <span onclick="document.getElementById('cart-modal').style.display='none'" style="position:absolute; top:20px; right:25px; font-size:28px; cursor:pointer; color:#888; transition:color 0.2s;">&times;</span>
                    <h2 style="font-family:'Outfit', sans-serif; font-weight:700; border-bottom:2px solid #eee; padding-bottom:15px; margin-top:0;">Your Shopping Cart</h2>
                    <div id="cart-items-container" style="margin-top:20px; min-height:100px;"></div>
                    <div style="border-top:2px solid #eee; padding-top:20px; margin-top:15px; display:flex; justify-content:space-between; align-items:center;">
                        <h3 style="margin:0; font-size:20px; font-family:'Outfit', sans-serif;">Total: <span id="cart-total-price" style="color:#0f172a;">Rs 0</span></h3>
                        <button style="background:linear-gradient(135deg, #0284c7, #38bdf8); color:#fff; border:none; padding:12px 24px; border-radius:8px; font-weight:bold; cursor:pointer;" onclick="window.showToast('Checkout features coming soon!', 'info')">Checkout <i class="fa-solid fa-arrow-right"></i></button>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
    }
}

function renderCartItems() {
    const container = document.getElementById('cart-items-container');
    const totalEl = document.getElementById('cart-total-price');
    container.innerHTML = '';
    
    if (cart.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:30px 0; color:#888;"><i class="fa fa-shopping-basket" style="font-size:40px; margin-bottom:15px; opacity:0.5;"></i><p>Your cart is currently empty.</p></div>';
        totalEl.innerText = 'Rs 0';
        return;
    }

    let total = 0;
    cart.forEach((item, index) => {
        total += item.price * item.quantity;
        
        // Ensure image fits nicely even if tall mode
        container.innerHTML += `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; padding-bottom:15px; border-bottom:1px solid #f0f0f0;">
                <div style="display:flex; align-items:center; gap:15px;">
                    <div style="width:60px; height:60px; border-radius:8px; overflow:hidden; background:#f8f9fa; display:flex; align-items:center; justify-content:center;">
                        <img src="${item.image}" style="max-width:100%; max-height:100%; object-fit:contain;">
                    </div>
                    <div>
                        <h5 style="margin:0; font-size:16px; font-weight:600;">${item.name}</h5>
                        ${item.size ? `<small style="color:#888; font-size:12px;">${item.size}</small><br>` : ''}
                        <small style="color:#0284c7; font-weight:bold;">Rs ${item.price}</small>
                    </div>
                </div>
                <div style="display:flex; align-items:center; gap:12px; background:#f8f9fa; padding:5px 10px; border-radius:20px;">
                    <button onclick="updateCartQuantity(${index}, -1)" style="border:none; background:transparent; font-size:16px; cursor:pointer; color:#888; padding:0 5px;" title="Decrease"><i class="fa fa-minus"></i></button>
                    <span style="font-weight:bold; min-width:20px; text-align:center;">${item.quantity}</span>
                    <button onclick="updateCartQuantity(${index}, 1)" style="border:none; background:transparent; font-size:16px; cursor:pointer; color:#888; padding:0 5px;" title="Increase"><i class="fa fa-plus"></i></button>
                </div>
            </div>
        `;
    });
    
    totalEl.innerText = 'Rs ' + total;
}

// Bind to window to ensure global HTML access
window.toggleCart = function() {
    ensureCartModalExists();
    renderCartItems();
    // Use fade-in display
    document.getElementById('cart-modal').style.display = 'flex';
}

window.updateCartQuantity = function(index, change) {
    if (cart[index]) {
        cart[index].quantity += change;
        if (cart[index].quantity <= 0) {
            cart.splice(index, 1); // Remove item safely from array if reaches 0
        }
        localStorage.setItem('styleBayCart', JSON.stringify(cart));
        updateCartBadge();
        renderCartItems(); // Re-render the modal instantly
    }
}

// --- Theme Management ---
document.addEventListener('DOMContentLoaded', () => {
    const savedTheme = localStorage.getItem('styleBayTheme');
    if (savedTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        updateThemeIcon('dark');
    }
});

window.toggleTheme = function() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    if (newTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('styleBayTheme', 'dark');
    } else {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('styleBayTheme', 'light');
    }
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    const icon = document.getElementById('theme-icon');
    if(icon) {
        if(theme === 'dark') {
            icon.src = 'https://cdn-icons-png.flaticon.com/512/732/732066.png'; // moon outline conceptually, reuse or fake it
            icon.alt = 'Light Mode';
        } else {
            icon.src = 'https://cdn-icons-png.flaticon.com/512/3222/3222672.png'; // sun outline conceptually
            icon.alt = 'Dark Mode';
        }
    }
}

// --- Toast Notifications ---
function ensureToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    return container;
}

window.showToast = function(message, type = 'success') {
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = 'custom-toast';
    
    let iconHTML = '<i class="fa fa-check-circle" style="color: #22c55e; font-size: 24px;"></i>';
    if(type === 'info') iconHTML = '<i class="fa fa-info-circle" style="color: #3b82f6; font-size: 24px;"></i>';
    
    toast.innerHTML = `
        ${iconHTML}
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('hide');
        setTimeout(() => toast.remove(), 400); // Wait for animation to finish
    }, 3000);
}
