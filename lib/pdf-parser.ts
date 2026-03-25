export const extractTextFromFile = async (file: File): Promise<string> => {
  if (file.type === 'text/plain' || file.type === 'text/markdown' || file.name.endsWith('.md')) {
    return await file.text();
  }

  try {
    // Dynamically import pdfjs-dist to prevent Next.js SSR (Server-Side Rendering) build errors.
    const pdfjsLib = await import('pdfjs-dist');
    
    // Set up the worker source to load from CDN
    pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

    const arrayBuffer = await file.arrayBuffer();
    const typedArray = new Uint8Array(arrayBuffer);
    
    // Load the PDF document
    const loadingTask = pdfjsLib.getDocument({ data: typedArray });
    const pdfDocument = await loadingTask.promise;
    
    let textContent = '';

    // Iterate through all pages
    for (let i = 1; i <= pdfDocument.numPages; i++) {
      const page = await pdfDocument.getPage(i);
      const textContentData = await page.getTextContent();
      
      const pageText = textContentData.items
        // @ts-ignore: str exists on TextItem
        .map((item) => item.str)
        .join(' ');
        
      textContent += pageText + '\n\n';
    }

    return textContent.trim();
  } catch (error: any) {
    console.error('Error parsing document:', error);
    throw new Error(`Failed to extract text: ${error.message || 'Unknown error'}`);
  }
};
