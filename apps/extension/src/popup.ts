document.addEventListener("DOMContentLoaded", async () => {
  const apiUrlEl = document.getElementById("apiUrl") as HTMLInputElement;
  const productNameEl = document.getElementById(
    "productName",
  ) as HTMLInputElement;
  const uspEl = document.getElementById("uspHighlights") as HTMLInputElement;
  const toneEl = document.getElementById("tone") as HTMLSelectElement;
  const saveBtn = document.getElementById("saveBtn") as HTMLButtonElement;
  const savedMsg = document.getElementById("saved") as HTMLDivElement;

  const current = await chrome.storage.sync.get([
    "apiUrl",
    "productName",
    "uspHighlights",
    "tone",
  ]);
  if (current.apiUrl) apiUrlEl.value = String(current.apiUrl);
  if (current.productName) productNameEl.value = String(current.productName);
  if (current.uspHighlights) uspEl.value = String(current.uspHighlights);
  if (current.tone) toneEl.value = String(current.tone);

  saveBtn.addEventListener("click", async () => {
    await chrome.storage.sync.set({
      apiUrl: apiUrlEl.value.trim(),
      productName: productNameEl.value.trim(),
      uspHighlights: uspEl.value.trim(),
      tone: toneEl.value,
    });
    savedMsg.textContent = "✓ บันทึกข้อมูลเรียบร้อยแล้ว";
  });
});
