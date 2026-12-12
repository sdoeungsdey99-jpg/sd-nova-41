/**
 * View 7: Documents & Lessons (ឯកសារ និងមេរៀន)
 * - Desktop 2-Column Promotion Announcement Banner (BUY 4 GET 1 FREE + Bonus $50-$100 + PDF Modal)
 * - All 8 Leader Cards (No star badges on avatars)
 * - CEO Vann Sitha VIP Card + 10 Sales Reset Lessons ALL EXPANDED by default in 2-Column Desktop Grid
 * - Category Filter Pills + Expand/Collapse All button + Copy Objection Scripts & Mottos
 */

window.Views = window.Views || {};

const CEO_SALES_RESET_LESSONS = [
  {
    num: 1, category: 'mindset', title: 'ការលក់ធ្លាក់ ≠ យើងធ្លាក់', tag: 'ផ្នត់គំនិត', badge: 'rose',
    summary: 'កុំឱ្យលទ្ធផលមួយរយៈ ក្លាយជាអត្តសញ្ញាណរបស់អ្នក។ ពេលការលក់ធ្លាក់ចុះ សកម្មភាពរបស់យើងត្រូវតែកើនឡើង!',
    dangerCycle: 'ការលក់ ↓ → អារម្មណ៍ ↓ → សកម្មភាព ↓ → ការតាមដាន ↓ → ការលក់កាន់តែធ្លាក់ ↓↓',
    rules: [
      { trigger: 'អតិថិជន ពិបាកបិទ', action: 'ជំនាញត្រូវតែកើនឡើង' },
      { trigger: 'អតិថិជន មិនទុកចិត្ត', action: 'ពង្រឹងការកសាងទំនុកចិត្តឱ្យល្អជាង' },
      { trigger: 'ការតាមដាន ម្តងមិនឆ្លើយ', action: 'ការតាមដានត្រូវតែល្អជាងមុន' },
      { trigger: 'ខ្លឹមសារ មិនទាក់ទាញ', action: 'ខ្លឹមសារត្រូវតែល្អជាងមុន' }
    ],
    motto: '«ពេលការលក់ធ្លាក់ចុះ សកម្មភាពរបស់យើងត្រូវតែ កើនឡើង!»'
  },
  {
    num: 2, category: 'mindset', title: 'ផ្តោតលើអ្វីដែលយើងអាចគ្រប់គ្រងបាន', tag: 'ការគ្រប់គ្រង', badge: 'emerald',
    summary: 'អ្នកលក់ដែលខ្សោយ ចំណាយពេលពន្យល់ថាហេតុអ្វីលក់មិនបាន។ អ្នកលក់ដែលខ្លាំង ចំណាយពេលរកថា ខ្លួនអាចធ្វើអ្វីបន្ថែមបាន!',
    cantControl: 'ទីផ្សារ, អាកាសធាតុ, គូប្រកួត, ប្រព័ន្ធ Facebook, និងស្ថានភាពថវិការបស់ភ្ញៀវ',
    canControl: 'សកម្មភាព, ជំនាញ, ការតាមដាន, ខ្លឹមសារ, សេវាកម្ម, អាកប្បកិរិយា, និងផ្នត់គំនិត',
    motto: '«អ្នកលក់ដែលខ្លាំង ចំណាយពេលរកថាខ្លួនអាចធ្វើអ្វីបន្ថែមបាន»'
  },
  {
    num: 3, category: 'process', title: 'កុំប្រាប់តែថា «លក់មិនដាច់»', tag: 'ដំណើរការលក់', badge: 'blue',
    summary: 'រកឱ្យឃើញថា ដំណើរការលក់ជាប់នៅត្រង់ណា តាមរយៈខ្សែសង្វាក់ទាំង ៦ ជំហាន។',
    steps: ['ឃើញ', 'ផ្ញើសារ', 'សន្ទនា', 'ទុកចិត្ត', 'សម្រេចចិត្ត', 'ទិញ', 'ទិញម្តងទៀត'],
    diagnostics: [
      { issue: 'មនុស្សមិនឃើញ', cause: 'បញ្ហាការផ្សព្វផ្សាយ ឬការទៅដល់អតិថិជន' },
      { issue: 'ឃើញ តែមិនផ្ញើសារ', cause: 'បញ្ហាខ្លឹមសារ ឬការផ្តល់ជូន (Offer)' },
      { issue: 'ផ្ញើសារ តែឆាតមិនបន្ត', cause: 'បញ្ហារបៀបសន្ទនា និងឆ្លើយតប' },
      { issue: 'ឆាតយូរ តែមិនជឿ', cause: 'បញ្ហាការកសាងទំនុកចិត្ត' },
      { issue: 'ជឿ តែមិនសម្រេចទិញ', cause: 'បញ្ហាដោះស្រាយការស្ទាក់ស្ទើរ ឬបិទការលក់' },
      { issue: 'ទិញម្តងហើយបាត់', cause: 'បញ្ហាថែទាំ និងការតាមដានអតិថិជន' }
    ],
    motto: 'សំណួរសំខាន់៖ «ការលក់របស់ខ្ញុំ ជាប់នៅត្រង់ណា?»'
  },
  {
    num: 4, category: 'process', title: 'គិតដូច «គ្រូពេទ្យផ្នែកលក់»', tag: 'ជំនាញប្រឹក្សា', badge: 'emerald',
    summary: 'ស្វែងយល់បញ្ហាមុនពេលណែនាំ! កុំប្រញាប់និយាយពីផលិតផល ប្រូម៉ូសិន ឬតម្លៃ មុនពេលយល់ថាភ្ញៀវកំពុងបារម្ភអ្វី។',
    doctorFormula: 'សួរ → ស្តាប់ → យល់ → ណែនាំ → បិទការលក់',
    doctorDesc: 'ការលក់ដែលល្អ មិនមែនជាការនិយាយច្រើនជាងអតិថិជនទេ។ វាជាការសួរល្អ ស្តាប់ល្អ យល់ត្រូវ ហើយណែនាំឱ្យសមនឹងតម្រូវការរបស់គាត់។',
    motto: '«សួរល្អ ស្តាប់ល្អ យល់ត្រូវ ទើបណែនាំត្រូវ»'
  },
  {
    num: 5, category: 'luca', title: 'ការស្ទាក់ស្ទើររបស់ភ្ញៀវ មិនមែនជាការបដិសេធទេ', tag: 'រូបមន្ត L.U.C.A.', badge: 'gold',
    summary: 'ពាក្យ «ថ្លៃ», «ចាំគិតសិន», «ខ្លាចមិនបានផល» មិនមែនមានន័យថាភ្ញៀវបដិសេធទេ គឺគាត់នៅមិនទាន់ឃើញតម្លៃ និងព័ត៌មានគ្រប់គ្រាន់។',
    lucaSteps: [
      { letter: 'L', km: 'ស្តាប់', desc: 'ស្តាប់ដោយយកចិត្តទុកដាក់ មិនកាត់សម្តី' },
      { letter: 'U', km: 'ស្វែងយល់', desc: 'ស្វែងយល់ពីអារម្មណ៍ និងការព្រួយបារម្ភពិត' },
      { letter: 'C', km: 'សួរបញ្ជាក់', desc: 'សួរសំណួរដេញដោលរកមូលហេតុជាក់លាក់' },
      { letter: 'A', km: 'ឆ្លើយ និងសួរបន្ត', desc: 'ដោះស្រាយក្តីបារម្ភ និងសួរសំណួរបិទការលក់' }
    ],
    scripts: [
      {
        objection: '«ថ្លៃពេកបង»',
        response: '«បាទ/ចាសបង ខ្ញុំយល់។ តែខ្ញុំសួរបន្តិចបានទេបង—បងមានអារម្មណ៍ថាតម្លៃលើសថវិកាដែលបងគ្រោងទុក ឬបងនៅមិនទាន់ប្រាកដថា គុណភាពវាសមនឹងតម្លៃនេះ?»'
      },
      {
        objection: '«ចាំគិតមើលសិន»',
        response: '«បាទ/ចាសបង។ មុនបងសម្រេច ខ្ញុំសូមសួរបងបន្តិចបានទេ? តើមានចំណុចណាដែលបងនៅមិនទាន់ប្រាកដចិត្ត—តម្លៃ របៀបប្រើ ឬបងនៅចង់ដឹងព័ត៌មានបន្ថែម?»'
      }
    ],
    motto: '«គោលបំណងគឺយល់បញ្ហាពិត ហើយជួយគាត់សម្រេចចិត្តដោយមានព័ត៌មានគ្រប់គ្រាន់»'
  },
  {
    num: 6, category: 'followup', title: 'ការតាមដានអតិថិជន មិនមែនជាការអង្វរឱ្យទិញទេ', tag: 'Follow-up', badge: 'indigo',
    summary: 'កុំតាមជំរុញឱ្យអតិថិជនទិញ — តែតាមដានដោយផ្តល់អ្វីដែលមានប្រយោជន៍ដល់គាត់។ បញ្ជីអតិថិជនក្នុង Inbox គឺជាឱកាសលក់របស់អ្នក!',
    rules: [
      { trigger: 'តាមដានដោយសួរសុខទុក្ខ', action: 'មិនចាប់ផ្តើមដោយការលក់ទំនិញភ្លាមៗ' },
      { trigger: 'តាមដានដោយផ្តល់គុណតម្លៃ', action: 'ជាព័ត៌មានមានប្រយោជន៍ទាក់ទងនឹងបញ្ហាដែលគាត់ធ្លាប់សួរ' },
      { trigger: 'តាមដានដោយមានមូលហេតុ', action: 'ពេលមានប្រូម៉ូសិន ឬព័ត៌មានថ្មីពិតប្រាកដដែលពាក់ព័ន្ធ' },
      { trigger: 'ការតាមដានល្អ', action: 'ជួយភ្ញៀវឱ្យមានព័ត៌មានគ្រប់គ្រាន់ មិនមែនផ្ញើ «យកអត់បង?» ដដែលៗទេ' }
    ],
    motto: '«បញ្ជីអតិថិជនក្នុង Inbox អាចជាបញ្ជីឱកាសលក់របស់អ្នក»'
  },
  {
    num: 7, category: 'process', title: 'ការលក់ជាល្បែងនៃចំនួន និងជំនាញ', tag: 'រូបមន្តលទ្ធផល', badge: 'indigo',
    summary: 'លទ្ធផល = សកម្មភាព × ជំនាញ (100 → 30 → 10 → 3)',
    funnel: 'ទាក់ទង 100 នាក់ → ចាប់អារម្មណ៍ 30 នាក់ → មានបំណងទិញ 10 នាក់ → ទិញ 3 នាក់',
    funnelDesc: '97 នាក់ដែលមិនទិញ មិនមែនមានន័យថាយើងបរាជ័យទេ។ ត្រូវស្វែងយល់ហេតុផល និងកែលម្អការតាមដានឱ្យល្អជាងមុន។',
    formula: 'លទ្ធផល = សកម្មភាព × ជំនាញ',
    motto: '«បើជំនាញមិនទាន់គ្រប់ ត្រូវបង្កើនសកម្មភាព • បើទាំងពីរកើនឡើង លទ្ធផលនឹងកើនឡើង!»'
  },
  {
    num: 8, category: 'action', title: 'ផែនការស្តារការលក់របស់ខ្ញុំ', tag: 'ផែនការសកម្មភាព', badge: 'gold',
    summary: 'កុំគ្រប់គ្រងតែ លទ្ធផល — ត្រូវគ្រប់គ្រង «សកម្មភាព» ដែលបង្កើត លទ្ធផល!',
    checklist: [
      '1. គោលដៅលក់ប្រចាំខែ (Monthly Target)',
      '2. សកម្មភាពប្រចាំថ្ងៃដែលត្រូវធ្វើ (Daily Activities)',
      '3. ចំនួនការតាមដានអតិថិជនប្រចាំថ្ងៃ (Follow-ups)',
      '4. ជំនាញមួយដែលនឹងពង្រឹង (Key Skill to Master)',
      '5. ការសន្យាមួយជាមួយខ្លួនឯង (Self-Commitment)'
    ],
    motto: 'សួរខ្លួនឯង៖ «តើសកម្មភាពដែលខ្ញុំធ្វើ សមនឹង Target ដែលខ្ញុំចង់បានទេ?»'
  },
  {
    num: 9, category: 'mindset', title: 'ការប្តេជ្ញាចិត្តលើសកម្មភាព', tag: 'វិន័យខ្លួនឯង', badge: 'rose',
    summary: 'ការផ្លាស់ប្តូរចាប់ផ្តើមពីអ្វីដែលយើងធ្វើបន្ទាប់ពីថ្ងៃនេះ។ កុំសន្យាតែជាមួយថ្នាក់ដឹកនាំ — ត្រូវសន្យាជាមួយខ្លួនឯង!',
    quoteBox: 'មិនចាំបាច់សន្យាថាខ្លួននឹងល្អឥតខ្ចោះទេ តែសន្យាថានឹងផ្លាស់ប្តូរសកម្មភាពដែលអាចវាស់បាន។',
    motto: '«កុំសន្យាតែជាមួយថ្នាក់ដឹកនាំ — ត្រូវសន្យាជាមួយខ្លួនឯង»'
  },
  {
    num: 10, category: 'mindset', title: 'ចំណុចចុងក្រោយដែលត្រូវចងចាំ', tag: 'គោលការណ៍មាស', badge: 'emerald',
    summary: 'យើងមិនរង់ចាំឱ្យទីផ្សារល្អ ទើបយើងខ្លាំងទេ។ ទោះទីផ្សារមិនផ្លាស់ប្តូរ តែយើងអាចផ្លាស់ប្តូរខ្លួនយើងបាន!',
    mantraList: [
      '• បើជំនាញ មិនគ្រប់ — រៀន។',
      '• បើខ្លឹមសារ មិនល្អ — កែ។',
      '• បើអតិថិជន មិនទុកចិត្ត — កសាងទំនុកចិត្ត។',
      '• បើបិទការលក់ មិនបាន — ហ្វឹកហាត់។',
      '• បើការតាមដាន មិនគ្រប់ — ធ្វើបន្ថែមឱ្យច្រើន។',
      '• បើដួល — ក្រោកឡើងវិញ!'
    ],
    motto: '«ធ្វើឱ្យបានពិត កុំគ្រាន់តែតាំងចិត្ត»'
  }
];

