const DASHBOARD_URL = 'http://127.0.0.1:4177';

let capturing = false;

async function captureAndOpenEditor(tab) {
  if (!tab || typeof tab.windowId !== 'number' || capturing) return;
  capturing = true;

  try {
    const imageDataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
    const res = await fetch(`${DASHBOARD_URL}/api/capture`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl,
        pageUrl: tab.url || '',
        pageTitle: tab.title || '',
      }),
    });
    if (!res.ok) {
      console.error('Bug Studio capture failed:', res.status, await res.text());
      return;
    }
    const data = await res.json();
    if (data && data.editorUrl) {
      await chrome.tabs.create({ url: data.editorUrl });
    }
  } catch (err) {
    console.error('Bug Studio capture error (is `dev-tools/ux-qa/qa dashboard` running?):', err);
  } finally {
    setTimeout(() => { capturing = false; }, 1000);
  }
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'capture-finding') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await captureAndOpenEditor(tab);
});

chrome.action.onClicked.addListener(async (tab) => {
  await captureAndOpenEditor(tab);
});
