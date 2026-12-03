// src/lib/constants.ts

export const BRAND = {
  name: "ISOPROTECH",
  tagline: "Meer wooncomfort, minder energiekosten.",
  phone: "+32 465 88 27 01",
  phoneDisplay: "+32 465 88 27 01",
  email: "info@isoprotech.be",
  address: { street: "P. van den Eedenstraat 84", city: "Antwerpen", zip: "2660", country: "BE" },
  whatsapp: "https://wa.me/32470802020",
  maps: "https://maps.google.com/maps?cid=7238737443262617326",
  url: "https://www.isoprotech.be",
  geo: { lat: 51.1784, lng: 4.3484 },
  hours: { weekdays: "08:00 – 18:00", saturday: "09:00 – 14:00", sunday: "Gesloten" },
} as const;

export const COLORS = {
  teal: "#1E4C59", tealDark: "#15353e", orange: "#F79448", orangeHover: "#f9a862",
  light: "#f5f2ee", white: "#ffffff", text: "#5a6a6f", textDark: "#2a3a3f",
} as const;

export const IMAGES = {
  logo: "/images/logo-white.png",
  logoDark: "/images/logo-dark.png",
  ogDefault: "/images/og-isoprotech.png",
} as const;

export const VIDEOS = {
  mainShowreel: "https://www.youtube.com/embed/Zt19qXNgBCg",
  projectHighlight: "https://www.youtube.com/embed/Pxm7v6-AUxE",
} as const;

export const INSTAGRAM = {
  handle: "@isoprotech.be",
  url: "https://www.instagram.com/isoprotech.be/",
  reels: [
    { id: "DVgq2UIk2mn", title: "Vochtproblemen? Hoge verwarmingskosten?" },
    { id: "DU8GT8WE0RA", title: "Een gevel die uw woning verandert" },
    { id: "DVOl9Z9k318", title: "3 redenen waarom gevelvernieuwing slim is" },
  ],
} as const;

export const SOCIAL = {
  instagram: "https://www.instagram.com/isoprotech.be/",
  facebook: "https://www.facebook.com/people/Isoprotech/61587744656837/",
} as const;

