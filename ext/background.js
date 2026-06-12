// Tạo context menu khi extension được cài
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "send_link_to_api",
    title: "Send link to server",
    contexts: ["link"]
  });
});

// Bắt sự kiện click context menu
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "send_link_to_api") {
    const link = info.linkUrl;
    // Payload gửi server
    const payload = {
      url: link,
      source: "chrome_extension",
      timestamp: Date.now()
    };

    try {
      const res = await fetch("http://localhost:3000/api/collect-link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      console.log("Server response:", data);
    } catch (err) {
      console.error("Send link failed:", err);
    }
  }
});
