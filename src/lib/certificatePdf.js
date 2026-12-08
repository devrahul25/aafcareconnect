import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

const CERT_WIDTH = 1050;
const CERT_HEIGHT = 742;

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

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  await waitForImages(source);

  const renderCanvas = (useCORS) =>
    html2canvas(source, {
      scale: 2.5,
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
      onclone: (clonedDoc, clonedEl) => {
        // Walk up ancestors and clear any preview scale transforms or overflow clipping
        let parent = clonedEl.parentElement;
        while (parent && parent !== clonedDoc.documentElement) {
          parent.style.transform = "none";
          parent.style.overflow = "visible";
          parent.style.maxWidth = "none";
          parent.style.maxHeight = "none";
          parent = parent.parentElement;
        }

        // Pin cloned certificate cleanly at (0,0) in the 1050x742 virtual viewport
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

        // Strip any external image that failed to load so it cannot taint or stall export
        const clonedImgs = Array.from(clonedEl.querySelectorAll("img"));
        clonedImgs.forEach((img) => {
          if (img.complete && img.naturalWidth === 0) {
            img.remove();
          }
        });
      },
    });

  let canvas;
  try {
    canvas = await renderCanvas(true);
    // Probe toDataURL early in case an external image tainted canvas despite useCORS
    canvas.toDataURL("image/png");
  } catch (err) {
    console.warn("Retrying certificate capture without external CORS images:", err);
    canvas = await html2canvas(source, {
      scale: 2.5,
      width: CERT_WIDTH,
      height: CERT_HEIGHT,
      windowWidth: CERT_WIDTH,
      windowHeight: CERT_HEIGHT,
      scrollX: 0,
      scrollY: 0,
      x: 0,
      y: 0,
      useCORS: false,
      allowTaint: false,
      logging: false,
      backgroundColor: "#FCFBF7",
      onclone: (clonedDoc, clonedEl) => {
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
        Array.from(clonedEl.querySelectorAll("img")).forEach((img) => {
          const src = img.getAttribute("src") || "";
          if (src && !src.startsWith("data:") && !src.startsWith("blob:") && !src.startsWith("/")) {
            img.remove();
          }
        });
      },
    });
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
