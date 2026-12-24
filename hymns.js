// Christmas Eve 2026 hymns, in the order of the service. This is the file to change each week.
// (The list from Sunday, December 20 is kept in hymns-sunday-2026-12-20.js.)
//
//   n       number shown on the page, and the key that plays it (1-9)
//   role    where it falls in the service (optional)
//   page    hymnal page (optional)
//   title   name shown on the page
//   id      YouTube video id (the part after watch?v=)
//   dur     length of the YouTube video in seconds (used to tell the real video from an ad)
//   verses  short note shown under the title
//   segs    the parts to play, as [from, to] in seconds; several parts skip the verses we don't sing
//   hard    true = the last cut is where the music itself ends.
//           Otherwise the last part plays a few seconds past its cut and fades out.
//   blend   seconds: a short handover on the held last chord. The first part's end minus this, and the
//           next part's start, should both fall on that ringing chord, so there is no gap or clash.
//   words   [from, until]: the piano plays straight through (no cut), but until the music reaches
//           `until` the screen shows this video from `from` instead, with the sound off. Used to sing
//           verse 1 over the piano of verse 3, which then runs into verse 4 the way it was played.
//   fade    seconds the ending fades over (optional)
const HYMNS = [
  {n: 1, role: "Advent Lighting", page: 535, title: "It Came Upon the Midnight Clear",
   id: "XC35laFRXm8", dur: 185, verses: "Verse 1, then verse 4 (For lo, the days are hast’ning on)",
   segs: [[79, 176.5]], hard: true, words: [0, 128], fade: 3},

  {n: 2, role: "Part 1: The Promise", page: 542, title: "O Come, O Come, Emmanuel",
   id: "gNiSLKwB3lY", dur: 237, verses: "Verse 1, then verse 4 (O come, Desire of nations)",
   segs: [[0, 62.3], [164.4, 228]], hard: true},

  {n: 3, role: "Part 2: A Humble Arrival", page: 552, title: "Away in a Manger",
   id: "Z1BJts6GfXo", dur: 137, verses: "All 3 verses",
   segs: [[9.6, 125]], hard: true},

  {n: 4, role: "Part 3: Glory in the Highest", page: 537, title: "Hark! The Herald Angels Sing",
   id: "s5ccMdKNnd8", dur: 201, verses: "Verse 1, then verse 3 (Hail the heav’n-born Prince of Peace)",
   segs: [[5.2, 69.3], [123.2, 187]], hard: true},

  {n: 5, role: "Part 4: The Light for All Nations", page: 539, title: "We Three Kings",
   id: "cSywBVSC9To", dur: 226, verses: "Verse 1, then verse 5 (Glorious now behold Him arise)",
   segs: [[3.7, 50.3], [163.2, 210]], hard: true},

  {n: 6, role: "Part 5: The Meaning of Christmas", page: 533, title: "Joy to the World",
   id: "QA9SxMcn_j0", dur: 149, verses: "Verse 1, then verse 4 (He rules the world)",
   segs: [[5.9, 43.3], [101, 137.5]], hard: true},

  {n: 7, role: "Communion", title: "In the Garden",
   id: "N9wDT_U-b1g", dur: 212, verses: "All 3 verses",
   segs: [[8.2, 200]], hard: true},

  {n: 8, role: "Candle Lighting", title: "Silent Night",
   id: "8ndEYC8j6c4", dur: 204, verses: "All 4 verses · click Play when the candles are lit",
   segs: [[5.9, 192]], hard: true},
];
