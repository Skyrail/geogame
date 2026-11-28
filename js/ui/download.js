// Hands text to the browser as a file download: a Blob and an <a download>, with the object URL released afterwards. Nothing is sent anywhere.

export function downloadText(name, text, type = 'application/json', doc = document, urls = URL) {
  const url = urls.createObjectURL(new Blob([text], { type }));
  const a = doc.createElement('a');
  a.href = url;
  a.download = name;
  a.hidden = true;
  doc.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => urls.revokeObjectURL(url), 1000); // after the browser has started the download
}
