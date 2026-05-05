// --- NLP Knowledge Base ---
const AICatalog = [
    { title: "White T-Shirt", keywords: ["casual", "tshirt", "t-shirt", "white", "summer", "basic"], image: "images/image1.png", model: "model/image1.glb", price: "Rs 499" },
    { title: "Man Shirt", keywords: ["formal", "shirt", "blue", "office", "men"], image: "images/image2.png", model: "model/image2.glb", price: "Rs 1099" },
    { title: "Woman Top", keywords: ["casual", "top", "women", "summer", "pink", "crop"], image: "images/image3.png", model: "model/image3.glb", price: "Rs 999" },
    { title: "Woman Office Shirt", keywords: ["formal", "shirt", "office", "women", "professional"], image: "images/image4.png", model: "model/image4.glb", price: "Rs 799" },
    { title: "Woman Trouser", keywords: ["formal", "trouser", "pants", "office", "women"], image: "images/image5.png", model: "model/image5.glb", price: "Rs 1199" },
    { title: "Designer Skirt", keywords: ["skirt", "summer", "women", "casual", "party"], image: "images/image6.png", model: "model/image6.glb", price: "Rs 990" },
    { title: "Man Formal Pant", keywords: ["formal", "pant", "men", "office", "trousers"], image: "images/image7.png", model: "model/image7.glb", price: "Rs 1499" },
    { title: "Man Shorts", keywords: ["shorts", "summer", "casual", "beach", "men", "gym"], image: "images/image8.png", model: "model/image8.glb", price: "Rs 499" },
    { title: "Woman Jeans", keywords: ["jeans", "denim", "casual", "women", "pants"], image: "images/image9.png", model: "model/image9.glb", price: "Rs 2199" },
    { title: "Wedding Lehnga", keywords: ["traditional", "wedding", "party", "lehnga", "women", "ethnic"], image: "images/image14.png", model: "model/image14.glb", price: "Rs 1099" },
    { title: "Man's Kurta", keywords: ["traditional", "wedding", "kurta", "party", "men", "ethnic"], image: "images/image16.png", model: "model/image16.glb", price: "Rs 1500" },
    { title: "Man Blazer", keywords: ["formal", "blazer", "party", "suit", "men", "office", "jacket"], image: "images/image18.png", model: "model/image18.glb", price: "Rs 1499" }
];

document.addEventListener('DOMContentLoaded', () => {
    // 1. Inject the HTML into the body dynamically
    const stylistHTML = `
        <div id="ai-stylist-widget">
            <button id="ai-chat-btn" title="AI Personal Stylist"><i class="fa fa-robot"></i></button>
            <div id="ai-chat-window">
                <div id="ai-chat-header">
                    <span><i class="fa fa-sparkles"></i> AI Stylist</span>
                    <button id="ai-close-btn"><i class="fa fa-times"></i></button>
                </div>
                <div id="ai-chat-body">
                    <div class="chat-msg bot-msg">Hi! I'm your AI Personal Stylist. Tell me what kind of outfit you are looking for (e.g. "summer clothes", "formal wear for men", "wedding dress")!</div>
                </div>
                <div id="ai-chat-input-area">
                    <input type="text" id="ai-chat-input" placeholder="Type here..." autocomplete="off" />
                    <button id="ai-send-btn"><i class="fa fa-paper-plane"></i></button>
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', stylistHTML);

    const chatBtn = document.getElementById('ai-chat-btn');
    const chatWindow = document.getElementById('ai-chat-window');
    const closeBtn = document.getElementById('ai-close-btn');
    const sendBtn = document.getElementById('ai-send-btn');
    const inputField = document.getElementById('ai-chat-input');
    const chatBody = document.getElementById('ai-chat-body');

    // Toggle Window
    chatBtn.addEventListener('click', () => {
        chatWindow.style.display = chatWindow.style.display === 'flex' ? 'none' : 'flex';
    });

    closeBtn.addEventListener('click', () => {
        chatWindow.style.display = 'none';
    });

    // Send Message
    const sendMessage = () => {
        const text = inputField.value.trim();
        if (!text) return;

        // User message
        appendMessage(text, 'user-msg');
        inputField.value = '';

        // Bot response typing effect
        const typingId = appendMessage('<i class="fa fa-circle-notch fa-spin"></i> Analyzing...', 'bot-msg');
        chatBody.scrollTop = chatBody.scrollHeight;

        // Simulate network latency (0.8 - 1.5 seconds)
        setTimeout(() => {
            document.getElementById(typingId).remove();
            processAILogic(text);
        }, Math.random() * 700 + 800);
    };

    sendBtn.addEventListener('click', sendMessage);
    inputField.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessage();
    });

    // Main AI NLP Logic
    function processAILogic(query) {
        let q = query.toLowerCase();
        let matches = [];

        // Basic NLP Token matching
        AICatalog.forEach(product => {
            let score = 0;
            product.keywords.forEach(kw => {
                if (q.includes(kw)) score++;
            });
            if (score > 0) {
                matches.push({ product, score });
            }
        });

        if (matches.length > 0) {
            // Sort by highest keyword match
            matches.sort((a, b) => b.score - a.score);
            let topMatches = matches.slice(0, 2); // Show top 2 recommendations

            appendMessage(`I found some great matches based on your style! Check these out:`, 'bot-msg');
            
            topMatches.forEach(m => {
                let p = m.product;
                let cardHTML = `
                    <div class="ai-product-card">
                        <img src="${p.image}" alt="${p.title}">
                        <div class="ai-product-info">
                            <h4>${p.title}</h4>
                            <p>${p.price}</p>
                            <a href="try.html?model=${p.model}" class="ai-btn"><i class="fa fa-cube"></i> Virtual Try-On</a>
                        </div>
                    </div>
                `;
                appendMessage(cardHTML, 'bot-msg', true);
            });

        } else {
            // Fallback response
            let fallbacks = [
                "I couldn't find an exact match for that! Could you try rephrasing? (e.g., 'casual shirts', 'ethnic lehnga')",
                "That's an interesting style! We might not have it in stock. Try searching for 'formal', 'summer', or 'traditional'.",
                "Hmm, I didn't catch that. Do you need 'men's wear' or 'women's clothes'?"
            ];
            appendMessage(fallbacks[Math.floor(Math.random() * fallbacks.length)], 'bot-msg');
        }
        chatBody.scrollTop = chatBody.scrollHeight;
    }

    // Utility: Append message to chat
    function appendMessage(text, className, isHTML = false) {
        const id = 'msg-' + Math.random().toString(36).substr(2, 9);
        const div = document.createElement('div');
        div.className = 'chat-msg ' + className;
        div.id = id;
        
        if (isHTML) {
            div.innerHTML = text;
            div.style.padding = "0"; // cards handle their own padding
            div.style.background = "transparent";
            div.style.borderRadius = "0";
        } else {
            div.innerHTML = text;
        }

        chatBody.appendChild(div);
        chatBody.scrollTop = chatBody.scrollHeight;
        return id;
    }
});
