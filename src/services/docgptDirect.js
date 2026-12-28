export const isDirect = /\bDOCGPT-Direct\b/.test(navigator.userAgent);
export const isInstalled = isDirect || navigator.standalone === true ||
  window.matchMedia?.("(display-mode: standalone)")?.matches === true;
export const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let channel;
let queue = Promise.resolve();

export function signalAndroid(event) {
  channel?.postMessage(event);
}

function send(port, value) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      port.onmessage = null;
      reject(new Error("Android ne répond plus."));
    }, 300000);
    port.onmessage = ({ data }) => {
      clearTimeout(timer);
      port.onmessage = null;
      if (data === "error") reject(new Error("Impossible d’enregistrer ce document."));
      else resolve(data);
    };
    port.postMessage(value);
  });
}

async function saveFile(port, name, blob) {
  if (!blob.size) throw new Error("Fichier vide.");
  let reply = await send(port, JSON.stringify({ name, size: blob.size }));
  for (let offset = 0; offset < blob.size && reply === "next"; offset += 49152) {
    const bytes = new Uint8Array(await blob.slice(offset, offset + 49152).arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 4096) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 4096));
    }
    reply = await send(port, ":" + btoa(binary));
  }
  if (reply !== "done" && reply !== "cancel") throw new Error("Téléchargement interrompu.");
}

if (isDirect && window === window.top) {
  window.addEventListener("message", (e) => {
    if (e.source != null || e.data !== "docgpt:direct" || !e.ports?.length || channel) return;
    channel = e.ports[0];
  });
  // Acquire the blob synchronously, before a generator revokes its temporary URL.
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[download]");
    if (!link || !link.href.startsWith("blob:" + location.origin + "/") || event.defaultPrevented) return;
    event.preventDefault();
    const file = fetch(link.href).then(res => res.blob()).catch(() => null);
    const name = link.download || "document.pdf";
    queue = queue.then(async () => {
      const blob = await file;
      if (!channel || !blob) throw new Error("Fichier indisponible.");
      await saveFile(channel, name, blob);
    }).catch(() => window.alert("Enregistrement interrompu. Retrouvez le fichier dans Mes documents, sans repayer."));
  }, true);
}
