const fs = require('fs');
const path = require('path');

const REMARK_TEMPLATE = `<!doctype html>
<html>
  <head>
    <title>{{title}}</title>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="user-scalable=no,initial-scale=1,maximum-scale=1,minimum-scale=1,width=device-width"
    />
    <link rel="stylesheet" type="text/css" href="{{prefix}}css/spaces.css" />
    <link rel="stylesheet" type="text/css" href="{{prefix}}css/slides.css" />
    <link rel="stylesheet" type="text/css" href="{{prefix}}css/nord-dark.css" />
    <link rel="stylesheet" type="text/css" href="{{prefix}}css/nord-light.css" />
    <link rel="stylesheet" type="text/css" href="{{prefix}}css/font-nord.css" />
    <link rel="stylesheet" type="text/css" href="{{prefix}}css/bg-nord.css" />
    <link rel="stylesheet" type="text/css" href="{{prefix}}css/style.css" />
    <link rel="stylesheet" type="text/css" href="{{prefix}}katex/katex.min.css" />
    <link rel="icon" type="image/svg+xml" href="{{prefix}}luk036-mark.svg" />
    <link rel="stylesheet" type="text/css" href="{{prefix}}css/luk036-brand.css" />
  </head>
  <body>
    <script src="{{prefix}}js/remark.min.js"></script>
    <script src="{{prefix}}katex/katex.min.js" type="text/javascript"></script>
    <script src="{{prefix}}katex/contrib/auto-render.min.js" type="text/javascript"></script>
    <script src="{{prefix}}js/mermaid.min.js"></script>
    <script type="text/javascript">
      var renderSlides = function () {
        renderMathInElement(document.body, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
          ],
          ignoredTags: ['pre', 'code'],
        });
        mermaid.initialize({ startOnLoad: false, theme: 'forest' });
        var mermaidCmps = document.querySelectorAll('.mermaid');
        for (var i = 0; i < mermaidCmps.length; i++) {
          var cmp = mermaidCmps[i];
          if (cmp.querySelector('svg')) continue;
          var def = '';
          var pre = cmp.querySelector('pre');
          if (pre) { def = pre.textContent; }
          else { def = cmp.textContent.trim(); }
          if (!def) continue;
          (function (el, id, d) {
            el.innerHTML = '';
            mermaid.render(id, d).then(function (r) {
              el.innerHTML = r.svg;
              if (typeof r.bindFunctions === 'function') r.bindFunctions(el);
            }).catch(function () {
              el.innerHTML = '<p style="color:red;text-align:center;">Diagram error</p>';
            });
          })(cmp, 'mmd' + i, def);
        }
      };
      var slideshow = remark.create(
        {
          sourceUrl: 'README.md',
          ratio: '{{ratio}}',
          highlightStyle: 'tomorrow-night-blue',
          highlightLines: true,
          countIncrementalSlides: false,
          navigation: {
            scroll: false,
            touch: true,
            click: false,
          },
        },
        renderSlides
      );
    </script>
  </body>
</html>
`;

const SKIP_DIRS = [
  'js',
  'css',
  'katex',
  'mermaid',
  'tongyi',
  '.github',
  '.vscode',
  'bob',
  'static',
  'node_modules',
  'screenshots',
];

// Directories whose pages are shadowed by another GitHub Pages project
// (e.g. luk036/gray-code's own Pages site serves luk036.github.io/gray-code/),
// so they must not be listed in the sitemap.
const SITEMAP_SKIP_DIRS = ['gray-code'];

const BASE_URL = 'https://luk036.github.io';

const DEFAULT_RATIO = '16:10';
// Topic dirs whose decks use a non-default slide aspect ratio.
const RATIO_OVERRIDES = { algo4dfm: '4:3' };

function extractTitle(content) {
  const match = content.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : 'Untitled';
}

function listTopicDirs(rootDir) {
  const entries = fs.readdirSync(rootDir, { withFileTypes: true });
  return entries
    .filter(e => e.isDirectory() && !e.name.startsWith('.') && !SKIP_DIRS.includes(e.name))
    .map(e => e.name)
    .sort();
}

