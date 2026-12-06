import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

const CERT_WIDTH = 1050;
const CERT_HEIGHT = 742;

/**
 * Wait for all <img> tags inside a node to finish loading (or fail gracefully).
 */
async function waitForImages(root) {
  const imgs = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((resolve) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      });
    })
  );
}

/**
 * Exports a certificate DOM element to a high-resolution A4 landscape PDF.
 * Clones the element into an unscaled 1050x742 off-screen container so
 * preview CSS transforms, modal scrollbars, or viewport sizes never clip the PDF.
 * @param {HTMLElement|string} elementOrId - The element or DOM element ID of the certificate.
 * @param {string} fileName - The filename for the downloaded PDF.
 */
export async function downloadCertificateFromElement(elementOrId, fileName = "Certificate.pdf") {
  const source = typeof elementOrId === "string" ? document.getElementById(elementOrId) : elementOrId;
  if (!source) {
    console.error("Certificate element not found for PDF export");
    return;
  }

  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  Object.assign(host.style, {
    position: "fixed",
    left: "-10000px",
    top: "0",
    width: `${CERT_WIDTH}px`,
    height: `${CERT_HEIGHT}px`,
    overflow: "visible",
    margin: "0",
    padding: "0",
    backgroundColor: "#FCFBF7",
    pointerEvents: "none",
    zIndex: "-1",
  });

  const clone = source.cloneNode(true);
  clone.removeAttribute("id");
  Object.assign(clone.style, {
    width: `${CERT_WIDTH}px`,
    height: `${CERT_HEIGHT}px`,
    minWidth: `${CERT_WIDTH}px`,
    minHeight: `${CERT_HEIGHT}px`,
    transform: "none",
    margin: "0",
    boxShadow: "none",
  });

  // Remove any external remote <img> that fails CORS so it never taints canvas export
  const imgs = Array.from(clone.querySelectorAll("img"));
  imgs.forEach((img) => {
    const src = img.getAttribute("src") || "";
    if (src && !src.startsWith("data:") && !src.startsWith("blob:") && !src.startsWith("/")) {
      img.setAttribute("crossorigin", "anonymous");
    }
  });

  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    await waitForImages(clone);
    await new Promise((r) => setTimeout(r, 120));

    const canvas = await html2canvas(clone, {
      scale: 2.5,
      width: CERT_WIDTH,
      height: CERT_HEIGHT,
      windowWidth: CERT_WIDTH,
      windowHeight: CERT_HEIGHT,
      scrollX: 0,
      scrollY: 0,
      useCORS: true,
      logging: false,
      backgroundColor: "#FCFBF7",
    });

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
  } catch (error) {
    console.error("Failed to generate certificate PDF:", error);
  } finally {
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}