const ACADEMY_LEADERS = [
  { id: 'ceo', km: 'លោកអគ្គនាយក វណ្ណ ស៊ីថា', en: 'CEO VANN SITHA', role: 'CEO', title: 'អគ្គនាយក • Vann Sitha Trading Co., Ltd.', photo: 'assets/ceo-vann-sitha.jpg', countLabel: '10 មេរៀន', quote: '«ពេលការលក់ធ្លាក់ចុះ យើងត្រូវតែខ្លាំងឡើង»' },
  { id: 'founder', km: 'លោក ប៊ិច នោរ៉ា', en: 'BECH NORA', role: 'Founder', title: 'ស្ថាបនិក • Bostar Group', photo: 'assets/founder-bech-nora.jpg', countLabel: '3 មេរៀន', quote: '«ភាពជាអ្នកដឹកនាំ គឺការបង្កើតអ្នកដឹកនាំបន្ត!»', topics: [
    { num: 1, title: 'ទស្សនវិស័យ និងការកសាងប្រព័ន្ធអាជីវកម្មប្រកបដោយចីរភាព', tag: 'ចក្ខុវិស័យ', summary: 'យុទ្ធសាស្ត្រក្នុងការកំណត់ទិសដៅធំ និងការរៀបចំគ្រឹះអាជីវកម្មឱ្យមានស្ថិរភាព។', motto: '«ចក្ខុវិស័យច្បាស់លាស់ នាំទៅរកលទ្ធផលអស្ចារ្យ!»' },
    { num: 2, title: 'ភាពជាអ្នកដឹកនាំ និងការលើកទឹកចិត្តក្រុមការងារឆ្ពោះទៅរកគោលដៅរួម', tag: 'ភាពជាអ្នកដឹកនាំ', summary: 'សិល្បៈនៃការដឹកនាំមនុស្ស ការបង្កើតបរិយាកាសការងារវិជ្ជមាន និងការបណ្តុះស្មារតីទទួលខុសត្រូវខ្ពស់។', motto: '«ភាពជាអ្នកដឹកនាំ គឺការបង្កើតអ្នកដឹកនាំបន្ត!»' },
    { num: 3, title: 'យុទ្ធសាស្ត្រពង្រីកទីផ្សារ និងការបង្កើតកាលានុវត្តភាពថ្មីៗ', tag: 'យុទ្ធសាស្ត្រ', summary: 'ការវិភាគឱកាសទីផ្សារ ការពង្រីកបណ្តាញលក់ និងការច្នៃប្រឌិតដំណោះស្រាយ។', motto: '«ការរីកចម្រើនពិតប្រាកដ ចាប់ផ្តើមពីការហ៊ានផ្លាស់ប្តូរ និងសកម្មភាព!»' }
  ]},
  { id: 'yaith', km: 'លោក ហ៊ួរ យ៉ារិទ្ធ', en: 'HOU YARITH', role: 'Manager', title: 'Manager គ្រូបង្វឹកផ្នែកលក់', photo: 'assets/coach-hour-yaith.jpg', countLabel: '3 មេរៀន', quote: '«សំណួរត្រឹមត្រូវ នាំទៅរកការបិទការលក់ដ៏រលូន!»', topics: [
    { num: 1, title: 'តិចនិកសួរដេញដោល ដើម្បីឈានទៅរកការបិទការលក់ដោយស្វ័យប្រវត្ត', tag: 'បិទការលក់', summary: 'របៀបប្រើសំណួរបើក និងសំណួរនាំផ្លូវ ដើម្បីឱ្យអតិថិជនបង្ហាញតម្រូវការ និងយល់ព្រមទិញ។', motto: '«សំណួរត្រឹមត្រូវ នាំទៅរកការបិទការលក់ដ៏រលូន!»' },
    { num: 2, title: 'វិធីដោះស្រាយការស្ទាក់ស្ទើររបស់អតិថិជននៅវិនាទីចុងក្រោយ', tag: 'ដោះស្រាយស្ទាក់ស្ទើរ', summary: 'តិចនិកស្រាយចម្ងល់ពេលភ្ញៀវថា "ចាំគិតសិន" ប្រកបដោយភាពកក់ក្តៅ និងវិជ្ជាជីវៈ។', motto: '«ការស្ទាក់ស្ទើរ គឺជាសញ្ញានៃការចាប់អារម្មណ៍!»' },
    { num: 3, title: 'សិល្បៈនៃការផ្តល់ជម្រើស (Alternative Choice Close)', tag: 'ផ្តល់ជម្រើស', summary: 'របៀបសួរផ្តល់ជម្រើស (Option A ឬ Option B) ជំនួសឱ្យការសួរថាទិញ ឬមិនទិញ។', motto: '«ការបិទការលក់ គឺជាការជួយអតិថិជនជ្រើសរើសផ្លូវល្អបំផុត!»' }
  ]},
  { id: 'chanthy', km: 'លោក ហែម ចន្ធី', en: 'HEM CHANTHY', role: 'Manager', title: 'Manager គ្រូបង្វឹកចំណេះដឹងទូទៅ', photo: 'assets/manager-hem-chanthy.jpg', countLabel: '3 មេរៀន', quote: '«វិន័យហិរញ្ញវត្ថុ បង្កើតសេរីភាពពិតប្រាកដ!»', topics: [
    { num: 1, title: 'រូបមន្តគ្រប់គ្រងហិរញ្ញវត្ថុផ្ទាល់ខ្លួន និងការសន្សំសម្រាប់អ្នកលក់', tag: 'ហិរញ្ញវត្ថុ', summary: 'វិធីសាស្ត្របែងចែកចំណូលពីការលក់ កាត់បន្ថយចំណាយមិនចាំបាច់ និងបង្កើតទម្លាប់សន្សំ។', motto: '«រកបានច្រើនមិនសំខាន់ស្មើនឹងចេះទុកដាក់!»' },
    { num: 2, title: 'សិល្បៈនៃការស្គាល់ខ្លួនឯង (Self-Awareness)', tag: 'ស្គាល់ខ្លួនឯង', summary: 'ការឆ្លុះបញ្ចាំងពីខ្លួនឯង ស្គាល់ចំណុចខ្លាំង និងអភិវឌ្ឍសក្ដានុពលលាក់កំបាំង។', motto: '«ពេលអ្នកស្គាល់ខ្លួនឯងច្បាស់ គ្មានឧបសគ្គណាអាចរារាំងបានឡើយ!»' },
    { num: 3, title: 'ឥរិយាបថនៅកន្លែងធ្វើការ និងក្រមសីលធម៌វិជ្ជាជីវៈ', tag: 'ឥរិយាបថ', summary: 'ការគោរពវិន័យ ការទំនាក់ទំនងវិជ្ជមាន និងការកសាងទំនាក់ទំនងល្អក្នុងស្ថាប័ន។', motto: '«ជំនាញធ្វើឱ្យយើងចាប់ផ្តើមបាន តែឥរិយាបថល្អធ្វើឱ្យយើងឈរជើងបានយូរ!»' }
  ]},
  { id: 'udom', km: 'លោក ប៊ិច ឧត្ដម', en: 'BECH UDOM', role: 'Manager', title: 'Manager អ្នកបច្ចេកទេស', photo: 'assets/manager-bech-udom.jpg', countLabel: '3 មេរៀន', quote: '«ទិន្នន័យច្បាស់លាស់ នាំទៅរកការគ្រប់គ្រងលក់ដ៏មានប្រសិទ្ធភាព!»', topics: [
    { num: 1, title: 'ការរៀបចំប្រព័ន្ធគ្រប់គ្រងទិន្នន័យអតិថិជន និងការតាមដានស្តង់ដា', tag: 'ប្រព័ន្ធការងារ', summary: 'វិធីសាស្ត្ររៀបចំទិន្នន័យភ្ញៀវឱ្យមានរបៀបរៀបរយ ដើម្បីកុំឱ្យបាត់បង់ឱកាសលក់។', motto: '«ទិន្នន័យច្បាស់លាស់ នាំទៅរកការគ្រប់គ្រងលក់ដ៏មានប្រសិទ្ធភាព!»' },
    { num: 2, title: 'គន្លឹះដោះស្រាយបញ្ហាបច្ចេកទេស និងការគាំទ្រកូនក្រុម', tag: 'គាំទ្រក្រុម', summary: 'ការឈរនៅពីក្រោយ និងផ្តល់ការគាំទ្រផ្នែកបច្ចេកទេសភ្លាមៗជូនក្រុមការងារ។', motto: '«ការគាំទ្ររហ័ស បង្កើតទំនុកចិត្តខ្ពស់ក្នុងក្រុមការងារ!»' },
    { num: 3, title: 'វិធីសាស្ត្របង្កើនប្រសិទ្ធភាពការងារ និងកាត់បន្ថយកំហុសបច្ចេកទេស', tag: 'គុណភាព', summary: 'បញ្ជីត្រួតពិនិត្យ (Checklist) ដើម្បីធានាការបំពេញការងារបានត្រឹមត្រូវ ១០០%។', motto: '«វិន័យ និងភាពហ្មត់ចត់ បង្កើតភាពឥតខ្ចោះនៃការងារ!»' }
  ]},
  { id: 'leanghak', km: 'លោក ស្រឿន លាងហាក់', en: 'SROEUN LEANGHAK', role: 'Manager', title: 'Manager បច្ចេកទេស', photo: 'assets/manager-sroeun-leanghak.jpg', countLabel: '3 មេរៀន', quote: '«សាមគ្គីភាពជាកម្លាំង ភាពជាក្រុមជាជោគជ័យ!»', topics: [
    { num: 1, title: 'តិចនិកដោះស្រាយបញ្ហាចំពោះមុខជូនអតិថិជន និងសេវាកម្មរហ័ស', tag: 'ដោះស្រាយរហ័ស', summary: 'សិល្បៈនៃការស្តាប់ និងការសម្របសម្រួលដោះស្រាយកង្វល់របស់ភ្ញៀវដោយភាពទន់ភ្លន់។', motto: '«ការដោះស្រាយបញ្ហារហ័ស បង្កើតការពេញចិត្តយូរអង្វែង!»' },
    { num: 2, title: 'ការកសាងសាមគ្គីភាព និងការលើកទឹកចិត្តក្រុម', tag: 'សាមគ្គីភាព', summary: 'វិធីបង្កើតបរិយាកាសស្និទ្ធស្នាល ជួយគ្នាទៅវិញទៅមក និងរក្សាថាមពលលក់។', motto: '«សាមគ្គីភាពជាកម្លាំង ភាពជាក្រុមជាជោគជ័យ!»' },
    { num: 3, title: 'ការកសាងទំនាក់ទំនងល្អជាមួយអតិថិជន (Referral System)', tag: 'សេវាកម្មល្អ', summary: 'របៀបថែទាំអតិថិជនចាស់ៗឱ្យក្លាយជាអ្នកណែនាំភ្ញៀវថ្មីៗបន្តទៀត។', motto: '«អតិថិជនសប្បាយចិត្ត គឺជាអ្នកលក់ដ៏ពូកែបំផុតរបស់យើង!»' }
  ]},
  { id: 'masya', km: 'អ្នកគ្រូ សូត្រ ម៉ាស់យ៉ា', en: 'SOT MASYA', role: 'Health', title: 'សៀវភៅ រោគស្ត្រី · សុខភាពស្ត្រី', photo: 'assets/coach-sot-masya.jpg', countLabel: '១៧ មេរៀន', quote: '«សុខភាពល្អ គឺជាទ្រព្យសម្បត្តិទី១ និងជាគ្រឹះនៃថាមពលលក់»', topics: [] },
  { id: 'sdoeung', km: 'លោក ស្ដី ស្ដើង', en: 'SDEY SDOEUNG', role: 'Manager', title: 'Manager បច្ចេកទេស និង អភិវឌ្ឍន៍កម្មវិធី', photo: 'assets/leader-sdey-sdoeung.jpg', countLabel: '4 មេរៀន', quote: '«AI និងបច្ចេកវិទ្យាមិនជំនួសយើងទេ តែអ្នកចេះប្រើ AI នឹងជំនួសអ្នកមិនចេះប្រើ!»', topics: [
    { num: 1, title: 'ការប្រើប្រាស់ប្រព័ន្ធ SD Dashboard & ជំនួយការ AI (Gemini, ChatGPT)', tag: 'AI & System', summary: 'របៀបទាញយកផលប្រយោជន៍អតិបរមាពី Dashboard និង AI ដើម្បីពន្លឿនការងារលក់។', motto: '«ប្រើប្រាស់ AI ឱ្យដូចជាជំនួយការផ្ទាល់ខ្លួន!»' },
    { num: 2, title: 'យុទ្ធសាស្ត្រគ្រប់គ្រង Facebook Page & ការកសាងទំនុកចិត្ត', tag: 'FB Page', summary: 'គន្លឹះរៀបចំ Facebook Page ឱ្យមានស្តង់ដាវិជ្ជាជីវៈ និងឆ្លើយតប Inbox រហ័ស។', motto: '«Facebook Page មានស្តង់ដា ទាក់ទាញភ្ញៀវឥតឈប់ឈរ!»' },
    { num: 3, title: 'ជំនាញកុំព្យូទ័រ និងការកាត់តវីដេអូខ្លី (CapCut/Canva)', tag: 'Video & PC', summary: 'ការកាត់តវីដេអូខ្លីៗ (TikTok, Reels) និងការឌីហ្សាញរូបភាពមាតិកាលក់ឱ្យទាក់ទាញ។', motto: '«វីដេអូស្អាត ធ្វើឱ្យការលក់កាន់តែទាក់ទាញ!»' },
    { num: 4, title: 'ការអភិវឌ្ឍខ្លួនឱ្យទាន់បច្ចេកវិទ្យា (Continuous Upskilling)', tag: 'Digital Mindset', summary: 'ផ្នត់គំនិតរៀនសូត្របច្ចេកវិទ្យាថ្មីៗរាល់ថ្ងៃ និងប្រព័ន្ធស្វ័យប្រវត្តិកម្ម។', motto: '«អ្នកដែលរៀនមិនឈប់ គឺជាអ្នកដែលដើរទាន់សម័យកាល!»' }
  ]}
];

