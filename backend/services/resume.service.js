// Renders AI-generated HTML to a downloadable PDF using headless Chrome (Puppeteer).
exports.htmlToPdf = async html => {
  let puppeteer;
  try { puppeteer = require('puppeteer'); }
  catch { throw Object.assign(new Error('Puppeteer is not installed. Run npm install in /backend.'), { status: 500 }); }
  let browser;
  try { browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] }); }
  catch { throw Object.assign(new Error('PDF export is not available on this server right now. Please try again later.'), { status: 503 }); }
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    return Buffer.from(await page.pdf({ format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '14mm', left: '14mm', right: '14mm' } }));
  } finally { await browser.close(); }
};
