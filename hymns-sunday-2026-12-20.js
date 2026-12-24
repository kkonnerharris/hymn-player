// This week's hymns, in the order of the service. This is the file to change each week.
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
const HYMNS = [
  {n: 1, role: "Prelude", title: "Joy to the World",
   id: "b-qpRa-sWKg", dur: 146, verses: "Piano only · whole song",
   segs: [[0, 133.5]], hard: true},

  {n: 2, role: "Hymn of Praise", page: 549, title: "Caroling, Caroling",
   id: "VCBWcstdLyM", dur: 176, verses: "Piano only · no singing · use the hymnal for the words",
   segs: [[0, 172]], hard: true},

  {n: 3, role: "Children’s Message", title: "Praise Him, All Ye Little Children",
   id: "c5R4A4br9us", dur: 132, verses: "Happy piano · whole song · click Stop when the kids are settled",
   segs: [[0, 121]], hard: true},

  {n: 4, role: "Hymn of Prayer", page: 541, title: "O Little Town of Bethlehem",
   id: "RsVQgzKHnLM", dur: 190, verses: "Verse 1, then verse 4 (O holy Child of Bethlehem)",
   segs: [[4.2, 52], [132.7, 180]], hard: true},

  {n: 5, role: "Hymn of Communion", page: 554, title: "There’s a Song in the Air",
   id: "jj-yiReylGw", dur: 112, verses: "Verse 1, then verse 4 (We rejoice in the light)",
   segs: [[0.6, 34], [57.7, 100]], hard: true},

  {n: 6, role: "Offering", title: "It Came Upon the Midnight Clear",
   id: "XC35laFRXm8", dur: 185, verses: "Soft piano · whole song · click Stop when the offering is done",
   segs: [[0, 173]], hard: true},

  {n: 7, page: "589 or 597", title: "Doxology (Praise God, from Whom All Blessings Flow)",
   id: "ASeIqkyHIBE", dur: 41, verses: "With Amen, short piano intro",
   segs: [[0, 34.5]], hard: true},

  {n: 8, role: "Hymn of Invitation", page: 534, title: "O Come, All Ye Faithful",
   id: "mxG3aMapL5I", dur: 168, verses: "Verses 1 and 2 (verse 2: Sing, choirs of angels)",
   segs: [[3.8, 105]], hard: true},

  {n: 9, role: "Benediction Response", page: 550, title: "Go Tell It on the Mountain",
   id: "5VqivoJm4DQ", dur: 178, verses: "All 3 verses, chorus first · chorus twice at the end",
   segs: [[3.2, 168.5]], hard: true},
];
