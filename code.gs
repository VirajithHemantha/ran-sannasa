/**
 * Google Apps Script for Asela & Nadeesha Wedding Invitation
 * 
 * Instructions:
 * 1. Open your NEW Google Sheet: https://docs.google.com/spreadsheets/d/10HanAxNpQNyA0RStvtYc62hDJEeaghT7Dvm4EhSGPCE/
 * 2. Go to Extensions > Apps Script
 * 3. Delete ALL old code and paste this version.
 * 4. Click 'Save' (floppy disk icon).
 * 5. IMPORTANT: Click 'Deploy' > 'New Deployment'.
 * 6. Select 'Web App'.
 * 7. EXECUTE AS: "Me" (your email)
 * 8. WHO HAS ACCESS: "Anyone"
 * 9. Click 'Deploy'. It will ask for permissions -> Click 'Authorize' -> Select your account -> 'Advanced' -> 'Go to Wedding Script (unsafe)' -> 'Allow'.
 * 10. Copy the NEW Web App URL and update your .env file.
 */

const SHEET_ID = "10HanAxNpQNyA0RStvtYc62hDJEeaghT7Dvm4EhSGPCE";

function doPost(e) {
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const data = e.parameter;
    const formType = data.formType || "rsvp";
    const date = new Date();
    
    // Check for both lowercase and capitalized versions to be safe
    let sheetName = "";
    if (formType === 'rsvp') {
      sheetName = ss.getSheetByName('rsvp') ? 'rsvp' : (ss.getSheetByName('RSVP') ? 'RSVP' : 'rsvp');
    } else {
      sheetName = ss.getSheetByName('wish') ? 'wish' : (ss.getSheetByName('Wishes') ? 'Wishes' : 'wish');
    }
    
    let sheet = ss.getSheetByName(sheetName);
    
    // If sheet still doesn't exist, create it!
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      if (formType === 'rsvp') {
        sheet.appendRow(['Timestamp', 'Name', 'Guests', 'Dietary Notes']);
      } else {
        sheet.appendRow(['Timestamp', 'Name', 'Message']);
      }
    }
    
    if (formType === 'rsvp') {
      sheet.appendRow([
        date,
        data.name || "N/A",
        data.guests || "1",
        data.dietary || "None"
      ]);
    } else {
      sheet.appendRow([
        date,
        data.name || "N/A",
        data.message || "N/A"
      ]);
    }
    
    return ContentService.createTextOutput("Success")
      .setMimeType(ContentService.MimeType.TEXT);
      
  } catch (error) {
    console.error("Error: " + error.toString());
    return ContentService.createTextOutput("Error: " + error.toString())
      .setMimeType(ContentService.MimeType.TEXT);
  }
}

function doGet(e) {
  return ContentService.createTextOutput("Script is active and ready for POST requests.")
    .setMimeType(ContentService.MimeType.TEXT);
}