window.selectAcademyLeader = function (id) {
  AppState.activeTrainer = id;
  renderCurrentView();
};

window.setCeoLessonCategory = function (cat) {
  AppState.ceoLessonCategory = cat;
  renderCurrentView();
};

window.toggleCeoLesson = function (num) {
  const cur = AppState.expandedLessons[num];
  AppState.expandedLessons[num] = (cur === false) ? true : false;
  renderCurrentView();
};

window.setMasyaCategory = function (cat) {
  AppState.masyaCategory = cat || 'all';
  renderCurrentView();
};

window.setMasyaSearch = function (q) {
  AppState.masyaSearch = String(q || '');
  renderCurrentView();
};

window.toggleMasyaLesson = function (num) {
  if (!AppState.expandedMasyaLessons) AppState.expandedMasyaLessons = {};
  AppState.expandedMasyaLessons[num] = !AppState.expandedMasyaLessons[num];
  renderCurrentView();
};

window.toggleAllMasyaLessons = function () {
  if (!AppState.expandedMasyaLessons) AppState.expandedMasyaLessons = {};
  const list = Array.isArray(window.GYNECOLOGY_LESSONS) ? window.GYNECOLOGY_LESSONS : [];
  const anyCollapsed = list.some(l => !AppState.expandedMasyaLessons[l.num]);
  list.forEach(l => { AppState.expandedMasyaLessons[l.num] = anyCollapsed; });
  renderCurrentView();
};

