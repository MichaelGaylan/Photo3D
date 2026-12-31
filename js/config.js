// Release: bump VERSION and BUILD, add a WHATS_NEW line, and bump CACHE in sw.js.
export const APP_NAME = 'Photo3D';
export const VERSION = '0.11.0';
export const BUILD = '2026.12.31-1';
// The public address that Share app sends (P3D-027), also from a test copy of the app.
export const APP_URL = 'https://michaelgaylan.github.io/Photo3D/';

// Miniatures opens Photo3D inside its own page (P3D-042). Send to Miniatures shows only there,
// and the picture goes only to these addresses: the app and its test copies.
export const MINIATURES = /^https:\/\/([a-z0-9-]+\.)?walkplan-65g\.pages\.dev$/;

export const WHATS_NEW = [
  ['0.11.0', 'When you open Photo3D inside Miniatures, a Send to Miniatures button under Size and export puts the picture straight on your design at its size, with nothing to download. Saving your project there works too.'],
  ['0.10.0', 'Each project is now one file with everything in it. On a computer with Photo3D installed from Chrome or Edge, double-click the file and it opens where you left off, and Save updates that same file. On iPhone and iPad, use Open a project file and Save as a file in My projects. Projects you saved before still open.'],
  ['0.9.1', 'About now says Software © 2026 Gaelstone, the company that makes Photo3D.'],
  ['0.9.0', 'Photo3D is now in English, Spanish, French, German and Portuguese (Language in the menu). Touch up the relief with a brush; Undo and Redo for every change; Smooth skin on faces; curved, cylinder (lamp shade) and ball (moon lamp) shapes; heart, oval and rounded outlines; frame and text; 3MF, OBJ, TIFF and smoother 8-bit files; stands and lamp bases; crystal 3D photos; CNC G-code; and My projects to save your work.'],
  ['0.8.0', 'Buy me a coffee: Photo3D is free, and if it helps you, the coffee link at the top of the menu (and in About) opens a tip page. Now and then, never in your first few days, Photo3D asks gently, at most once every two weeks. Tap Don\'t ask again and it stops for good.'],
  ['0.7.1', 'Report a problem and My tickets work again: the support desk moved to a new address.'],
  ['0.7.0', 'Lighting stack: take 3 to 6 photos from a steady phone while you move one light around a coin, carving or piece of fabric, and Photo3D measures the real surface for very crisp detail. Find it under 1 · Photo.'],
  ['0.6.0', 'Sculpted reliefs: a new relief style that works like pro relief software. Outlines become low steps instead of deep trenches, edges follow the photo, and fine detail and texture stand out. A new Outline height slider sets how far the subject stands out. Classic is still there under Adjust. Share app in the menu sends Photo3D to a friend.'],
  ['0.5.0', 'Get a notification on your phone when someone replies to your report: turn it on under My tickets in Report a problem. On iPhone and iPad, open Photo3D from your Home Screen first.'],
  ['0.4.0', 'Report a problem now goes to our support desk: you get a ticket number, can add a screenshot, and My tickets shows every reply.'],
  ['0.3.0', 'Help: a full guide to every step, button and setting (? at the top, or the menu). Report a problem has its own screen, takes your email for an answer, and says which step you were on.'],
  ['0.2.0', 'Clean up and Crop for your photo, Extra detail for AI depth, a 3D view you can turn, machine profiles with a test card, screen themes, liquid glass buttons, controls you can dock left, right or bottom, and an About section in the menu.'],
  ['0.1.4', 'Report a problem now sends straight from the app (menu ☰).'],
  ['0.1.3', 'AI depth now runs in its own space and hands all of its memory back when done, so iPhone has room for the sliders. The update notice now stays until you tap Update now or Later, and the menu keeps an Install the update button.'],
  ['0.1.2', 'iPhone: moving the sliders no longer sends you back to the start. If the page ever reloads, your photo and relief come back.'],
  ['0.1.1', 'iPhone: AI depth uses a lighter mode so the page no longer closes; if it ever does, your photo comes back and Quick is offered.'],
  ['0.1.0', 'First version: photo in, AI depth on your device, relief sliders, 16-bit PNG and STL export.'],
];

// Web3Forms access key (public by design; routes to the app's report inbox). Report a
// problem falls back to it when the support desk can't be reached.
export const W3F_KEY = '19e35d7e-216c-43ee-b93e-fab02f7eaa91';
export const REPORT_SUBJECT = 'Photo3D'; // every report email has exactly this subject

// Buy me a coffee (P3D-029): Photo3D's own Square payment link (Gaylan, 2026-12-08).
// A plain link: no Square script, no keys. Empty = no donate links.
export const DONATE_URL = 'https://square.link/u/vi8tpknC';

// Gaylan's support desk on Tallward's relay (P3D-020, P3D-022; tipline repo,
// SUPPORT-DESK-FOR-APPS.md and FORMAT.md → Support desk → "Personal apps with no
// business"). Each install signs with its own random device key (js/support.js),
// so no secret is in the app. Never put an AI key, an email key or the support
// inbox here. Empty DESK_URL = back to Web3Forms email only.
export const DESK_URL = 'https://tipline-relay.vybeon.workers.dev/support';
export const DESK_APP = 'photo3d';

// On-device depth model (Apache 2.0, commercial use allowed).
// Rule: commercial-use licenses only. Do NOT switch to Depth Anything V2 Base or
// Large, or any CC BY-NC / research-only model: their outputs can't be sold.
export const DEPTH_MODEL = 'onnx-community/depth-anything-v2-small';
