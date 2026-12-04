// Default content for managed programmatic disclosure files.
// These are served when no override exists in Blob storage.

export const DEFAULT_SELLERS_JSON = {
  contact_email: "eze@cazhype.com",
  contact_address: "C/ Sicilia, 253 5o 3a 08025, Barcelona, Spain",
  version: "1.0",
  identifiers: [{ name: "Example Identifier" }],
  sellers: [
    { seller_id: "efe937780e95574250dabe02151bdc2332628", seller_type: "PUBLISHER", domain: "kalromsystems.com", name: "Kalrom Systems O&O" },
    { seller_id: "efe937780e95574250dabe02151bdc2333927", seller_type: "PUBLISHER", domain: "thebiz.me", name: "TheBiz" },
    { seller_id: "efe937780e95574250dabe02151bdc2381746", seller_type: "PUBLISHER", domain: "callapp.com", name: "CallApp" },
    { seller_id: "efe937780e95574250dabe07151bdc2332794", seller_type: "INTERMEDIARY", domain: "pubnative.net", name: "Verve Group Europe" },
    { seller_id: "efe937780e95574250dabe07151bdc2332800", seller_type: "INTERMEDIARY", domain: "loopme.com", name: "Loopme" },
    { seller_id: "efe937780e95574250dabe07151bdc2332798", seller_type: "INTERMEDIARY", domain: "smaato.com", name: "Smaato" },
    { seller_id: "efe937780e95574250dabe07151bdc2332799", seller_type: "INTERMEDIARY", domain: "bidmachine.io", name: "Bidmachine" },
    { seller_id: "efe937780e95574250dabe07151bdc2332803", seller_type: "INTERMEDIARY", domain: "inmobi.com", name: "InMobi" },
    { seller_id: "efe937780e95574250dabe02151bdc2332827", seller_type: "PUBLISHER", domain: "telesport.co.il", name: "Telesport" },
    { seller_id: "efe937780e95574250dabe02151bdc2332827", seller_type: "PUBLISHER", domain: "myloto.co.il", name: "MyLoto" },
    { seller_id: "efe937780e95574250dabe07151bdc2335584", seller_type: "INTERMEDIARY", domain: "pulsepoint.com", name: "Pulse Point" },
    { seller_id: "efe937780e95574250dabe04815acd2397645", seller_type: "INTERMEDIARY", domain: "videoelephant.tv", name: "videoelephant" },
    { seller_id: "efe937780e95574250dabe05936bed2418753", seller_type: "INTERMEDIARY", domain: "vdo.ai", name: "vdo.ai" },
    { seller_id: "efe937780e95574250dabe06327fac3519482", seller_type: "PUBLISHER", domain: "plexpeer.com", name: "plexpeer" },
    { seller_id: "sg1295833", seller_type: "INTERMEDIARY", domain: "freewheel.tv", name: "FreeWheel" },
    { seller_id: "539977", seller_type: "INTERMEDIARY", domain: "freewheel.tv", name: "FreeWheel" },
    { seller_id: "526561118", seller_type: "PUBLISHER", domain: "wurl.com", name: "WURL" },
    { seller_id: "efe937780e95574250dabe07419ebd4592831", seller_type: "INTERMEDIARY", domain: "ogury.com", name: "ogury" },
  ],
};

export const DEFAULT_ADS_TXT = `# CazHype ads.txt
# Contact: eze@cazhype.com
`;

export const DEFAULT_APP_ADS_TXT = `# CazHype app-ads.txt
# Contact: eze@cazhype.com
`;

// Map of well-known managed file names -> default content.
export const DEFAULT_FILES: Record<string, string> = {
  "sellers.json": JSON.stringify(DEFAULT_SELLERS_JSON, null, 2),
  "ads.txt": DEFAULT_ADS_TXT,
  "app-ads.txt": DEFAULT_APP_ADS_TXT,
};

// Content type per known managed file name.
export function contentTypeFor(name: string): string {
  if (name.endsWith(".json")) return "application/json; charset=utf-8";
  return "text/plain; charset=utf-8";
}

export function isJsonFileName(name: string): boolean {
  return name.toLowerCase().endsWith(".json");
}

// Validates a managed file name. Allows letters, digits, dot, underscore, dash.
export function isValidFileName(name: string): boolean {
  return /^[A-Za-z0-9._-]+$/.test(name);
}