function renderMasyaDesktopSectionHTML() {
  const meta = window.GYNECOLOGY_BOOK_META || {
    title: 'សៀវភៅ រោគស្ត្រី',
    subtitle: 'អ្នកលក់ឆ្នើម គឺជាអ្នកលក់ដែលមានជំនាញក្នុងវិស័យដែលខ្លួនលក់',
    author: 'រៀបរៀងដោយ៖ អគ្គនាយក វណ្ណ ស៊ីថា',
    copyright: 'រក្សាសិទ្ធិដោយ វណ្ណ ស៊ីថា ត្រេឌីង ឯ.ក · ២០.០២.២០២៦'
  };
  const lessons = Array.isArray(window.GYNECOLOGY_LESSONS) ? window.GYNECOLOGY_LESSONS : [];
  const cat = AppState.masyaCategory || 'all';
  const q = String(AppState.masyaSearch || '').trim().toLowerCase();
  const expandedMap = AppState.expandedMasyaLessons || {};
  const anyCollapsed = lessons.some(l => !expandedMap[l.num]);

  const filtered = lessons.filter(l => {
    if (cat !== 'all' && l.category !== cat) return false;
    if (!q) return true;
    const hay = [l.title, l.tag, l.summary, l.copyText || '', ...(l.sections || []).flatMap(s => [s.heading, ...(s.items || [])])].join(' ').toLowerCase();
    return hay.includes(q);
  });

  const toneStyles = {
    sky:     { bg: 'rgba(14,165,233,0.09)',  bd: 'rgba(14,165,233,0.28)',  tx: '#0284c7' },
    amber:   { bg: 'rgba(245,158,11,0.09)',  bd: 'rgba(245,158,11,0.28)',  tx: '#d97706' },
    rose:    { bg: 'rgba(244,63,94,0.09)',   bd: 'rgba(244,63,94,0.28)',   tx: '#e11d48' },
    emerald: { bg: 'rgba(16,185,129,0.09)',  bd: 'rgba(16,185,129,0.28)',  tx: '#059669' },
    pink:    { bg: 'rgba(236,72,153,0.09)',  bd: 'rgba(236,72,153,0.28)',  tx: '#db2777' }
  };

  return `
    <div style="padding:14px 16px;border-radius:14px;background:linear-gradient(135deg,rgba(236,72,153,0.12),rgba(244,63,94,0.08));border:1px solid rgba(236,72,153,0.28);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <h4 style="font-size:15px;font-weight:800;color:var(--text-primary);">${ERP.escapeHtml(meta.title)}</h4>
          <span class="badge" style="background:rgba(236,72,153,0.16);color:#db2777;border:1px solid rgba(236,72,153,0.32);">១៧ មេរៀនផ្លូវការ</span>
        </div>
        <div style="font-size:12.5px;font-weight:600;color:#db2777;margin-top:3px;">${ERP.escapeHtml(meta.subtitle)}</div>
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">${ERP.escapeHtml(meta.author)} · ${ERP.escapeHtml(meta.copyright)}</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <input type="search" class="erp-input" style="width:240px;" placeholder="ស្វែងរកអាការៈ (ធ្លាក់ស, គីស, តម...)"
               value="${ERP.escapeHtml(AppState.masyaSearch || '')}" oninput="setMasyaSearch(this.value)">
        <button type="button" class="header-btn" onclick="toggleAllMasyaLessons()">
          <i data-lucide="chevrons-up-down"></i>
          <span>${anyCollapsed ? 'ពន្លាទាំងអស់' : 'បង្រួមទាំងអស់'}</span>
        </button>
      </div>
    </div>

    <div class="tab-bar" style="flex-wrap:wrap;">
      <button type="button" class="tab-btn ${cat === 'all' ? 'active' : ''}" onclick="setMasyaCategory('all')">✨ ទាំងអស់ (${lessons.length})</button>
      <button type="button" class="tab-btn ${cat === 'general' ? 'active' : ''}" onclick="setMasyaCategory('general')">🩺 បញ្ហាទូទៅ</button>
      <button type="button" class="tab-btn ${cat === 'conditions' ? 'active' : ''}" onclick="setMasyaCategory('conditions')">🔬 ជំងឺឯកទេស</button>
      <button type="button" class="tab-btn ${cat === 'beauty' ? 'active' : ''}" onclick="setMasyaCategory('beauty')">✨ សម្រស់ &amp; អ័រម៉ូន</button>
      <button type="button" class="tab-btn ${cat === 'diet' ? 'active' : ''}" onclick="setMasyaCategory('diet')">🥗 របបអាហារ</button>
    </div>

    <div class="grid-2" style="align-items:start;">
      ${filtered.map(l => {
        const isExp = Boolean(expandedMap[l.num] || q);
        return `
          <div class="card card-lift" style="padding:16px;display:flex;flex-direction:column;gap:10px;">
            <div onclick="toggleMasyaLesson(${l.num})" style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;cursor:pointer;">
              <div style="display:flex;align-items:flex-start;gap:10px;min-width:0;flex:1;">
                <span style="width:28px;height:28px;border-radius:9px;background:linear-gradient(135deg,#ec4899,#f43f5e);color:#FFFFFF;font-weight:800;font-size:12px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${l.num}</span>
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
                    <span class="badge" style="background:rgba(236,72,153,0.14);color:#db2777;border:1px solid rgba(236,72,153,0.3);font-size:10.5px;">${ERP.escapeHtml(l.tag)}</span>
                  </div>
                  <h4 style="font-size:13.5px;font-weight:800;line-height:1.35;">${ERP.escapeHtml(l.title)}</h4>
                  <p style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${ERP.escapeHtml(l.summary)}</p>
                </div>
              </div>
              <i data-lucide="${isExp ? 'chevron-up' : 'chevron-down'}" style="width:18px;height:18px;color:var(--text-muted);flex-shrink:0;"></i>
            </div>
            ${isExp ? `
              <div style="display:flex;flex-direction:column;gap:8px;padding-top:10px;border-top:1px solid var(--border-subtle);">
                ${(l.sections || []).map(sec => {
                  const ts = toneStyles[sec.tone] || toneStyles.pink;
                  return `
                    <div style="padding:10px 12px;border-radius:10px;background:${ts.bg};border:1px solid ${ts.bd};font-size:12px;">
                      <div style="font-weight:800;color:${ts.tx};margin-bottom:4px;">${ERP.escapeHtml(sec.heading)}</div>
                      <ul style="margin:0;padding-left:16px;display:flex;flex-direction:column;gap:3px;color:var(--text-primary);line-height:1.5;">
                        ${(sec.items || []).map(it => `<li>${ERP.escapeHtml(it)}</li>`).join('')}
                      </ul>
                    </div>
                  `;
                }).join('')}
                ${l.copyText ? `
                  <div style="display:flex;justify-content:flex-end;">
                    <button type="button" class="badge" style="background:rgba(236,72,153,0.15);color:#db2777;border:1px solid rgba(236,72,153,0.3);cursor:pointer;" onclick="ERP.copyText('${ERP.escapeHtml(l.copyText)}', 'បានចម្លងឃ្លាប្រឹក្សាអតិថិជន ✓')">ចម្លងឃ្លាប្រឹក្សា</button>
                  </div>
                ` : ''}
              </div>
            ` : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

window.toggleAllCeoLessons = function () {
  const anyCollapsed = CEO_SALES_RESET_LESSONS.some(l => AppState.expandedLessons[l.num] === false);
  const next = anyCollapsed ? true : false;
  CEO_SALES_RESET_LESSONS.forEach(l => { AppState.expandedLessons[l.num] = next; });
  renderCurrentView();
};

window.openPromoPdfModal = function () {
  openErpModal(
    `<i data-lucide="file-text" style="color:var(--orange);"></i> <span>ឯកសារដើម — លិខិតជូនដំណឹងប្រម៉ូសិនផ្លូវការ</span>`,
    `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <span style="font-size:12.5px;color:var(--text-secondary);">ក្រុមហ៊ុន វណ្ណ ស៊ីថា ត្រេឌីង • អនុវត្ត ០១ វិច្ឆិកា ដល់ ៣១ ធ្នូ ២០២៦</span>
          <a href="assets/vst-promo-announcement-nov2026.pdf" target="_blank" download="VST_Promotion_Announcement_Nov2026.pdf" class="header-btn primary">
            <i data-lucide="download"></i> ទាញយក PDF
          </a>
        </div>
        <iframe src="assets/vst-promo-announcement-nov2026.pdf" style="width:100%;height:520px;border:1px solid var(--border-subtle);border-radius:12px;background:#FFFFFF;"></iframe>
      </div>
    `
  );
};

function renderCeoLessonDetail(l) {
  if (l.num === 1) {
    return `
      <div style="padding:10px 12px;border-radius:10px;background:var(--rose-soft);border:1px solid var(--rose-border);font-size:12px;color:var(--rose-text);font-weight:600;">
        ⚠️ <strong>វដ្តគ្រោះថ្នាក់៖</strong> ${l.dangerCycle}
      </div>
      <div style="padding:12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:6px;font-size:12px;">
        <strong style="margin-bottom:2px;">៤ ច្បាប់ពេលការលក់ធ្លាក់ចុះ៖</strong>
        ${l.rules.map(r => `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid var(--border-subtle);"><span>• ${r.trigger}</span><strong style="color:var(--emerald-text);text-align:right;">➔ ${r.action}</strong></div>`).join('')}
      </div>
    `;
  }
  if (l.num === 2) {
    return `
      <div class="grid-2" style="gap:10px;">
        <div style="padding:10px 12px;border-radius:10px;background:var(--rose-soft);border:1px solid var(--rose-border);font-size:12px;">
          <strong style="color:var(--rose-text);display:block;margin-bottom:4px;">❌ មិនអាចគ្រប់គ្រង៖</strong>
          <span style="color:var(--text-secondary);">${l.cantControl}</span>
        </div>
        <div style="padding:10px 12px;border-radius:10px;background:var(--emerald-soft);border:1px solid var(--emerald-border);font-size:12px;">
          <strong style="color:var(--emerald-text);display:block;margin-bottom:4px;">✅ អាចគ្រប់គ្រងបាន៖</strong>
          <span>${l.canControl}</span>
        </div>
      </div>
    `;
  }
  if (l.num === 3) {
    return `
      <div style="padding:10px 12px;border-radius:10px;background:var(--gold-soft);border:1px solid var(--gold-border);font-size:11.5px;font-weight:700;color:var(--gold-text);text-align:center;">
        ${l.steps.join(' ➔ ')}
      </div>
      <div style="padding:12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:5px;font-size:12px;">
        ${l.diagnostics.map(d => `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid var(--border-subtle);"><span>• ${d.issue}</span><strong style="color:var(--orange-text);text-align:right;">➔ ${d.cause}</strong></div>`).join('')}
      </div>
    `;
  }
  if (l.num === 4) {
    return `
      <div style="padding:12px;border-radius:10px;background:var(--emerald-soft);border:1px solid var(--emerald-border);font-size:12.5px;">
        <div style="font-weight:800;color:var(--emerald-text);text-align:center;margin-bottom:6px;">${l.doctorFormula}</div>
        <p style="font-size:12px;color:var(--text-secondary);">${l.doctorDesc}</p>
      </div>
    `;
  }
  if (l.num === 5) {
    return `
      <div class="grid-2" style="gap:8px;">
        ${l.lucaSteps.map(s => `
          <div style="padding:9px 11px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);font-size:11.5px;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;">
              <span class="badge gold mono">${s.letter}</span>
              <strong>${s.km}</strong>
            </div>
            <div style="color:var(--text-muted);">${s.desc}</div>
          </div>
        `).join('')}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${l.scripts.map(sc => `
          <div style="padding:10px 12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);font-size:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
              <strong style="color:var(--rose-text);">ពេលភ្ញៀវថា៖ ${sc.objection}</strong>
              <button type="button" class="badge orange" onclick="ERP.copyText('${ERP.escapeHtml(sc.response)}', 'បានចម្លងវិធីឆ្លើយតបភ្ញៀវ ✓')">Copy</button>
            </div>
            <div style="color:var(--text-secondary);font-style:italic;">${sc.response}</div>
          </div>
        `).join('')}
      </div>
    `;
  }
  if (l.num === 6) {
    return `
      <div style="padding:12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:6px;font-size:12px;">
        ${l.rules.map(r => `<div style="padding:4px 0;border-bottom:1px solid var(--border-subtle);"><strong>• ${r.trigger}៖</strong> <span style="color:var(--text-secondary);">${r.action}</span></div>`).join('')}
      </div>
    `;
  }
  if (l.num === 7) {
    return `
      <div style="padding:12px;border-radius:10px;background:var(--indigo-soft);border:1px solid var(--indigo-border);text-align:center;">
        <div style="font-size:12px;font-weight:700;margin-bottom:6px;">${l.funnel}</div>
        <span class="badge indigo mono">${l.formula}</span>
        <p style="font-size:12px;color:var(--text-secondary);margin-top:8px;">${l.funnelDesc}</p>
      </div>
    `;
  }
  if (l.num === 8) {
    return `
      <div style="padding:12px;border-radius:10px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);font-size:12px;display:flex;flex-direction:column;gap:5px;">
        <strong>៥ សកម្មភាពស្តារការលក់ប្រចាំថ្ងៃ៖</strong>
        ${l.checklist.map(c => `<div style="color:var(--text-secondary);">• ${c}</div>`).join('')}
      </div>
    `;
  }
  if (l.num === 9) {
    return `
      <div style="padding:12px;border-radius:10px;background:var(--rose-soft);border:1px solid var(--rose-border);font-size:12.5px;color:var(--text-primary);font-style:italic;">
        “${l.quoteBox}”
      </div>
    `;
  }
  if (l.num === 10) {
    return `
      <div style="padding:12px;border-radius:10px;background:var(--emerald-soft);border:1px solid var(--emerald-border);font-size:12px;display:flex;flex-direction:column;gap:4px;">
        <strong style="color:var(--emerald-text);margin-bottom:2px;">៦ វិធានក្រោកឈរឡើងវិញ (Sales Mantra)៖</strong>
        ${l.mantraList.map(m => `<div style="font-weight:600;">${m}</div>`).join('')}
      </div>
    `;
  }
  return '';
}

window.Views.learning = function () {
  const activeId = AppState.activeTrainer || 'ceo';
  const curLeader = ACADEMY_LEADERS.find(l => l.id === activeId) || ACADEMY_LEADERS[0];
  const cat = AppState.ceoLessonCategory || 'all';
  const filteredCeo = cat === 'all' ? CEO_SALES_RESET_LESSONS : CEO_SALES_RESET_LESSONS.filter(l => l.category === cat);
  const anyCollapsed = CEO_SALES_RESET_LESSONS.some(l => AppState.expandedLessons[l.num] === false);

  return `
    <div class="view-wrap">
      <!-- ==================== 1. DESKTOP PROMOTION ANNOUNCEMENT ==================== -->
      <div class="hero-banner orange" style="text-align:center;">
        <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:6px;">
          <span style="font-size:24px;">🎁</span>
          <h2 style="font-size:22px;font-weight:800;color:var(--text-primary);">កម្មវិធីប្រូម៉ូសិន &amp; តម្លៃថ្មី</h2>
        </div>
        <div style="font-size:14px;font-weight:800;color:var(--gold-text);">ក្រុមហ៊ុន វណ្ណ ស៊ីថា ត្រេឌីង (VANN SITHA TRADING CO., LTD.)</div>
        <div style="font-size:12.5px;color:var(--text-secondary);margin-top:4px;">សេចក្តីជូនដំណឹងផ្លូវការ • អនុវត្តពី ០១ វិច្ឆិកា ដល់ ៣១ ធ្នូ ២០២៦</div>
        <div style="margin-top:10px;">
          <span class="badge orange mono">BUY 4 GET 1 FREE • BONUS $50 - $100</span>
        </div>
      </div>

      <!-- Desktop 2-Column Grid: Customer Value | Seller Rewards -->
      <div class="grid-2">
        <!-- Customer Value & Official Price Table -->
        <div class="card card-lift" style="display:flex;flex-direction:column;gap:14px;">
          <div class="card-header" style="margin-bottom:0;">
            <div>
              <div class="card-title">🎁 ការចំណេញរបស់អតិថិជន</div>
              <div class="card-subtitle">ទិញ ០៤ ប្រអប់ ថែមជូន ០១ ប្រអប់ ឥតគិតថ្លៃ!</div>
            </div>
            <span class="badge emerald">BUY 4 GET 1 FREE</span>
          </div>

          <div style="padding:12px 14px;border-radius:12px;background:var(--emerald-soft);border:1px solid var(--emerald-border);font-size:12.5px;">
            ចំណាយត្រឹម <strong class="mono" style="color:var(--gold-text);font-size:14px;">150$</strong> (5,700฿) បានដល់ទៅ
            <strong style="color:var(--emerald-text);font-size:14px;">05 ប្រអប់</strong>
            (មធ្យមត្រឹម <strong>30$/ប្រអប់</strong> — សន្សំបាន <strong>75$</strong>)
          </div>

          <div class="erp-table-wrap" style="max-height:none;">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>ចំនួន</th>
                  <th class="text-center">ចាស់ ($)</th>
                  <th class="text-center">ថ្មី ($)</th>
                  <th class="text-center">ចាស់ (฿)</th>
                  <th class="text-center">ថ្មី (฿)</th>
                  <th class="text-right">ការចំណេញ</th>
                </tr>
              </thead>
              <tbody>
                <tr><td><strong>01 ប្រអប់</strong></td><td class="text-center mono" style="text-decoration:line-through;color:var(--text-muted);">50$</td><td class="text-center mono" style="font-weight:800;color:var(--emerald-text);">45$</td><td class="text-center mono" style="text-decoration:line-through;color:var(--text-muted);">2,000฿</td><td class="text-center mono" style="font-weight:800;color:var(--emerald-text);">1,800฿</td><td class="text-right" style="color:var(--emerald-text);">ចុះ 5$</td></tr>
                <tr><td><strong>02 ប្រអប់</strong></td><td class="text-center mono" style="text-decoration:line-through;color:var(--text-muted);">90$</td><td class="text-center mono" style="font-weight:800;color:var(--emerald-text);">80$</td><td class="text-center mono" style="text-decoration:line-through;color:var(--text-muted);">3,400฿</td><td class="text-center mono" style="font-weight:800;color:var(--emerald-text);">3,000฿</td><td class="text-right" style="color:var(--emerald-text);">ចុះ 10$</td></tr>
                <tr><td><strong>03 ប្រអប់</strong></td><td class="text-center mono" style="text-decoration:line-through;color:var(--text-muted);">135$</td><td class="text-center mono" style="font-weight:800;color:var(--emerald-text);">120$</td><td class="text-center mono" style="text-decoration:line-through;color:var(--text-muted);">4,700฿</td><td class="text-center mono" style="font-weight:800;color:var(--emerald-text);">4,500฿</td><td class="text-right" style="color:var(--emerald-text);">ចុះ 15$</td></tr>
                <tr style="background:var(--gold-soft);"><td><strong style="color:var(--gold-text);">04 ប្រអប់</strong></td><td class="text-center">—</td><td class="text-center mono" style="font-weight:800;color:var(--gold-text);">150$</td><td class="text-center">—</td><td class="text-center mono" style="font-weight:800;color:var(--gold-text);">5,700฿</td><td class="text-right" style="font-weight:800;color:var(--gold-text);">🔥 ថែម 1 Free</td></tr>
                <tr><td><strong>05 ប្រអប់</strong></td><td class="text-center mono">180$</td><td class="text-center mono" style="font-weight:800;color:var(--emerald-text);">180$</td><td class="text-center mono">6,400฿</td><td class="text-center mono" style="font-weight:800;color:var(--emerald-text);">6,400฿</td><td class="text-right" style="color:var(--text-muted);">36$/ប្រអប់</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Seller Advantage & Cash Bonus -->
        <div class="card card-lift" style="display:flex;flex-direction:column;gap:14px;">
          <div class="card-header" style="margin-bottom:0;">
            <div>
              <div class="card-title">🚀 ឱកាសចំណេញ &amp; រង្វាន់អ្នកលក់</div>
              <div class="card-subtitle">Seller Benefits &amp; Cash Incentives</div>
            </div>
            <span class="badge indigo">BONUS +$50 / +$100</span>
          </div>

          <div style="padding:14px;border-radius:12px;background:var(--indigo-soft);border:1px solid var(--indigo-border);font-size:12.5px;">
            <strong style="color:var(--indigo-text);display:block;margin-bottom:4px;">💡 ក្រុមហ៊ុនទទួលខុសត្រូវថ្លៃដើមប្រអប់ថែម ១០០%</strong>
            <span style="color:var(--text-secondary);">អ្នកលក់ទូទាត់ថ្លៃដើមឱ្យក្រុមហ៊ុនតែ <strong>04 ប្រអប់ប៉ុណ្ណោះ</strong> ចំណែកប្រអប់ថែម 01 ប្រអប់ ជាការទទួលខុសត្រូវរបស់ក្រុមហ៊ុន។</span>
          </div>

          <div class="grid-2" style="gap:12px;">
            <div style="padding:16px;border-radius:14px;background:var(--gold-soft);border:1px solid var(--gold-border);">
              <span class="badge gold">🎯 គោលដៅទី ១</span>
              <div style="font-size:13px;margin-top:8px;">លក់បាន <strong>100 ប្រអប់</strong></div>
              <div class="mono" style="font-size:26px;font-weight:800;color:var(--gold-text);margin-top:6px;">+$50</div>
              <div style="font-size:11.5px;color:var(--text-muted);">ដុល្លារសុទ្ធ (Cash Bonus)</div>
            </div>

            <div style="padding:16px;border-radius:14px;background:var(--orange-soft);border:1px solid var(--orange-border);">
              <span class="badge orange">🏆 គោលដៅទី ២ (VIP)</span>
              <div style="font-size:13px;margin-top:8px;">លក់បាន <strong>150 ប្រអប់</strong></div>
              <div class="mono" style="font-size:26px;font-weight:800;color:var(--orange-text);margin-top:6px;">+$100</div>
              <div style="font-size:11.5px;color:var(--text-muted);">ដុល្លារសុទ្ធ (Cash Bonus)</div>
            </div>
          </div>

          <!-- 5 Products + Official PDF -->
          <div style="padding:12px 14px;border-radius:12px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:auto;">
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              <span class="badge blue">💊 Kidney Pro</span>
              <span class="badge indigo">🛡️ Pro D.O</span>
              <span class="badge emerald">🌿 Yong Liang</span>
              <span class="badge emerald">✨ Yong Liang Plus</span>
              <span class="badge gold">💎 S.G Pro</span>
            </div>
            <button type="button" class="header-btn primary" onclick="openPromoPdfModal()">
              <i data-lucide="file-text"></i> បើកឯកសារ PDF ដើម
            </button>
          </div>
        </div>
      </div>

      <!-- ==================== 2. ALL 8 LEADER SELECTOR CARDS (No Star Badges) ==================== -->
      <div class="card">
        <div class="card-header" style="margin-bottom:10px;">
          <div class="card-title"><i data-lucide="graduation-cap" style="color:var(--gold);"></i> ថ្នាក់ដឹកនាំ &amp; គ្រូបង្វឹកឆ្នើម (៨ រូប)</div>
          <span class="badge neutral">ចុចលើកាតដើម្បីមើលមេរៀន</span>
        </div>

        <div class="leader-strip">
          ${ACADEMY_LEADERS.map(l => `
            <div class="leader-chip ${l.id === activeId ? 'active' : ''}" onclick="selectAcademyLeader('${l.id}')">
              <img src="${l.photo}" onerror="this.src='assets/bostar-gold-crest.png'" alt="${ERP.escapeHtml(l.km)}"
                   class="avatar-sq" style="width:62px;height:62px;border:2px solid ${l.id === activeId ? 'var(--gold)' : 'var(--border-strong)'};">
              <div style="width:100%;min-width:0;">
                <div style="font-size:12.5px;font-weight:800;" class="truncate">${ERP.escapeHtml(l.km)}</div>
                <div class="mono truncate" style="font-size:10px;font-weight:700;color:var(--gold-text);margin-top:2px;">${ERP.escapeHtml(l.en)}</div>
              </div>
              <div style="display:flex;gap:5px;justify-content:center;">
                <span class="badge neutral">${ERP.escapeHtml(l.role)}</span>
                <span class="badge gold">${ERP.escapeHtml(l.countLabel)}</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- ==================== 3. ACTIVE LEADER LESSONS ==================== -->
      ${curLeader.id === 'ceo' ? `
        <!-- CEO VIP Profile Card -->
        <div class="hero-banner gold">
          <div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap;">
            <img src="assets/ceo-vann-sitha.jpg" onerror="this.src='assets/bostar-gold-crest.png'" alt="CEO Vann Sitha"
                 class="avatar-sq" style="width:88px;height:88px;border:2px solid var(--gold);box-shadow:var(--shadow-md);">
            <div style="flex:1;min-width:240px;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="badge gold">👑 អ្នកបណ្ដុះបណ្ដាល • SALES RESET</span>
                <span class="badge emerald">រូបមន្ត L.U.C.A.</span>
              </div>
              <h3 style="font-size:21px;font-weight:800;margin-top:6px;">លោកអគ្គនាយក វណ្ណ ស៊ីថា</h3>
              <div class="mono" style="font-size:12.5px;font-weight:700;color:var(--gold-text);">CEO VANN SITHA • អគ្គនាយកក្រុមហ៊ុន វណ្ណ ស៊ីថា ត្រេឌីង ឯ.ក</div>
              <div style="margin-top:8px;font-size:13px;color:var(--text-secondary);">
                <strong>«ពេលការលក់ធ្លាក់ចុះ យើងត្រូវតែខ្លាំងឡើង»</strong> — ការលក់ធ្លាក់ ≠ យើងធ្លាក់!
              </div>
            </div>
          </div>
        </div>

        <!-- Category Filter + Expand/Collapse All Bar -->
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <div class="tab-bar" style="flex-wrap:wrap;">
            <button type="button" class="tab-btn ${cat === 'all' ? 'active' : ''}" onclick="setCeoLessonCategory('all')">✨ ទាំងអស់ (10)</button>
            <button type="button" class="tab-btn ${cat === 'mindset' ? 'active' : ''}" onclick="setCeoLessonCategory('mindset')">🧠 ផ្នត់គំនិត</button>
            <button type="button" class="tab-btn ${cat === 'process' ? 'active' : ''}" onclick="setCeoLessonCategory('process')">🎯 ដំណើរការលក់</button>
            <button type="button" class="tab-btn ${cat === 'luca' ? 'active' : ''}" onclick="setCeoLessonCategory('luca')">🛡️ L.U.C.A.</button>
            <button type="button" class="tab-btn ${cat === 'followup' ? 'active' : ''}" onclick="setCeoLessonCategory('followup')">📞 Follow-up</button>
            <button type="button" class="tab-btn ${cat === 'action' ? 'active' : ''}" onclick="setCeoLessonCategory('action')">🚀 ផែនការ</button>
          </div>

          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="header-btn" onclick="toggleAllCeoLessons()">
              <i data-lucide="chevrons-up-down"></i>
              <span>${anyCollapsed ? 'ពន្លាទាំងអស់' : 'បង្រួមទាំងអស់'}</span>
            </button>
            <span class="badge gold">10 Lessons (ពន្លាទាំងអស់)</span>
          </div>
        </div>

        <!-- 2-Column Desktop Grid: ALL 10 Lessons EXPANDED by Default -->
        <div class="grid-2" style="align-items:start;">
          ${filteredCeo.map(l => {
            const isExpanded = AppState.expandedLessons[l.num] !== false;
            return `
              <div class="card card-lift" style="padding:18px;display:flex;flex-direction:column;gap:12px;">
                <div onclick="toggleCeoLesson(${l.num})" style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;cursor:pointer;">
                  <div style="display:flex;align-items:flex-start;gap:12px;min-width:0;flex:1;">
                    <span style="width:30px;height:30px;border-radius:10px;background:linear-gradient(135deg,#F59E0B,#F97316);color:#FFFFFF;font-weight:800;font-size:13px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">
                      ${l.num}
                    </span>
                    <div style="min-width:0;flex:1;">
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                        <h4 style="font-size:14px;font-weight:800;">${l.title}</h4>
                        <span class="badge ${l.badge}">${l.tag}</span>
                      </div>
                      <p style="font-size:12.5px;color:var(--text-secondary);">${l.summary}</p>
                    </div>
                  </div>
                  <i data-lucide="${isExpanded ? 'chevron-up' : 'chevron-down'}" style="width:18px;height:18px;color:var(--text-muted);flex-shrink:0;"></i>
                </div>

                ${isExpanded ? `
                  <div style="display:flex;flex-direction:column;gap:10px;padding-top:10px;border-top:1px solid var(--border-subtle);">
                    ${renderCeoLessonDetail(l)}
                    <div style="padding:10px 12px;border-radius:10px;background:var(--gold-soft);border:1px solid var(--gold-border);display:flex;align-items:center;justify-content:space-between;gap:10px;">
                      <span style="font-size:12px;font-weight:700;color:var(--gold-text);font-style:italic;">${l.motto}</span>
                      <button type="button" class="badge gold" onclick="ERP.copyText('${ERP.escapeHtml(l.motto)}', 'បានចម្លងពាក្យស្លោក ✓')">Copy</button>
                    </div>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : `
        <!-- Other 7 Leaders Showcase -->
        <div class="card" style="display:flex;flex-direction:column;gap:16px;">
          <div style="display:flex;align-items:center;gap:16px;padding-bottom:14px;border-bottom:1px solid var(--border-subtle);">
            <img src="${curLeader.photo}" onerror="this.src='assets/bostar-gold-crest.png'" alt="${ERP.escapeHtml(curLeader.km)}"
                 class="avatar-sq" style="width:74px;height:74px;border:2px solid var(--gold);">
            <div>
              <div style="display:flex;align-items:center;gap:8px;">
                <h3 style="font-size:18px;font-weight:800;">${ERP.escapeHtml(curLeader.km)}</h3>
                <span class="badge gold">${ERP.escapeHtml(curLeader.role)}</span>
              </div>
              <div class="mono" style="font-size:12px;font-weight:700;color:var(--gold-text);margin-top:2px;">${ERP.escapeHtml(curLeader.en)} • ${ERP.escapeHtml(curLeader.title)}</div>
              <div style="font-size:12.5px;color:var(--text-secondary);font-style:italic;margin-top:5px;">${ERP.escapeHtml(curLeader.quote)}</div>
            </div>
          </div>

          ${curLeader.id === 'masya' ? renderMasyaDesktopSectionHTML() : `
          <div class="grid-2">
            ${(curLeader.topics || []).map(t => `
              <div style="padding:16px;border-radius:14px;background:var(--bg-surface-2);border:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span class="badge orange">មេរៀនទី ${t.num}</span>
                  <span class="badge neutral">${ERP.escapeHtml(t.tag)}</span>
                </div>
                <h4 style="font-size:14px;font-weight:800;">${ERP.escapeHtml(t.title)}</h4>
                <p style="font-size:12.5px;color:var(--text-secondary);">${ERP.escapeHtml(t.summary)}</p>
                <div style="margin-top:auto;padding:8px 10px;border-radius:8px;background:var(--gold-soft);border:1px solid var(--gold-border);font-size:11.5px;font-weight:700;color:var(--gold-text);font-style:italic;">
                  💡 ${ERP.escapeHtml(t.motto)}
                </div>
              </div>
            `).join('')}
          </div>
          `}
        </div>
      `}
    </div>
  `;
};
