// يُحمَّل قبل الرسم حتى لا يومض الوضع الخطأ. الفاتح هو الافتراضي، والداكن أو «تلقائي» لمن اختاره من الإدارة
{ let t = "light"; try { t = localStorage.getItem("theme"); } catch (e) { /* الافتراضي */ }
  if (t !== "auto") document.documentElement.dataset.theme = t === "dark" ? "dark" : "light"; }