// All images local — in public/images/
export const PHOTOS = {
  // Project photos
  gevelCrepiMeise: { src: "/images/projects/gevelisolatie-crepi-meise.jpg", alt: "Buitengevelisolatie met crepi afwerking in Meise", width: 1346, height: 757 },
  gevelCrepiMeise2: { src: "/images/projects/gevelisolatie-crepi-meise-2.jpg", alt: "Gevelisolatie met crepi in Meise — tweede hoek", width: 1346, height: 757 },
  gevelBefore1: { src: "/images/projects/spuitkurk-before-1.jpg", alt: "Woning vóór spuitkurk gevelafwerking — verweerde bakstenen gevel", width: 786, height: 1048 },
  gevelAfter1: { src: "/images/projects/spuitkurk-after-1.jpg", alt: "Woning na spuitkurk gevelafwerking — strakke minerale textuur", width: 849, height: 1132 },
  crepiBefore1: { src: "/images/projects/crepi-before-1.jpg", alt: "Achtergevel vóór crepi renovatie — verweerde muur", width: 1195, height: 896 },
  crepiAfter1: { src: "/images/projects/crepi-after-antwerpen1.jpg", alt: "Achtergevel na crepi afwerking — strakke witte gevel", width: 896, height: 1195 },
  gevelAntwBefore: { src: "/images/projects/gevelisolatie-antwerpen-before.jpg", alt: "Appartement vóór gevelisolatie — leien bekleding", width: 800, height: 1200 },
  gevelAntwAfter: { src: "/images/projects/gevelisolatie-antwerpen-after.jpg", alt: "Appartement na gevelisolatie met crepi", width: 800, height: 1200 },
  dakSchouw: { src: "/images/projects/dakrenovatie-schouw.jpg", alt: "Nieuwe schouwkap op gerenoveerd dak met zwarte pannen", width: 960, height: 1280 },
  dakSchouw2: { src: "/images/projects/dakrenovatie-schouw-2.jpg", alt: "Schouw met loodaansluiting bij dakrenovatie", width: 960, height: 1280 },
  gevelInProgress: { src: "/images/projects/gevelisolatie-in-progress.jpg", alt: "Gevelisolatie met EPS-platen in uitvoering — stellingen", width: 1200, height: 900 },
  gevelCrepiProject: { src: "/images/projects/gevelisolatie-crepi-project.jpg", alt: "Gevelisolatie met crepi afwerking — modern resultaat", width: 1200, height: 800 },
  crepiSchilde: { src: "/images/projects/crepi-schilde.jpg", alt: "Crepi gevelafwerking op woning in Schilde", width: 960, height: 1280 },
  platDak: { src: "/images/projects/plat-dak-renovatie.jpg", alt: "Plat dak renovatie met PIR-isolatie — dronebeeld", width: 1460, height: 820 },
  rijwoning25Voor: { src: "/images/projects/rijwoning-antwerpen-25-voor.jpg", alt: "Rijwoning Antwerpen vóór gevelisolatie — rode bakstenen gevel", width: 675, height: 1200 },
  crepiAchterVoor: { src: "/images/projects/crepi-achtergevel-voor.jpg", alt: "Achtergevel vóór crepi-afwerking — verweerde betonnen muur", width: 1195, height: 896 },
  crepiAchterNa: { src: "/images/projects/crepi-achtergevel-na.jpg", alt: "Achtergevel na crepi-afwerking — strakke witte gevel", width: 896, height: 1195 },
  gevelRijwoningVoor: { src: "/images/projects/gevelisolatie-rijwoning-voor.jpg", alt: "Rijwoning Antwerpen vóór gevelisolatie — onafgewerkte gevel", width: 1200, height: 675 },
  gevelRijwoningNa: { src: "/images/projects/gevelisolatie-rijwoning-na.jpg", alt: "Rijwoning Antwerpen na gevelisolatie met antraciet crepi — moderne stadsgevel", width: 510, height: 510 },
  rijwoningCrepiVoor: { src: "/images/projects/rijwoning-crepi-voor.jpg", alt: "Rijwoning vóór gevelrenovatie — verweerde gevel met OSB-platen en barsten", width: 805, height: 1200 },
  rijwoningCrepiNa: { src: "/images/projects/rijwoning-crepi-na.jpg", alt: "Rijwoning na volledige gevelrenovatie met witte crepi — strakke moderne uitstraling", width: 900, height: 1200 },
  spuitkurkAntracietVoor: { src: "/images/projects/spuitkurk-antraciet-voor.jpg", alt: "Woning vóór spuitkurk gevelafwerking — gemengde bakstenen gevel", width: 675, height: 1200 },
  spuitkurkAntracietTijdens: { src: "/images/projects/spuitkurk-antraciet-tijdens.jpg", alt: "Zijgevel tijdens renovatie — EPS-isolatie wordt aangebracht op bakstenen muur", width: 900, height: 1200 },
  spuitkurkAntracietNa: { src: "/images/projects/spuitkurk-antraciet-na.jpg", alt: "Woning na spuitkurk gevelafwerking — antraciet spuitkurk op zijgevel, ISOPROTECH banner", width: 960, height: 1200 },
  spuitkurkAntracietDetail: { src: "/images/projects/spuitkurk-antraciet-detail.jpg", alt: "Detail antraciet spuitkurk afwerking — grove minerale textuur close-up", width: 844, height: 1125 },
  crepiCremeNa: { src: "/images/projects/crepi-creme-woning-18.jpg", alt: "Woning nr. 27 na gevelrenovatie — crèmekleurige crepi met antraciet plint en zwarte ramen", width: 900, height: 1200 },
  crepiCremeVoor1: { src: "/images/projects/crepi-creme-woning-19.jpg", alt: "Woning nr. 27 vóór gevelrenovatie — verouderde beige pleister met vuile strepen", width: 900, height: 1200 },
  crepiCremeVoor2: { src: "/images/projects/crepi-creme-woning-20.jpg", alt: "Woning vóór crepi renovatie — verweerde grijze bepleistering met vochtsporen", width: 906, height: 1200 },
  rijwoning25Voor1: { src: "/images/projects/rijwoning-25-voor-1.jpg", alt: "Rijwoning nr. 25 vóór renovatie — rode bakstenen gevel met verouderde ramen (zomerfoto)", width: 675, height: 1200 },
  rijwoning25Voor2: { src: "/images/projects/rijwoning-25-voor-2.jpg", alt: "Rijwoning nr. 25 vóór renovatie — rode bakstenen gevel winterfoto met zij-aanzicht", width: 675, height: 1200 },
  rijwoning25Na: { src: "/images/projects/rijwoning-25-crepi-na.jpg", alt: "Rijwoning nr. 25 na gevelisolatie en crepi — witte gevel met antraciet raamkaders, ISOPROTECH bord", width: 900, height: 1200 },
  vrijstaandeVoor1: { src: "/images/projects/vrijstaande-woning-voor-9.jpg", alt: "Vrijstaande woning vóór gevelisolatie — rode bakstenen zijgevel met steigers", width: 675, height: 1200 },
  vrijstaandeVoor2: { src: "/images/projects/vrijstaande-woning-voor-11.jpg", alt: "Vrijstaande woning vóór gevelrenovatie — achtergevel rode bakstenen", width: 1200, height: 900 },
  vrijstaandeNaMain: { src: "/images/projects/vrijstaande-woning-na-isoprotech.jpg", alt: "Vrijstaande woning na gevelisolatie met witte crepi — ISOPROTECH bestelwagen voor het huis", width: 675, height: 1200 },
  vrijstaandeNa2: { src: "/images/projects/vrijstaande-woning-na-12.jpg", alt: "Zijgevel na gevelisolatie met witte crepi — luchtopname met warmtepompen", width: 901, height: 1200 },
  vrijstaandeNa3: { src: "/images/projects/vrijstaande-woning-na-13.jpg", alt: "Topgevel na gevelisolatie — dronebeeld van strakke witte crepi rondom", width: 894, height: 1200 },
  // Extended project photos
  platDakBefore: { src: "/images/projects/plat-dak-before.jpg", alt: "Plat dak vóór renovatie — verouderde dakbedekking", width: 1200, height: 900 },
  platDakAfter: { src: "/images/projects/plat-dak-after.jpg", alt: "Plat dak na renovatie — nieuwe bitumen dakbedekking", width: 1200, height: 900 },
  platDak2Before: { src: "/images/projects/platdak-before.jpg", alt: "Plat dak vóór vernieuwing — loskomende EPDM bedekking", width: 1200, height: 900 },
  platDak2After: { src: "/images/projects/platdak-after.jpg", alt: "Plat dak na vernieuwing — waterdichte afwerking", width: 1200, height: 900 },
  binnentuinBefore: { src: "/images/projects/binnentuin-before-berchem.jpg", alt: "Binnentuin Berchem vóór renovatie — donkere bakstenen muren", width: 1200, height: 900 },
  binnentuinAfter: { src: "/images/projects/binnentuin-after-berchem.jpg", alt: "Binnentuin Berchem na renovatie — strakke witte crepi", width: 1200, height: 900 },
  binnentuinOnderkantBefore: { src: "/images/projects/binnentuinonderkant-before-berchem.jpg", alt: "Binnentuin onderkant vóór renovatie", width: 1200, height: 900 },
  binnentuinOnderkantAfter: { src: "/images/projects/binnentuinonderkant-after-berchem.jpg", alt: "Binnentuin onderkant na renovatie", width: 1200, height: 900 },
  hellendDakEdegemBefore: { src: "/images/projects/hellendakedegem-before.jpg", alt: "Hellend dak Edegem vóór renovatie — oude dakpannen", width: 1200, height: 900 },
  hellendDakEdegemAfter: { src: "/images/projects/hellendakedegem-after.jpg", alt: "Hellend dak Edegem na renovatie — nieuwe keramische dakpannen", width: 1200, height: 900 },
  hellendDakEdegemBefore2: { src: "/images/projects/hellendakedegem-before2.jpg", alt: "Hellend dak Edegem detail vóór renovatie", width: 1200, height: 900 },
  hellendDakEdegemAfter1: { src: "/images/projects/hellendakedegem-after.jpg", alt: "Hellend dak Edegem detail na renovatie", width: 1200, height: 900 },
  crepiAntwAfter: { src: "/images/projects/crepi-after-antwerpen1.jpg", alt: "Crepi gevelafwerking Antwerpen — strakke moderne voorgevel", width: 1200, height: 900 },
  crepiAntwDetail: { src: "/images/projects/crepi-antwerpen-detail.jpg", alt: "Crepi afwerking detail Antwerpen", width: 1200, height: 900 },
  crepiOranje1: { src: "/images/projects/crepi-oranje-1.jpg", alt: "Oranje crepi gevelafwerking Antwerpen", width: 1200, height: 900 },
  crepiOranje2: { src: "/images/projects/crepi-oranje-2.jpg", alt: "Oranje crepi detail — tweede hoek", width: 1200, height: 900 },
  crepiOranje3: { src: "/images/projects/crepi-oranje-3.jpg", alt: "Oranje crepi — volledig overzicht", width: 1200, height: 900 },
  crepiHobokenBefore: { src: "/images/projects/crepi-before-after-hoboken-before.jpg", alt: "Gevel Hoboken vóór crepi renovatie", width: 1200, height: 900 },
  crepiHobokenAfter: { src: "/images/projects/crepi-before-after-hoboken-after.jpg", alt: "Gevel Hoboken na crepi renovatie — witte minerale afwerking", width: 1200, height: 900 },
  crepiHoboken1Before: { src: "/images/projects/crepi-before-after-hoboken1-before.jpg", alt: "Hoboken achtergevel vóór crepi", width: 1200, height: 900 },
  crepiHoboken2After: { src: "/images/projects/crepi-before-after-hoboken2-after.jpg", alt: "Hoboken achtergevel na crepi", width: 1200, height: 900 },
  crepiMechelenBefore: { src: "/images/projects/crepi-mechelen-before.jpg", alt: "Gevel Mechelen vóór crepi — bakstenen gevel", width: 1200, height: 900 },
  crepiMechelenAfter: { src: "/images/projects/crepi-mechelen-after.jpg", alt: "Gevel Mechelen na crepi — strakke witte afwerking", width: 1200, height: 900 },
  gevelCrepiMeiseVoor: { src: "/images/projects/gevelisolatie_crepi_meise_voor.png", alt: "Gevelisolatie Meise vóór — onafgewerkte bakstenen gevel", width: 1122, height: 1402 },
  gevelCrepiMeiseNa: { src: "/images/projects/gevelisolatie_crepi_meise_na.jpg", alt: "Gevelisolatie Meise na — witte minerale crepi", width: 940, height: 1452 },
  gevelCrepiMeiseVoor1: { src: "/images/projects/gevelisolatie_crepi_meise_voor1.PNG", alt: "Meise gevel detail vóór", width: 941, height: 1672 },
  gevelCrepiMeiseNa1: { src: "/images/projects/gevelisolatie_crepi_meise_na1.PNG", alt: "Meise gevel detail na", width: 941, height: 1672 },
  gevelCrepiPlatdakBerchemVoor: { src: "/images/projects/geveisolatie_crepi_platdat_ramen_voor_berchem.jpg", alt: "Berchem totaalrenovatie vóór — gevel, platdak en ramen", width: 1200, height: 900 },
  gevelCrepiPlatdakBerchemNa: { src: "/images/projects/gevelisolatie_crepi_platdat_ramen_na_berchem.jpg", alt: "Berchem totaalrenovatie na — gevel, platdak en ramen vernieuwd", width: 1320, height: 2337 },
  gevelCrepiWijnegemVoor: { src: "/images/projects/gevelisolatie_crepi_wijnegem_voor.PNG", alt: "Wijnegem gevel vóór gevelisolatie", width: 1200, height: 900 },
  gevelCrepiWijnegemNa: { src: "/images/projects/gevelisolatie_crepi_wijnegem_na.PNG", alt: "Wijnegem gevel na gevelisolatie met crepi", width: 1086, height: 1448 },
  lozanastraatVoor: { src: "/images/projects/lozanastraatplatdak-voor-opt.jpg", alt: "Lozanastraat Antwerpen plat dak vóór renovatie", width: 900, height: 1125 },
  lozanastraatNa: { src: "/images/projects/lozanastraat-platdak-na-opt.jpg", alt: "Lozanastraat Antwerpen plat dak na renovatie", width: 900, height: 1125 },
  spuitkurkBefore1: { src: "/images/projects/spuitkurk-before-1.jpg", alt: "Gevel vóór spuitkurk afwerking", width: 786, height: 1048 },
  spuitkurkAfter1: { src: "/images/projects/spuitkurk-after-1.jpg", alt: "Gevel na spuitkurk afwerking — natuurlijke textuur", width: 849, height: 1132 },
  dakrenovatieWorker: { src: "/images/projects/dakrenovatie-schouw.jpg", alt: "Dakwerker bij dakrenovatie — vakkundige uitvoering", width: 960, height: 1280 },
  dakisolatieTeam: { src: "/images/projects/plat-dak-after.jpg", alt: "ISOPROTECH team bij dakisolatie", width: 1200, height: 900 },
  // Service photos
  asbestverwijdering: { src: "/images/services/asbestverwijdering.jpg", alt: "Veilige asbestverwijdering — vakman in beschermend pak", width: 1460, height: 820 },
  dakkapellen: { src: "/images/services/dakkapellen.png", alt: "Dakkapel wordt geplaatst op een hellend dak", width: 1200, height: 800 },
  dakrenovatie: { src: "/images/services/dakrenovatie.jpg", alt: "Dakrenovatie met nieuwe keramische dakpannen", width: 1080, height: 1920 },
  dakisolatieService: { src: "/images/services/dakisolatie.jpg", alt: "Dakisolatie op plat dak — PIR-platen en roofing", width: 1460, height: 820 },
  spuitkurk: { src: "/images/services/spuitkurk.jpg", alt: "Spuitkurk gevelafwerking close-up", width: 1200, height: 500 },
  crepiService: { src: "/images/services/crepi.jpg", alt: "Crepi gevelafwerking — strakke minerale pleister", width: 1080, height: 1620 },
} as const;
