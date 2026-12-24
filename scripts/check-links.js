const fs = require('fs');
const path = require('path');

const CODE_PATTERNS = [
  /^int\s+/,
  /^void\s+/,
  /^const\s+/,
  /^bool\s+/,
  /^double\s+/,
  /^float\s+/,
  /^Item&/,
  /^Item\*/,
  /^const\s+Item/,
  /^[A-Z][a-zA-Z]*(&|\*)?$/,
  /^\([^)]*\)\s*=>/,
  /^function\s+/,
  /^\$\w+$/,
  /^<\w+/,
  /^&[a-z]/,
  /^&&/,
  // Regex/code fragments that look like markdown links, e.g. `(double|int)`
  /[|\\]/,
];

function isCodePattern(href) {
  return CODE_PATTERNS.some(pat => pat.test(href));
}

function decodeHref(href) {
  try {
    return decodeURIComponent(href);
  } catch {
    return href;
  }
}

function isExternal(href) {
  return (
    /^(https?:|mailto:|tel:|data:|javascript:)/i.test(href) ||
    href.startsWith('#') ||
    href === ''
  );
}

// Remove fenced code blocks and inline code spans so code snippets do not
// produce false-positive markdown links.
function stripCode(content) {
  return content.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
}

function extractMarkdownLinks(content) {
  const links = [];
  const mdLinkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  let match;
  while ((match = mdLinkRegex.exec(stripCode(content))) !== null) {
    let href = match[2].trim();
    if (href.startsWith('<')) {
      const end = href.indexOf('>');
      if (end !== -1) href = href.slice(1, end);
    } else {
      // Strip an optional title: [text](path "title")
      const space = href.search(/\s/);
      if (space !== -1 && /^["'(]/.test(href.slice(space).trim())) {
        href = href.slice(0, space);
      }
    }
    links.push(href);
  }
  return links;
}

function stripNonMarkup(content) {
  return content
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<textarea\b[^>]*>[\s\S]*?<\/textarea>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
}

function extractHtmlLinks(content) {
  const links = [];
  const attrRegex = /(?<![-\w])(?:href|src)=["']([^"']+)["']/g;
  let match;
  while ((match = attrRegex.exec(content)) !== null) {
    links.push(match[1]);
  }
  return links;
}

function checkInternalLinks(rootDir) {
  const errors = [];

  const allFiles = [];
  const pageFiles = [];
  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
          walk(fullPath);
        }
      } else {
        allFiles.push(fullPath);
        if (entry.name.endsWith('.html') || entry.name.endsWith('.md')) {
          pageFiles.push(fullPath);
        }
      }
    }
  }
  walk(rootDir);

  const availableFiles = new Set(
    allFiles.map(f => path.relative(rootDir, f).replace(/\\/g, '/'))
  );

  for (const filePath of pageFiles) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const dir = path.dirname(relPath);

    const hrefs = [];
    if (filePath.endsWith('.md')) {
      for (const href of extractMarkdownLinks(content)) {
        if (isExternal(href)) continue;
        // Skip markdown links that are actually math/code false positives.
        if (isCodePattern(href)) continue;
        hrefs.push(href);
      }
    }
    const markup = filePath.endsWith('.md') ? stripCode(content) : stripNonMarkup(content);
    for (const href of extractHtmlLinks(markup)) {
      if (isExternal(href)) continue;
      hrefs.push(href);
    }

    for (const rawHref of hrefs) {
      const href = decodeHref(rawHref).replace(/[?#].*$/, '');

      let targetPath;
      if (href.startsWith('/')) {
        targetPath = href.slice(1);
      } else {
        targetPath = path.join(dir, href).replace(/\\/g, '/');
      }

      if (targetPath.endsWith('/')) {
        targetPath += 'index.html';
      }
      if (!targetPath) {
        targetPath = 'index.html';
      }

      const normalized = targetPath.replace(/\.md$/, '');
      if (
        !availableFiles.has(targetPath) &&
        !availableFiles.has(targetPath + '.html') &&
        !availableFiles.has(targetPath + '/index.html') &&
        !availableFiles.has(normalized) &&
        !availableFiles.has(normalized + '.html')
      ) {
        errors.push({ file: relPath, link: rawHref, target: targetPath });
      }
    }
  }

  return errors;
}

function main() {
  const rootDir = process.cwd();

  console.log('Checking internal HTML/Markdown links...\n');

  const internalErrors = checkInternalLinks(rootDir);

  if (internalErrors.length > 0) {
    console.log('Internal link errors:');
    for (const err of internalErrors.slice(0, 40)) {
      console.log(`  ${err.file}: ${err.link} -> ${err.target} (not found)`);
    }
    if (internalErrors.length > 40) {
      console.log(`  ... and ${internalErrors.length - 40} more`);
    }
  } else {
    console.log('  All internal links OK');
  }

  console.log(`\nFound ${internalErrors.length} internal link error(s).`);

  process.exit(internalErrors.length > 0 ? 1 : 0);
}

main();
