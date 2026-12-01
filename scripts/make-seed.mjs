import { writeFile } from 'node:fs/promises';
const github = 'https://github.com/poornachandra3217-glitch';
const source = {
  profile:[['poorna',{title:'Poorna Chandra',subtitle:'Computer Science & Engineering undergraduate',description:'I build with data, code and algorithms. My projects span Python ETL pipelines, PostgreSQL analytics, React dashboards and optimization tools.',location:'Chennai, India'}]],
  projects:[
    ['foodflow-360',{title:'FoodFlow 360',subtitle:'Data engineering',description:'A Python ETL pipeline validated, standardized and loaded 1,000 public NYC 311 food complaint records into PostgreSQL in a test run. SQL joins, aggregations and window functions analyze complaint patterns and a separate synthetic delivery dataset.',stack:'Python, PostgreSQL, SQL',repo:github+'/foodflow360',featured:true}],
    ['ecommerce-analytics',{title:'E-Commerce Sales Analytics',subtitle:'Inventory optimization',description:'A React dashboard backed by FastAPI and PostgreSQL tracks sales and flags low inventory. The import pipeline handles duplicate transactions and returns.',stack:'React, FastAPI, PostgreSQL',algorithms:'Merge sort, binary search, min-heap and greedy restocking.',repo:github+'/ecommerce-analytics',live:'https://ecommerce-analytics-orpin.vercel.app/',featured:true}],
    ['cargofit-3d',{title:'CargoFit 3D',subtitle:'Cargo optimization · Team project',description:'Selects cargo under truck weight and volume constraints, then uses a geometric heuristic to check whether selected packages fit inside the truck.',stack:'Dynamic programming, 3D packing',algorithms:'First-come first-served, greedy, 0/1 knapsack and a 3D packing heuristic.',repo:github+'/CargoFit_3D',featured:true}],
    ['chargeroute',{title:'ChargeRoute',subtitle:'Campus shuttle charging · Team project',description:'Compares greedy, dynamic programming, brute force and binary lifting to minimize charging stops along a fixed route with a limited battery range.',algorithms:'Greedy, dynamic programming, brute force and binary lifting.'}],
    ['mantra-learning-academy',{title:'Mantra Learning Academy',subtitle:'Web development',description:'A responsive, multi-page educational website with JavaScript navigation, an FAQ accordion and client-side form validation.',stack:'HTML, CSS, JavaScript',repo:github+'/mantra-edu-site'}],
  ],
  certifications:[
    ['hackerrank-problem-solving',{title:'Problem Solving (Basic)',subtitle:'HackerRank'}],
    ['n8n-workshop',{title:'Agentic AI and Workflow Automation with n8n',subtitle:'Sai University'}],
    ['power-bi-workshop',{title:'Data Visualization and Business Intelligence using Power BI'}],
    ['modern-web-development',{title:'Modern Web Development Workshop'}],
    ['master-git',{title:'Master Git Today',subtitle:'Unstop'}],
  ],
  skills:[
    ['languages',{title:'Languages',description:'Python, SQL, JavaScript, C, HTML and CSS'}],
    ['data-engineering',{title:'Data Engineering',description:'REST API ingestion, ETL, validation, deduplication, PostgreSQL and SQL window functions'}],
    ['frameworks',{title:'Frameworks and Libraries',description:'Pandas, FastAPI and React'}],
    ['algorithms',{title:'Algorithms and Tools',description:'Data structures, dynamic programming, greedy algorithms, Git, GitHub, Postman and pgAdmin'}],
  ],
  education:[
    ['sai-university',{title:'Sai University',subtitle:'B.Tech in Computer Science & Engineering',date:'2025–2029'}],
    ['narayana',{title:'Narayana Junior College',subtitle:'Senior Secondary (XII), BIEAP',date:'2025'}],
    ['lumbini',{title:'Lumbini Vidyalayam',subtitle:'Secondary (X), SSC',date:'2023'}],
  ],
  'social-links':[['github',{title:'GitHub',link:github}]],
  settings:[['city',{title:'Developer City',subtitle:'Code. Data. Algorithms.',intro:'Explore my work through the streets of an interactive city.',accent:'#f8ab6a',lighting:'golden',graphics:'standard',ambient:'off',billboard:'DEVELOPER CITY'}]],
  'world-config':[
    ['garage',{title:'Developer Garage',location:'garage',description:'Explore my software, data and algorithm projects.'}],
    ['lab',{title:'Technology Lab',location:'lab',description:'See the tools and algorithms behind the work.'}],
    ['museum',{title:'Achievement Museum',location:'museum',description:'Browse certifications, workshops and achievements.'}],
    ['campus',{title:'University Campus',location:'campus',description:'Visit my education timeline.'}],
    ['office',{title:'Recruitment Office',location:'office',description:'Find my profile, experience and résumé.'}],
    ['contact',{title:'Contact',location:'contact',description:'Find my public contact links.'}],
  ],
};
const stamp = '2026-12-01T00:00:00.000Z';
for (const category of ['profile','projects','certifications','skills','education','experience','achievements','social-links','resume','settings','world-config','media']) {
  const rows = (source[category] || []).map(([id,entry],order) => ({id,createdAt:stamp,updatedAt:stamp,draft:null,published:{assets:[],featured:false,order,...entry}}));
  await writeFile(new URL('../seed/content/'+category+'.json',import.meta.url),JSON.stringify(rows,null,2)+'\n');
}
