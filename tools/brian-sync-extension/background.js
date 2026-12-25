chrome.action.onClicked.addListener(async tab => {
  if (!tab.id || !tab.url) return;
  const url = new URL(tab.url);
  if (url.origin !== 'https://cm.pek.edu.vn' || !url.pathname.startsWith('/vi/thoikhoabieu/')) {
    await chrome.tabs.create({url: 'https://cm.pek.edu.vn/vi/thoikhoabieu/main/frame/3/'});
    return;
  }
  try {
    await chrome.scripting.executeScript({
      target: {tabId: tab.id}, world: 'MAIN', files: ['workbook.js', 'exporter.js']
    });
  } catch (error) {
    console.error('Brian Sync:', error.message);
  }
});
