import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import mammoth from 'mammoth';
import { parse as csvParse } from 'csv-parse/sync';
import * as XLSX from 'xlsx';
import Tesseract from 'tesseract.js';
import logger from '../utils/logger.js';

/**
 * Extract text from PDF buffer
 */
const extractFromPDF = async (buffer) => {
  try {
    const data = await pdfParse(buffer);
    return {
      text: data.text,
      pageCount: data.numpages,
      metadata: data.info,
    };
  } catch (error) {
    logger.error(`PDF extraction failed: ${error.message}`);
    throw new Error(`Failed to extract text from PDF: ${error.message}`);
  }
};

/**
 * Extract text from DOCX buffer
 */
const extractFromDOCX = async (buffer) => {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return {
      text: result.value,
      warnings: result.messages,
    };
  } catch (error) {
    logger.error(`DOCX extraction failed: ${error.message}`);
    throw new Error(`Failed to extract text from DOCX: ${error.message}`);
  }
};

/**
 * Extract text from CSV buffer
 */
const extractFromCSV = (buffer) => {
  try {
    const records = csvParse(buffer.toString('utf-8'), {
      skip_empty_lines: true,
      trim: true,
    });

    const text = records.map((row) => row.join(' | ')).join('\n');
    return { text, rowCount: records.length };
  } catch (error) {
    logger.error(`CSV extraction failed: ${error.message}`);
    throw new Error(`Failed to extract text from CSV: ${error.message}`);
  }
};

/**
 * Extract text from XLSX buffer
 */
const extractFromXLSX = (buffer) => {
  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    let fullText = '';

    workbook.SheetNames.forEach((sheetName) => {
      const sheet = workbook.Sheets[sheetName];
      const csvData = XLSX.utils.sheet_to_csv(sheet);
      fullText += `\n--- Sheet: ${sheetName} ---\n${csvData}\n`;
    });

    return { text: fullText, sheetCount: workbook.SheetNames.length };
  } catch (error) {
    logger.error(`XLSX extraction failed: ${error.message}`);
    throw new Error(`Failed to extract text from XLSX: ${error.message}`);
  }
};

/**
 * Extract text from plain text buffer
 */
const extractFromTXT = (buffer) => {
  return { text: buffer.toString('utf-8') };
};

/**
 * Extract text from image using Tesseract OCR
 */
const extractFromImage = async (buffer) => {
  try {
    const worker = await Tesseract.createWorker('eng');
    const { data } = await worker.recognize(buffer);
    await worker.terminate();

    return {
      text: data.text,
      confidence: data.confidence,
      isOCR: true,
    };
  } catch (error) {
    logger.error(`OCR extraction failed: ${error.message}`);
    throw new Error(`Failed to extract text from image: ${error.message}`);
  }
};

/**
 * Main text extraction dispatcher
 */
export const extractText = async (buffer, mimeType, extension) => {
  logger.info(`Extracting text from: ${mimeType}`);

  switch (mimeType) {
    case 'application/pdf':
      return extractFromPDF(buffer);

    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    case 'application/msword':
      return extractFromDOCX(buffer);

    case 'text/csv':
      return extractFromCSV(buffer);

    case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
    case 'application/vnd.ms-excel':
      return extractFromXLSX(buffer);

    case 'text/plain':
      return extractFromTXT(buffer);

    case 'image/jpeg':
    case 'image/jpg':
    case 'image/png':
    case 'image/gif':
    case 'image/webp':
      return extractFromImage(buffer);

    default:
      throw new Error(`Unsupported file type: ${mimeType}`);
  }
};

/**
 * Chunk text into smaller segments for embedding
 */
export const chunkText = (text, chunkSize = 1000, overlap = 200) => {
  const chunks = [];
  const words = text.split(/\s+/);

  if (words.length === 0) return chunks;

  const wordsPerChunk = Math.ceil(chunkSize / 5); // avg word ~5 chars
  const overlapWords = Math.ceil(overlap / 5);

  for (let i = 0; i < words.length; i += wordsPerChunk - overlapWords) {
    const chunk = words.slice(i, i + wordsPerChunk).join(' ');
    if (chunk.trim().length > 50) {
      // skip tiny chunks
      chunks.push({
        content: chunk.trim(),
        chunkIndex: chunks.length,
        tokenCount: Math.ceil(chunk.length / 4), // rough token estimate
      });
    }
  }

  return chunks;
};

/**
 * Extract structured OCR data (invoices, contracts, etc.)
 */
export const extractOCRData = (text) => {
  const patterns = {
    invoiceNumber: /(?:invoice\s*(?:no|number|#)[:\s]*|inv[:\s]*)([A-Z0-9-/]+)/i,
    gst: /(?:gstin?|gst\s*no?)[:\s]*([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1})/i,
    pan: /(?:pan\s*(?:no|number)?[:\s]*)([A-Z]{5}[0-9]{4}[A-Z]{1})/i,
    totalAmount: /(?:total\s*(?:amount)?|grand\s*total|amount\s*due)[:\s]*(?:rs\.?|₹|inr)?\s*([\d,]+(?:\.\d{2})?)/i,
    taxAmount: /(?:tax|gst|vat|cgst|sgst|igst)[:\s]*(?:rs\.?|₹|inr)?\s*([\d,]+(?:\.\d{2})?)/i,
    dates: text.match(/\b(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{2,4})\b/gi) || [],
  };

  const result = {};

  for (const [key, pattern] of Object.entries(patterns)) {
    if (key === 'dates') {
      result.dates = pattern;
    } else if (pattern instanceof RegExp) {
      const match = text.match(pattern);
      result[key] = match ? match[1] : null;
    }
  }

  // Extract addresses (simple heuristic)
  const addressPattern = /\b\d+[,\s]+[A-Za-z\s]+(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|nagar|colony|sector|block)[,\s]+[A-Za-z\s]+[,\s]+\d{6}\b/gi;
  result.addresses = text.match(addressPattern) || [];

  return result;
};
