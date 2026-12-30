const CERT_WIDTH = 1050;
const CERT_HEIGHT = 742;
const EXPORT_SCALE = 2.5;

/**
 * Wait for all <img> tags inside a root node to finish loading (with a safety timeout).
 */
async function waitForImages(root, timeoutMs = 3500) {
  const imgs = Array.from(root.querySelectorAll("img"));
  if (imgs.length === 0) return;

  const waitAll = Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((resolve) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      });
    })
  );

  await Promise.race([
    waitAll,
    new Promise((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

/**
 * Draws each inline SVG of the certificate (corners, ribbons, seal, watermarks) as a picture.
 * html2canvas loses the artwork's inherited colour and skips some of the drawings, so the PDF
 * would not match the screen. The list keeps the order of the SVGs; an entry is null on failure.
 */
async function rasteriseSvgs(root) {
  return Promise.all(
    Array.from(root.querySelectorAll("svg")).map(async (svg) => {
      const style = getComputedStyle(svg);
      const width = parseFloat(style.width);
      const height = parseFloat(style.height);
      if (!width || !height) return null;

      const copy = svg.cloneNode(true);
      copy.removeAttribute("class");
      copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      copy.setAttribute("width", String(width * EXPORT_SCALE));
      copy.setAttribute("height", String(height * EXPORT_SCALE));
      copy.setAttribute("style", `color:${style.color}`);

      try {
        const img = new Image();
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(width * EXPORT_SCALE);
        canvas.height = Math.round(height * EXPORT_SCALE);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        return { src: canvas.toDataURL("image/png"), width, height };
      } catch {
        return null; // html2canvas then draws the original as well as it can
      }
    })
  );
}

/** Lays the cloned certificate out unscaled at (0, 0) and swaps its SVGs for their pictures. */
async function prepareClone(clonedDoc, clonedEl, pictures, shouldRemoveImage) {
  // Walk up ancestors and clear any preview scale transforms or overflow clipping
  let parent = clonedEl.parentElement;
  while (parent && parent !== clonedDoc.documentElement) {
    parent.style.transform = "none";
    parent.style.overflow = "visible";
    parent.style.maxWidth = "none";
    parent.style.maxHeight = "none";
    parent = parent.parentElement;
  }

  Object.assign(clonedEl.style, {
    position: "fixed",
    left: "0px",
    top: "0px",
    width: `${CERT_WIDTH}px`,
    height: `${CERT_HEIGHT}px`,
    minWidth: `${CERT_WIDTH}px`,
    minHeight: `${CERT_HEIGHT}px`,
    transform: "none",
    margin: "0",
    boxShadow: "none",
    zIndex: "999999",
  });

  clonedEl.querySelectorAll("img").forEach((img) => {
    if (shouldRemoveImage(img)) img.remove();
  });

  const swapped = Array.from(clonedEl.querySelectorAll("svg")).map((svg, i) => {
    const picture = pictures[i];
    if (!picture) return null;
    const img = clonedDoc.createElement("img");
    img.setAttribute("class", svg.getAttribute("class") || "");
    img.style.width = `${picture.width}px`;
    img.style.height = `${picture.height}px`;
    img.style.maxWidth = "none";
    img.src = picture.src;
    svg.replaceWith(img);
    return img.decode().catch(() => {});
  });
  await Promise.all(swapped);
}

/**
 * html2canvas finds each font's baseline with a small image that it adds to this page. The site's
 * base styles make images blocks, which moves that baseline down and the PDF text with it.
 * This keeps the image inline while the certificate is drawn. Returns a function that undoes it.
 */
function fixTextBaseline() {
  const style = document.createElement("style");
  style.textContent = 'body > div > img[width="1"][height="1"] { display: inline !important; }';
  document.head.appendChild(style);
  return () => style.remove();
}

/**
 * Exports a certificate DOM element to a high-resolution A4 landscape PDF.
 * Uses html2canvas `onclone` to place the cloned certificate unscaled (1050x742)
 * at (0, 0) in a clean virtual viewport so preview CSS transforms, modal
 * scrollbars, or viewport sizes never clip the exported PDF.
 * @param {HTMLElement|string} elementOrId - The element or DOM element ID of the certificate.
 * @param {string} fileName - The filename for the downloaded PDF.
 */
export async function downloadCertificateFromElement(elementOrId, fileName = "Certificate.pdf") {
  const source = typeof elementOrId === "string" ? document.getElementById(elementOrId) : elementOrId;
  if (!source) {
    throw new Error("Certificate element not found for PDF export");
  }

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  await waitForImages(source);
  const pictures = await rasteriseSvgs(source);

  const renderCanvas = (useCORS, shouldRemoveImage) =>
    html2canvas(source, {
      scale: EXPORT_SCALE,
      width: CERT_WIDTH,
      height: CERT_HEIGHT,
      windowWidth: CERT_WIDTH,
      windowHeight: CERT_HEIGHT,
      scrollX: 0,
      scrollY: 0,
      x: 0,
      y: 0,
      useCORS,
      allowTaint: false,
      logging: false,
      backgroundColor: "#FCFBF7",
      onclone: (clonedDoc, clonedEl) => prepareClone(clonedDoc, clonedEl, pictures, shouldRemoveImage),
    });

  const undoTextBaseline = fixTextBaseline();
  let canvas;
  try {
    // An image that failed to load could stall the export
    canvas = await renderCanvas(true, (img) => img.complete && img.naturalWidth === 0);
    // Probe toDataURL early in case an external image tainted canvas despite useCORS
    canvas.toDataURL("image/png");
  } catch (err) {
    console.warn("Retrying certificate capture without external CORS images:", err);
    canvas = await renderCanvas(false, (img) => {
      const src = img.getAttribute("src") || "";
      return Boolean(src) && !/^(data:|blob:|\/)/.test(src);
    });
  } finally {
    undoTextBaseline();
  }

  const imgData = canvas.toDataURL("image/png");
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pdfWidth = pdf.internal.pageSize.getWidth(); // 297mm
  const pdfHeight = pdf.internal.pageSize.getHeight(); // 210mm

  pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight, undefined, "FAST");
  pdf.save(fileName);
}