function buildRoot(rootDir) {
  const readmePath = path.join(rootDir, 'README.md');
  const indexPath = path.join(rootDir, 'index.html');

  if (!fs.existsSync(readmePath)) {
    console.log('  root: no README.md, skipping');
    return false;
  }

  const content = fs.readFileSync(readmePath, 'utf-8');
  const title = extractTitle(content);
  const html = REMARK_TEMPLATE.replace('{{title}}', title)
    .replace(/\{\{prefix\}\}/g, './')
    .replace('{{ratio}}', DEFAULT_RATIO);

  if (fs.existsSync(indexPath) && fs.readFileSync(indexPath, 'utf-8') === html) {
    console.log('  root: index.html up to date');
    return false;
  }

  fs.writeFileSync(indexPath, html);
  console.log('  root: index.html generated');
  return true;
}

function buildFromReadme(rootDir, dirName) {
  const dirPath = path.join(rootDir, dirName);
  const readmePath = path.join(dirPath, 'README.md');
  const indexPath = path.join(dirPath, 'index.html');

  if (!fs.existsSync(readmePath)) {
    console.log(`  ${dirName}: no README.md, skipping`);
    return false;
  }

  const content = fs.readFileSync(readmePath, 'utf-8');
  const title = extractTitle(content);
  const ratio = RATIO_OVERRIDES[dirName] || DEFAULT_RATIO;

  const html = REMARK_TEMPLATE.replace('{{title}}', title)
    .replace(/\{\{prefix\}\}/g, '../')
    .replace('{{ratio}}', ratio);

  // Compare content instead of mtimes: git does not preserve timestamps, so an
  // mtime-based check could skip regenerating a stale file in CI.
  if (fs.existsSync(indexPath) && fs.readFileSync(indexPath, 'utf-8') === html) {
    console.log(`  ${dirName}: index.html up to date`);
    return false;
  }

  fs.writeFileSync(indexPath, html);
  console.log(`  ${dirName}: index.html generated`);
  return true;
}

function escapeXml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function generateSitemap(rootDir, topicDirs) {
  const urls = [{ loc: `${BASE_URL}/`, changefreq: 'weekly', priority: '1.0' }];

  for (const dirName of topicDirs) {
    if (SITEMAP_SKIP_DIRS.includes(dirName)) continue;
    const dirPath = path.join(rootDir, dirName);
    if (!fs.existsSync(path.join(dirPath, 'index.html'))) continue;

    urls.push({ loc: `${BASE_URL}/${dirName}/`, changefreq: 'monthly', priority: '0.8' });

    const files = fs
      .readdirSync(dirPath)
      .filter(f => f.endsWith('.html') && f !== 'index.html')
      .sort();
    for (const file of files) {
      urls.push({
        loc: `${BASE_URL}/${dirName}/${encodeURI(file)}`,
        changefreq: 'monthly',
        priority: '0.5',
      });
    }
  }

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];
  for (const url of urls) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(url.loc)}</loc>`);
    lines.push(`    <changefreq>${url.changefreq}</changefreq>`);
    lines.push(`    <priority>${url.priority}</priority>`);
    lines.push('  </url>');
  }
  lines.push('</urlset>', '');
  return lines.join('\n');
}

function main() {
  const rootDir = process.cwd();
  const topicDirs = listTopicDirs(rootDir);

  console.log('Building HTML from Markdown files...\n');

  let built = 0;
  if (buildRoot(rootDir)) {
    built++;
  }
  for (const dirName of topicDirs) {
    if (buildFromReadme(rootDir, dirName)) {
      built++;
    }
  }

  console.log('\nGenerating sitemap.xml...');
  fs.writeFileSync(path.join(rootDir, 'sitemap.xml'), generateSitemap(rootDir, topicDirs));
  console.log('  sitemap.xml generated');

  console.log(`\nDone. Built ${built} HTML files.`);
}

main();
