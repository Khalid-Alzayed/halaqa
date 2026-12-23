// يُحمَّل قبل الرسم حتى لا يومض الوضع الخطأ
try { const t = localStorage.getItem("theme"); if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; } catch (e) { /* الافتراضي */ }
